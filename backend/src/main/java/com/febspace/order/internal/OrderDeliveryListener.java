package com.febspace.order.internal;

import org.springframework.web.util.HtmlUtils;
import com.febspace.order.OrderCompletedEvent;
import jakarta.mail.internet.MimeMessage;
import com.febspace.product.internal.PrivateFileStorage;
import java.text.NumberFormat;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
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
    private final JavaMailSender mailSender;
    private final PrivateFileStorage privateFileStorage;

    @Value("${spring.mail.username:noreply@febspace.vn}")
    private String fromEmail;

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void deliverAfterCommit(OrderCompletedEvent event) {
        onOrderCompleted(event);
    }

    void onOrderCompleted(OrderCompletedEvent event) {
        try {
            var data = deliveryData.load(event.orderId());
            if (data.isEmpty()) return;
            var order = data.get().order();
            var user = data.get().user();
            var product = data.get().product();

            var document = new ByteArrayResource(privateFileStorage.loadAsBytes(product.storageKey()));

            // Generate the electronic PDF receipt.
            byte[] receiptPdf = receiptPdfGenerator.generate(
                    order.orderCode(),
                    user.fullName(),
                    user.email(),
                    product.title(),
                    order.amount(),
                    order.completedAt());

            // Build multipart HTML email with both PDF receipt and digital product
            // attached.
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromEmail);
            helper.setTo(user.email());
            helper.setSubject("[FebSpace] Receipt #" + order.orderCode() + " & Your Document");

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

            helper.setText(htmlBody, true);
            helper.addAttachment("Receipt-" + order.orderCode() + ".pdf", new ByteArrayResource(receiptPdf));
            helper.addAttachment(PrivateFileStorage.fileName(product.storageKey()), document);

            mailSender.send(message);

            deliveryData.delivered(order.id());
            log.info("Delivered PDF receipt and document for order {} to {}", order.orderCode(), user.email());

        } catch (Exception ex) {
            log.error("Failed to deliver email receipt and document for order {}", event.orderId(), ex);
        }
    }
}
