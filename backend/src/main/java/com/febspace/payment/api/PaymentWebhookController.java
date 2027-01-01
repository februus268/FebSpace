package com.febspace.payment.api;

import com.febspace.common.response.ApiResponse;
import com.febspace.payment.internal.PayOSGateway;
import com.febspace.payment.internal.PaymentService;
import java.sql.SQLException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Slf4j
@RequiredArgsConstructor
public class PaymentWebhookController {

    private final PayOSGateway gateway;
    private final PaymentService payments;
    private final com.febspace.common.operations.Operations operations;

    @PostMapping(value = "/api/v1/payments/webhook", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ApiResponse<Void> webhook(@RequestBody String rawPayload) {
        var event = gateway.verify(rawPayload);
        // The signed sample sent during webhook registration is not a customer payment.
        if (event.isRegistrationSample()) {
            log.info("PayOS signed registration sample accepted");
            return ApiResponse.ok("Webhook verified.", null);
        }
        try {
            payments.acceptWebhook(event, rawPayload);
        } catch (ResponseStatusException ex) {
            if (ex.getStatusCode() == HttpStatus.CONFLICT) operations.alert(event.orderCode(), "Signed webhook");
            throw ex;
        } catch (SQLException ex) {
            if ("23505".equals(ex.getSQLState())) {
                operations.alert(event.orderCode(), "Duplicate reference");
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Payment requires reconciliation.");
            }
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Payment processing is unavailable.");
        }
        return ApiResponse.ok("Payment acknowledged.", null);
    }
}
