package com.febspace.store;

import com.febspace.common.operations.MailDelivery;
import com.febspace.common.operations.RequestLimits;
import com.febspace.common.response.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.HtmlUtils;

@RestController
@RequiredArgsConstructor
public class ContactController {
    private final MailDelivery mail;
    private final RequestLimits limits;

    @Value("${SUPPORT_EMAIL:nvcongquyen.work@gmail.com}")
    private String recipient;

    public record Contact(@NotBlank @Size(max=100) @Pattern(regexp="[^\\p{Cntrl}]+") String name,
            @NotBlank @Email @Size(max=254) String email,
            @NotNull @Pattern(regexp="Order Support|License Upgrade|Custom Request") String topic,
            @NotBlank @Size(max=4000) String message) {}

    @PostMapping("/api/v1/contact")
    public ApiResponse<Void> contact(@Valid @RequestBody Contact input,
            @RequestHeader(value="X-FebSpace-Client", defaultValue="unknown") String client) {
        limits.check("contact-client", client, 8, 3600);
        limits.check("contact-email", input.email(), 4, 3600);
        limits.check("contact-total", "store", 50, 3600);
        String body = "<p>" + HtmlUtils.htmlEscape(input.name()) + " &lt;" +
                HtmlUtils.htmlEscape(input.email()) + "&gt;</p><p>" +
                HtmlUtils.htmlEscape(input.message()).replace("\n", "<br>") + "</p>";
        try {
            mail.send(recipient, "[FebSpace - " + input.topic() + "] Support from " + input.name(),
                    body, List.of(), "contact-" + UUID.randomUUID());
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Could not send message.");
        }
        return ApiResponse.ok("Message accepted.", null);
    }
}
