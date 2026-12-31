package com.febspace.admin;

import com.febspace.common.response.ApiResponse;
import com.febspace.db.AdminQueries;
import com.febspace.db.AdminQueries.*;
import com.febspace.db.LedgerTransactionsQueries;
import java.sql.SQLException;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class AdminController {
    private final AdminQueries queries;
    private final LedgerTransactionsQueries ledger;

    private void checkPage(int limit, int offset) {
        if (limit < 1 || limit > 100 || offset < 0) throw new IllegalArgumentException("Invalid pagination.");
    }

    @GetMapping("/products")
    public ApiResponse<List<AdminDocumentsRow>> products(@RequestParam(defaultValue = "20") int limit,
            @RequestParam(defaultValue = "0") int offset) throws SQLException {
        checkPage(limit, offset);
        return ApiResponse.ok("Documents.", queries.adminDocuments(limit, offset));
    }

    @GetMapping("/orders")
    public ApiResponse<List<AdminOrdersRow>> orders(@RequestParam(defaultValue = "20") int limit,
            @RequestParam(defaultValue = "0") int offset) throws SQLException {
        checkPage(limit, offset);
        return ApiResponse.ok("Orders.", queries.adminOrders(limit, offset));
    }

    @GetMapping("/customers")
    public ApiResponse<List<AdminCustomersRow>> customers(@RequestParam(defaultValue = "20") int limit,
            @RequestParam(defaultValue = "0") int offset) throws SQLException {
        checkPage(limit, offset);
        return ApiResponse.ok("Customers.", queries.adminCustomers(limit, offset));
    }

    @GetMapping("/ledger")
    public ApiResponse<List<AdminLedgerRow>> ledger(@RequestParam(defaultValue = "20") int limit,
            @RequestParam(defaultValue = "0") int offset) throws SQLException {
        checkPage(limit, offset);
        return ApiResponse.ok("Ledger.", queries.adminLedger(limit, offset));
    }

    @GetMapping("/ledger/balance")
    public ApiResponse<Long> balance() throws SQLException {
        return ApiResponse.ok("Net balance.", ledger.getLatestLedgerBalance().orElse(0L));
    }

    public record Report(String month, List<AdminRevenueRow> days, List<AdminTopDocumentsRow> top) {}

    @GetMapping("/revenue")
    public ApiResponse<Report> revenue(@RequestParam(required = false) String month) throws SQLException {
        var zone = ZoneId.of("Asia/Ho_Chi_Minh");
        try {
            var period = month == null ? YearMonth.now(zone) : YearMonth.parse(month);
            if (period.getYear() < 1 || period.getYear() > 9999) throw new IllegalArgumentException("Invalid year.");
            var start = period.atDay(1).atStartOfDay(zone).toOffsetDateTime();
            var end = start.plusMonths(1);
            return ApiResponse.ok("Monthly revenue.", new Report(period.toString(),
                    queries.adminRevenue(start, end), queries.adminTopDocuments(start, end)));
        } catch (DateTimeParseException ex) {
            throw new IllegalArgumentException("Expected YYYY-MM.");
        }
    }
}
