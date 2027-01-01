package com.febspace.order.internal;

import org.springframework.web.util.HtmlUtils;
import com.febspace.order.OrderCompletedEvent;
import com.febspace.common.operations.MailDelivery;
import com.febspace.common.operations.Operations;
import java.util.List;
import java.net.URI;
import org.springframework.beans.factory.annotation.Value;
import java.text.NumberFormat;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Slf4j
@Component
@RequiredArgsConstructor
public class OrderDeliveryListener {

    private final DeliveryData deliveryData;
    private final MailDelivery mail;
    private final Operations operations;
    private final DeliveryQueue queue;
    @Value("${febspace.security.oauth2-redirect-uri}")
    private URI frontendCallback;

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void deliverAfterCommit(OrderCompletedEvent event) {
        onOrderCompleted(event);
    }

    public synchronized void onOrderCompleted(OrderCompletedEvent event) {
        if (!mail.configured()) return;
        var job = queue.claim(event.orderId());
        if (job == null) return;
        try {
            var data = deliveryData.load(event.orderId());
            if (data.isEmpty()) {
                queue.finish(job, "SKIPPED");
                return;
            }
            var order = data.get().order();
            var user = data.get().user();
            var product = data.get().product();

            String orderUrl = frontendCallback.resolve("/account/orders?view=" + order.id()).toASCIIString();
            String formattedAmount = NumberFormat.getInstance(Locale.US).format(order.amount()) + " VND";
            String htmlBody = """
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e5e7eb; padding: 24px; border-radius: 8px;">
                        <h2 style="color: #111827;">Thank you for your order at FebSpace!</h2>
                        <p>Hi <strong>%s</strong>, your order <strong>%s</strong> (%s - <strong>%s</strong>) has been completed.</p>
                        <p>Sign in with the account you used for this order to download your document and PDF receipt.</p>
                        <p><a href="%s" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;">View order and download</a></p>
                        <p style="font-size: 13px; color: #6b7280;">Note: This document is licensed exclusively for your personal account. Please do not redistribute publicly.</p>
                    </div>
                    """
                    .formatted(HtmlUtils.htmlEscape(user.fullName()), order.orderCode(),
                            HtmlUtils.htmlEscape(product.title()), formattedAmount, HtmlUtils.htmlEscape(orderUrl));

            mail.send(user.email(), "[FebSpace] Order " + order.orderCode() + " is ready",
                    htmlBody, List.of(), "order-" + job.id());
            deliveryData.delivered(order.id(), job);
        } catch (Exception ex) {
            queue.finish(job, job.attempt() >= 4 ? "FAILED" : "WAITING");
            operations.record("Order email failed");
            log.warn("Delivery attempt {} failed for order {} ({})", job.attempt(), event.orderId(),
                    ex.getClass().getSimpleName());
        }
    }
}
