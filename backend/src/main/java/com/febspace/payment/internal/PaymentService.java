package com.febspace.payment.internal;

import com.febspace.db.LedgerTransactionsQueries;
import com.febspace.db.OrdersQueries;
import com.febspace.db.PaymentsQueries;
import com.febspace.db.ProductsQueries;
import com.febspace.order.OrderCompletedEvent;
import java.sql.SQLException;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class PaymentService {

    private final PaymentsQueries paymentsQueries;
    private final OrdersQueries ordersQueries;
    private final ProductsQueries productsQueries;
    private final LedgerTransactionsQueries ledgerQueries;
    private final ApplicationEventPublisher eventPublisher;

    public record PaymentDetails(String status, long payosOrderCode, String checkoutUrl, String qrCode) {}

    @Transactional(rollbackFor = Exception.class)
    public void preparePayment(UUID orderId) throws SQLException {
        long code = paymentsQueries.nextPayosOrderCode().orElseThrow();
        paymentsQueries.createPayment(code, orderId)
                .orElseThrow(() -> new IllegalStateException("Unable to prepare payment."));
    }

    @Transactional(readOnly = true)
    public PaymentDetails getPayment(UUID orderId) throws SQLException {
        return paymentsQueries.getOrderPayment(orderId)
                .map(row -> new PaymentDetails(row.status(), row.payosOrderCode(),
                        "PENDING".equals(row.status()) ? row.checkoutUrl() : null,
                        "PENDING".equals(row.status()) ? row.qrCode() : null))
                .orElse(null);
    }

    @Transactional(rollbackFor = Exception.class)
    public void storeLink(UUID orderId, PayOSGateway.Link link) throws SQLException {
        var payment = paymentsQueries.getOrderPayment(orderId).orElseThrow();
        if ("PENDING".equals(payment.status())) {
            paymentsQueries.savePaymentLink(payment.id(), link.checkoutUrl(), link.qrCode());
        }
    }

    @Transactional(rollbackFor = Exception.class)
    public void acceptWebhook(PayOSGateway.Notification event, String rawPayload) throws SQLException {
        var updated = paymentsQueries.markPaymentSucceeded(
                event.orderCode(), event.amount(), event.reference(), rawPayload);
        if (updated.isPresent()) {
            completePayment(updated.get());
            return;
        }

        // A concurrent delivery may have committed while this transaction waited for the order lock.
        paymentsQueries.getPaymentByPayosOrderCode(event.orderCode())
                .filter(row -> "SUCCEEDED".equals(row.status()) && row.amount() == event.amount()
                        && event.reference().equals(row.transactionRef()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                        "Payment requires reconciliation."));
    }

    @Transactional(rollbackFor = Exception.class)
    public void confirmPayment(
            long payosOrderCode,
            long amount,
            String transactionRef,
            String rawWebhookPayload) throws SQLException {
        // Lock the order and accept only a matching, unexpired pending payment.
        var payment = paymentsQueries.markPaymentSucceeded(
                payosOrderCode, amount, transactionRef, rawWebhookPayload)
                .orElseThrow(() -> new IllegalStateException("Payment is invalid, expired, or already processed"));

        completePayment(payment);
    }

    private void completePayment(PaymentsQueries.MarkPaymentSucceededRow payment) throws SQLException {
        var order = ordersQueries.completeOrder(payment.orderId())
                .orElseThrow(() -> new IllegalStateException("Unable to complete the order"));

        productsQueries.incrementDownloadCount(order.productId())
                .orElseThrow(() -> new IllegalStateException("Unable to update the download count"));

        // The ledger trigger reads the payment amount and updates the balance under a lock.
        ledgerQueries.createLedgerEntry(
                payment.id(),
                order.id(),
                "SALE_REVENUE",
                "Revenue from order " + order.orderCode())
                .orElseThrow(() -> new IllegalStateException("Unable to record ledger transaction"));

        eventPublisher.publishEvent(new OrderCompletedEvent(order.id()));
    }
}
