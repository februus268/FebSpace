package com.febspace.order.internal;

import org.springframework.web.util.HtmlUtils;
import com.febspace.order.OrderCompletedEvent;
import com.febspace.common.operations.MailDelivery;
import com.febspace.common.operations.Operations;
import java.util.List;
import com.febspace.product.internal.PrivateFileStorage;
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
    private final ReceiptPdfGenerator receiptPdfGenerator;
    private final MailDelivery mail;
    private final Operations operations;
    private final DeliveryQueue queue;
    private final PrivateFileStorage privateFileStorage;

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

            var document = privateFileStorage.loadAsBytes(product.storageKey());

            // Generate the electronic PDF receipt.
            byte[] receiptPdf = receiptPdfGenerator.generate(
                    order.orderCode(),
                    user.fullName(),
                    user.email(),
                    product.title(),
                    order.amount(),
                    order.completedAt());

            String formattedAmount = NumberFormat.getInstance(Locale.US).format(order.amount()) + " VND";
            String htmlBody = """
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e5e7eb; padding: 24px; border-radius: 8px;">
                        <h2 style="color: #111827;">Thank you for your order at FebSpace!</h2>
                        <p>Hi <strong>%s</strong>, your order <strong>%s</strong> (%s - <strong>%s</strong>) has been completed.</p>
                        <p>Both your electronic PDF receipt and the original document file are attached directly to this email.</p>
                        <p style="font-size: 13px; color: #6b7280;">Note: This document is licensed exclusively for your personal account. Please do not redistribute publicly.</p>
                    </div>
                    """
                    .formatted(HtmlUtils.htmlEscape(user.fullName()), order.orderCode(),
                            HtmlUtils.htmlEscape(product.title()), formattedAmount);

            mail.send(user.email(), "[FebSpace] Receipt #" + order.orderCode() + " & Your Document",
                    htmlBody, List.of(new MailDelivery.Attachment("Receipt-" + order.orderCode() + ".pdf", receiptPdf),
                            new MailDelivery.Attachment(PrivateFileStorage.fileName(product.storageKey()), document)),
                    "order-" + job.id());
            deliveryData.delivered(order.id(), job);
        } catch (Exception ex) {
            queue.finish(job, job.attempt() >= 4 ? "FAILED" : "WAITING");
            operations.record("Order email failed");
            log.warn("Delivery attempt {} failed for order {} ({})", job.attempt(), event.orderId(),
                    ex.getClass().getSimpleName());
        }
    }
}
