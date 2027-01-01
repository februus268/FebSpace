package com.febspace.common.operations;

import jakarta.mail.internet.MimeMessage;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;
import tools.jackson.databind.json.JsonMapper;

@Component
public class MailDelivery {
    private static final HttpClient HTTP = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final JavaMailSender smtp;
    private final String key, sender, smtpHost, smtpUser, logoUrl;

    public MailDelivery(JavaMailSender smtp, @Value("${febspace.resend.api-key}") String key,
            @Value("${febspace.resend.from}") String sender, @Value("${spring.mail.host}") String host,
            @Value("${spring.mail.username}") String smtpUser,
            @Value("${febspace.mail.logo-url}") String logoUrl) {
        this.smtp = smtp;
        this.key = key.trim();
        this.sender = sender.trim();
        this.smtpHost = host;
        this.smtpUser = smtpUser;
        this.logoUrl = logoUrl.trim();
    }

    public record Attachment(String filename, byte[] bytes) {}

    public boolean configured() {
        return !key.isEmpty() ? !sender.isEmpty()
                : !smtpHost.isBlank() && !smtpHost.contains("://") && !smtpUser.isBlank();
    }

    public void send(String to, String subject, String html, List<Attachment> attachments, String id) throws Exception {
        if (!configured()) throw new IllegalStateException("Email service is not configured.");
        String brandedHtml = """
                <div style="max-width:600px;margin:0 auto 20px;">
                    <img src="%s" width="126" height="30" alt="FebSpace"
                         style="display:block;width:126px;height:30px;border:0;">
                </div>
                %s
                """.formatted(HtmlUtils.htmlEscape(logoUrl), html);
        if (!key.isEmpty()) {
            var files = attachments.stream().map(a -> Map.of("filename", a.filename(),
                    "content", Base64.getEncoder().encodeToString(a.bytes()))).toList();
            var payload = Map.of("from", sender, "to", List.of(to), "subject", subject,
                    "html", brandedHtml, "attachments", files);
            var request = HttpRequest.newBuilder(URI.create("https://api.resend.com/emails"))
                    .header("Authorization", "Bearer " + key)
                    .header("Content-Type", "application/json")
                    .header("Idempotency-Key", id)
                    .timeout(Duration.ofSeconds(30))
                    .POST(HttpRequest.BodyPublishers.ofByteArray(JSON.writeValueAsBytes(payload))).build();
            int status = HTTP.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
            if (status < 200 || status >= 300) throw new IllegalStateException("Email provider returned " + status);
            return;
        }
        MimeMessage message = smtp.createMimeMessage();
        var helper = new MimeMessageHelper(message, !attachments.isEmpty(), "UTF-8");
        helper.setFrom(smtpUser);
        helper.setTo(to);
        helper.setSubject(subject);
        helper.setText(brandedHtml, true);
        for (var file : attachments) helper.addAttachment(file.filename(), new ByteArrayResource(file.bytes()));
        smtp.send(message);
    }
}
