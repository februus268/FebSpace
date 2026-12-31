package com.febspace.payment.internal;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;
import vn.payos.PayOS;
import vn.payos.core.ClientOptions;

class PayOSGatewayTest {
    private static final long CODE = 1789000000123L;
    private static final long EXPIRY = 1900000000L;
    private static final String KEY = "local-test-key";
    private static final String URL = "https://pay.payos.vn/web/abc123";
    private final JsonMapper json = JsonMapper.builder().build();
    private final List<String> calls = new CopyOnWriteArrayList<>();
    private HttpServer server;
    private PayOS client;
    private PayOSGateway gateway;

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.start();
        client = new PayOS(ClientOptions.builder().clientId("local").apiKey("local").checksumKey(KEY)
                .maxRetries(0).timeoutMs(3000).baseURL("http://127.0.0.1:" + server.getAddress().getPort()).build());
        gateway = new PayOSGateway(client, "https://example.org/return", "https://example.org/cancel");
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    private void respond(HttpExchange exchange, Map<String, Object> data) throws IOException {
        String signature = client.getCrypto().createSignatureFromObj(data, KEY);
        byte[] body = json.writeValueAsBytes(Map.of("code", "00", "desc", "success", "data", data,
                "signature", signature));
        exchange.sendResponseHeaders(200, body.length);
        try (var stream = exchange.getResponseBody()) {
            stream.write(body);
        }
    }

    @Test
    void createsSignedRequestAndReadsSignedCheckout() {
        server.createContext("/v2/payment-requests", exchange -> {
            calls.add(new String(exchange.getRequestBody().readAllBytes(), UTF_8));
            respond(exchange, Map.of("orderCode", CODE, "amount", 59000, "currency", "VND",
                    "status", "PENDING", "checkoutUrl", URL, "qrCode", "QR"));
        });

        var link = gateway.checkout(CODE, 59000, EXPIRY, false);
        assertThat(link).isEqualTo(new PayOSGateway.Link(URL, "QR"));
        assertThat(calls).hasSize(1);
        var request = json.readValue(calls.getFirst(), Map.class);
        assertThat(request.get("signature")).isEqualTo(client.getCrypto().createSignatureOfPaymentRequest(request, KEY));
        assertThat(request.get("orderCode")).isEqualTo(CODE);
        assertThat(request.get("amount")).isEqualTo(59000);
        assertThat(request.get("description").toString()).hasSizeLessThanOrEqualTo(9);
        assertThat(request.get("expiredAt").toString()).isEqualTo(Long.toString(EXPIRY));
    }

    @Test
    void checksOrderCodeAfterFailureInsteadOfPostingTwice() {
        server.createContext("/v2/payment-requests", exchange -> {
            calls.add(exchange.getRequestMethod() + " " + exchange.getRequestURI());
            if ("POST".equals(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(503, -1);
                exchange.close();
            } else {
                respond(exchange, Map.of("orderCode", CODE, "amount", 59000, "status", "PENDING", "id", "abc123"));
            }
        });
        assertThat(gateway.checkout(CODE, 59000, EXPIRY, false).checkoutUrl()).isEqualTo(URL);
        assertThat(calls).containsExactly("POST /v2/payment-requests", "GET /v2/payment-requests/" + CODE);
    }

    @Test
    void priceChangeCancelsOnlyUnpaidLink() {
        server.createContext("/v2/payment-requests", exchange -> {
            calls.add(exchange.getRequestMethod() + " " + exchange.getRequestURI());
            boolean cancel = "POST".equals(exchange.getRequestMethod());
            respond(exchange, Map.of("orderCode", CODE, "amount", 1000, "amountPaid", 0,
                    "status", cancel ? "CANCELLED" : "PENDING", "id", "abc123"));
        });
        gateway.retireUnpaidLink(CODE, 1000);
        assertThat(calls).containsExactly("GET /v2/payment-requests/" + CODE,
                "POST /v2/payment-requests/" + CODE + "/cancel");
    }

    @Test
    void priceChangeWaitsForPaidWebhook() {
        server.createContext("/v2/payment-requests", exchange -> {
            calls.add(exchange.getRequestMethod());
            respond(exchange, Map.of("orderCode", CODE, "amount", 1000, "amountPaid", 1000, "status", "PAID"));
        });
        var failure = assertThrows(ResponseStatusException.class, () -> gateway.retireUnpaidLink(CODE, 1000));
        assertThat(failure.getStatusCode().value()).isEqualTo(409);
        assertThat(calls).containsExactly("GET");
    }

    @Test
    void missingCredentialsFailClosed() {
        var disabled = new PayOSGateway("", "", "", "", "");
        var failure = assertThrows(ResponseStatusException.class, () -> disabled.checkout(CODE, 59000, EXPIRY, false));
        assertThat(failure.getStatusCode().value()).isEqualTo(503);
        assertThrows(ResponseStatusException.class, () -> disabled.verify("{}"));
    }

    @Test
    void reconcilesExactPaidTransactionAndRejectsPriceMismatch() {
        server.createContext("/v2/payment-requests", exchange -> respond(exchange, Map.of(
                "orderCode", CODE, "amount",59000,"amountPaid",59000,"amountRemaining",0,"status","PAID",
                "transactions",List.of(Map.of("reference","TX001","amount",59000)))));
        assertThat(gateway.paidTransaction(CODE,59000).reference()).isEqualTo("TX001");
        assertThrows(ResponseStatusException.class, () -> gateway.paidTransaction(CODE,1000));
    }
}
