package com.febspace.payment.internal;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.JacksonException;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;
import vn.payos.PayOS;
import vn.payos.core.ClientOptions;
import vn.payos.exception.NotFoundException;
import vn.payos.exception.PayOSException;
import vn.payos.model.v2.paymentRequests.CreatePaymentLinkRequest;
import vn.payos.model.v2.paymentRequests.PaymentLink;
import vn.payos.model.v2.paymentRequests.PaymentLinkStatus;

@Component
@Slf4j
public class PayOSGateway {

    private static final JsonMapper JSON = JsonMapper.builder()
            .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
            .build();

    private final PayOS client;
    private final String checksumKey;
    private final String returnUrl;
    private final String cancelUrl;

    @Autowired
    public PayOSGateway(@Value("${febspace.payos.client-id}") String clientId,
            @Value("${febspace.payos.api-key}") String apiKey,
            @Value("${febspace.payos.checksum-key}") String checksumKey,
            @Value("${febspace.payos.return-url}") String returnUrl,
            @Value("${febspace.payos.cancel-url}") String cancelUrl) {
        this(new PayOS(ClientOptions.builder().clientId(clientId).apiKey(apiKey)
                .checksumKey(checksumKey).maxRetries(0).timeoutMs(8000).build()), returnUrl, cancelUrl);
    }

    PayOSGateway(PayOS client, String returnUrl, String cancelUrl) {
        this.client = client;
        this.checksumKey = client.getOptions().getChecksumKey();
        this.returnUrl = returnUrl;
        this.cancelUrl = cancelUrl;
    }

    public record Link(String checkoutUrl, String qrCode) {}

    public Link checkout(long code, long amount, long expiresAt, boolean resume) {
        if (client.getOptions().getClientId().isBlank() || client.getOptions().getApiKey().isBlank()
                || checksumKey.isBlank() || returnUrl.isBlank() || cancelUrl.isBlank()) {
            throw unavailable();
        }
        try {
            if (resume) {
                try {
                    return lookup(code, amount);
                } catch (NotFoundException missing) {
                    // Only create again when payOS confirms the previous request did not create a link.
                }
            }
            var request = CreatePaymentLinkRequest.builder()
                    .orderCode(code).amount(amount).description("FS" + (code % 10_000_000))
                    .expiredAt(expiresAt).returnUrl(returnUrl).cancelUrl(cancelUrl).build();
            try {
                var response = client.paymentRequests().create(request);
                if (!Long.valueOf(code).equals(response.getOrderCode())
                        || !Long.valueOf(amount).equals(response.getAmount())
                        || !"VND".equals(response.getCurrency()) || response.getStatus() != PaymentLinkStatus.PENDING
                        || response.getCheckoutUrl() == null || !response.getCheckoutUrl().startsWith("https://")
                        || response.getQrCode() == null || response.getQrCode().isBlank()) {
                    throw unavailable();
                }
                return new Link(response.getCheckoutUrl(), response.getQrCode());
            } catch (PayOSException failure) {
                // A timeout can occur after the provider has accepted the request.
                return lookup(code, amount);
            }
        } catch (PayOSException failure) {
            throw unavailable();
        }
    }

    public void retireUnpaidLink(long code, long amount) {
        var requests = client.paymentRequests();
        try {
            PaymentLink link;
            try {
                link = requests.get(code);
            } catch (NotFoundException missing) {
                // A previous checkout may have stopped before creating its link.
                return;
            }
            requireUnpaid(link, code, amount);
            if (link.getStatus() == PaymentLinkStatus.PENDING) {
                link = requests.cancel(code, "Product price changed");
                requireUnpaid(link, code, amount);
            }
            if (link.getStatus() != PaymentLinkStatus.CANCELLED && link.getStatus() != PaymentLinkStatus.EXPIRED) {
                throw unavailable();
            }
        } catch (PayOSException failure) {
            throw unavailable();
        }
    }

    private static void requireUnpaid(PaymentLink link, long code, long amount) {
        if (!Long.valueOf(code).equals(link.getOrderCode()) || !Long.valueOf(amount).equals(link.getAmount())) {
            throw unavailable();
        }
        if (!Long.valueOf(0).equals(link.getAmountPaid())
                || (link.getTransactions() != null && !link.getTransactions().isEmpty())
                || link.getStatus() == PaymentLinkStatus.PAID || link.getStatus() == PaymentLinkStatus.PROCESSING
                || link.getStatus() == PaymentLinkStatus.UNDERPAID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Check your previous transfer before paying again.");
        }
    }

    private Link lookup(long code, long amount) {
        var existing = client.paymentRequests().get(code);
        if (!Long.valueOf(code).equals(existing.getOrderCode()) || !Long.valueOf(amount).equals(existing.getAmount())
                || existing.getStatus() != PaymentLinkStatus.PENDING || existing.getId() == null
                || !existing.getId().matches("[A-Za-z0-9-]+")) {
            throw unavailable();
        }
        // The lookup API returns the link ID but does not return the original QR data.
        return new Link("https://pay.payos.vn/web/" + existing.getId(), null);
    }

    public record Notification(long orderCode, long amount, String reference) {
        public boolean isRegistrationSample() {
            return orderCode == 123 && amount == 3000 && "TF230204212323".equals(reference);
        }
    }

    public Notification paidTransaction(long code, long amount) {
        if (code <= 0 || amount <= 0 || checksumKey.isBlank() || client.getOptions().getApiKey().isBlank())
            throw unavailable();
        try {
            PaymentLink link = client.paymentRequests().get(code);
            if (!Long.valueOf(code).equals(link.getOrderCode()) || !Long.valueOf(amount).equals(link.getAmount()))
                throw conflict();
            if (link.getStatus() != PaymentLinkStatus.PAID) {
                if (!Long.valueOf(0).equals(link.getAmountPaid())) throw conflict();
                return null;
            }
            if (!Long.valueOf(amount).equals(link.getAmountPaid()) || !Long.valueOf(0).equals(link.getAmountRemaining())
                    || link.getTransactions() == null || link.getTransactions().size() != 1) throw conflict();
            var tx = link.getTransactions().getFirst();
            if (!Long.valueOf(amount).equals(tx.getAmount()) || tx.getReference() == null
                    || tx.getReference().isBlank() || tx.getReference().length() > 100) throw conflict();
            return new Notification(code, amount, tx.getReference());
        } catch (PayOSException ex) {
            throw unavailable();
        }
    }

    private static ResponseStatusException conflict() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Payment requires review.");
    }

    public Notification verify(String rawBody) {
        if (checksumKey.isBlank()) {
            throw unavailable();
        }
        Map<?, ?> body;
        try {
            body = JSON.readValue(rawBody, Map.class);
        } catch (JacksonException malformed) {
            throw invalid("malformed JSON");
        }
        if (body == null || !(body.get("data") instanceof Map<?, ?> data)) {
            throw invalid("missing data object");
        }
        // Sign every original data field, including optional fields sent by the provider.
        if (!(body.get("signature") instanceof String signature) || signature.length() != 64
                || !MessageDigest.isEqual(client.getCrypto().createSignatureFromObj(data, checksumKey)
                        .getBytes(StandardCharsets.US_ASCII), signature.getBytes(StandardCharsets.US_ASCII))) {
            log.warn("PayOS webhook rejected: signature verification failed");
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid payment signature.");
        }
        if (!"00".equals(data.get("code"))) throw invalid("data.code");
        if (!"VND".equals(data.get("currency"))) throw invalid("currency");
        if (!(data.get("reference") instanceof String ref) || ref.isBlank() || ref.length() > 100) {
            throw invalid("reference");
        }
        var event = new Notification(positiveInteger(data, "orderCode"), positiveInteger(data, "amount"), ref);
        // PayOS may omit envelope fields on its signed registration probe.
        boolean sample = event.isRegistrationSample();
        if ((!sample || body.containsKey("success")) && !Boolean.TRUE.equals(body.get("success"))) {
            throw invalid(body.containsKey("success") ? "unsuccessful notification" : "missing success");
        }
        if ((!sample || body.containsKey("code")) && !"00".equals(body.get("code"))) throw invalid("code");
        return event;
    }

    private static long positiveInteger(Map<?, ?> data, String field) {
        Object value = data.get(field);
        if ((value instanceof Integer || value instanceof Long) && ((Number) value).longValue() > 0) {
            return ((Number) value).longValue();
        }
        throw invalid(field);
    }

    private static ResponseStatusException invalid(String reason) {
        log.warn("PayOS webhook rejected: {}", reason);
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid payment notification.");
    }

    private static ResponseStatusException unavailable() {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Payment gateway is unavailable.");
    }
}
