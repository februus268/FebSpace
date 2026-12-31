package com.febspace.common.operations;

import com.febspace.common.response.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class OperationsController {
    private final Operations operations;
    private final MailDelivery mail;

    @GetMapping("/api/v1/admin/operations")
    public ApiResponse<Operations.Snapshot> report() {
        return ApiResponse.ok("Operations", operations.snapshot(mail.configured()));
    }
}
