package com.febspace.order.api;

import com.febspace.common.response.ApiResponse;
import com.febspace.order.internal.OrderService;
import com.febspace.order.internal.DeliveryData;
import com.febspace.order.internal.ReceiptPdfGenerator;
import com.febspace.common.operations.RequestLimits;
import com.febspace.payment.internal.Reconciliation;
import com.febspace.order.internal.OrderService.OrderDetails;
import com.febspace.order.internal.OrderService.OrderSummary;
import com.febspace.product.internal.PrivateFileStorage;
import com.febspace.payment.internal.PayOSGateway;
import com.febspace.payment.internal.PaymentService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/orders")
@PreAuthorize("hasRole('CUSTOMER')")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService;
    private final DeliveryData deliveryData;
    private final ReceiptPdfGenerator receipts;
    private final RequestLimits limits;
    private final Reconciliation reconciliation;
    private final PaymentService paymentService;
    private final PayOSGateway gateway;
    private final PrivateFileStorage storage;
    private final com.febspace.store.Editions editions;

    public record PlaceOrderRequest(@NotNull(message = "Product ID is required.") UUID productId,
            @jakarta.validation.constraints.Size(max=32) String voucherCode, UUID referral) {}

    @PostMapping
    public ResponseEntity<ApiResponse<OrderDetails>> placeOrder(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody PlaceOrderRequest request) throws SQLException {
        UUID userId = UUID.fromString(jwt.getSubject());
        limits.check("buy", jwt.getSubject(), 20, 60);
        var result = orderService.placeOrResumeOrder(userId, request.productId(), request.voucherCode(), request.referral());
        // The order and payment have committed before any external request.
        if (result.order().priceChanged()) {
            var previous = result.order();
            gateway.retireUnpaidLink(previous.payment().payosOrderCode(), previous.amount());
            result = orderService.replaceUnpaidOrder(userId, previous);
        }
        var order = result.order();
        var payment = order.payment();
        if (payment != null && "PENDING".equals(payment.status()) && payment.checkoutUrl() == null) {
            var link = gateway.checkout(payment.payosOrderCode(), order.amount(),
                    order.expiresAt().toEpochSecond(), !result.created());
            paymentService.storeLink(order.id(), link);
            order = orderService.getOrder(userId, order.id());
        }
        var status = result.created() ? HttpStatus.CREATED : HttpStatus.OK;
        String message = result.created() ? "Order created successfully." : "Pending order resumed.";
        return ResponseEntity.status(status)
                .body(new ApiResponse<>(status.value(), message, order, Instant.now()));
    }

    @GetMapping
    public ApiResponse<List<OrderSummary>> listOrders(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "20") int limit,
            @RequestParam(defaultValue = "0") int offset) throws SQLException {
        var orders = orderService.listOrders(UUID.fromString(jwt.getSubject()), limit, offset);
        return ApiResponse.ok("Orders retrieved successfully.", orders);
    }

    @GetMapping("/track/{code}")
    public ApiResponse<OrderService.Tracking> trackOrder(@AuthenticationPrincipal Jwt jwt, @PathVariable String code)
            throws SQLException {
        return ApiResponse.ok("Order tracking.", orderService.trackOrder(UUID.fromString(jwt.getSubject()), code));
    }

    @GetMapping("/product/{productId}")
    public ApiResponse<OrderDetails> forProduct(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID productId)
            throws SQLException {
        return ApiResponse.ok("Current order.", orderService.forProduct(UUID.fromString(jwt.getSubject()), productId));
    }

    @GetMapping("/payment/{code}")
    public ApiResponse<OrderDetails> forPayment(@AuthenticationPrincipal Jwt jwt, @PathVariable long code)
            throws SQLException {
        return ApiResponse.ok("Payment order.", orderService.forPayment(UUID.fromString(jwt.getSubject()), code));
    }

    @GetMapping("/{id}")
    public ApiResponse<OrderDetails> getOrder(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id)
            throws SQLException {
        var order = orderService.getOrder(UUID.fromString(jwt.getSubject()), id);
        return ApiResponse.ok("Order retrieved successfully.", order);
    }

    @PostMapping("/{id}/check-payment")
    public ApiResponse<OrderDetails> checkPayment(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id)
            throws SQLException {
        limits.check("payment-check", jwt.getSubject(), 6, 60);
        UUID owner = UUID.fromString(jwt.getSubject());
        var order = orderService.getOrder(owner, id);
        if ("PENDING".equals(order.status()) && order.payment() != null) {
            reconciliation.check(order.payment().payosOrderCode(), order.amount());
        }
        return ApiResponse.ok("Order status.", orderService.getOrder(owner, id));
    }

    @GetMapping("/{id}/receipt")
    public ResponseEntity<byte[]> receipt(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id)
            throws SQLException {
        UUID owner = UUID.fromString(jwt.getSubject());
        limits.check("receipt", jwt.getSubject(), 30, 60);
        var data = deliveryData.load(id)
                .filter(d -> owner.equals(d.order().userId()) && "CUSTOMER".equals(d.user().role()))
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Receipt unavailable."));
        var order = data.order();
        byte[] pdf = receipts.generate(order.orderCode(), data.user().fullName(), data.user().email(),
                data.product().title(), order.amount(), order.completedAt());
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename("Receipt-" + order.orderCode() + ".pdf").build().toString())
                .body(pdf);
    }

    @GetMapping("/{id}/editions")
    public ApiResponse<java.util.Map<String,Object>> editions(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id)
            throws SQLException {
        return editions.describe(orderService.downloadableProduct(UUID.fromString(jwt.getSubject()),id));
    }

    @GetMapping("/{id}/download")
    public void download(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
            @RequestParam(required=false) Integer version, HttpServletResponse response)
            throws SQLException, IOException {
        UUID product = orderService.downloadableProduct(UUID.fromString(jwt.getSubject()),id);
        var assets = editions.assets(product, version);
        response.setHeader(HttpHeaders.CACHE_CONTROL, "private, no-store");
        if (assets.size()>1) {
            editions.zip(assets,response);
            return;
        }
        String key = assets.getFirst().key();
        try (var file = storage.open(key)) {
            response.setContentType(MediaType.APPLICATION_OCTET_STREAM_VALUE);
            response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
            response.setHeader(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                    .filename(file.name(), StandardCharsets.UTF_8).build().toString());
            response.setContentLengthLong(file.length());
            file.stream().transferTo(response.getOutputStream());
        }
    }
}
