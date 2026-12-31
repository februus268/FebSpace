package com.febspace.order.internal;

import java.util.Locale;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class Vouchers {
    private final JdbcTemplate db;

    public record Discount(String code, int percentOff, long listPrice, long amount) {}
    private record Rule(int percent, int capacity) {}

    public static String normalize(String input) {
        if (input == null || input.isBlank()) return null;
        String code = input.strip().toUpperCase(Locale.ROOT);
        if (!code.matches("[A-Z0-9_-]{3,32}")) throw new IllegalArgumentException("Invalid voucher code.");
        return code;
    }

    private static ResponseStatusException unavailable() {
        return new ResponseStatusException(HttpStatus.CONFLICT,"Voucher unavailable for this order.");
    }

    private static long discounted(long price, int percent) {
        // Round the discount down to a whole VND without overflowing long.
        return price - (price / 100 * percent + price % 100 * percent / 100);
    }

    private Discount calculate(String code, long price) {
        var rule = db.query("""
                SELECT percent_off,max_uses FROM vouchers
                WHERE code=? AND enabled AND expires_at>clock_timestamp() FOR UPDATE
                """, (r,n) -> new Rule(r.getInt(1),r.getInt(2)),code)
                .stream().findFirst().orElseThrow(Vouchers::unavailable);
        // Count only after acquiring the voucher lock so competing purchases see the last commit.
        long used = db.queryForObject("""
                SELECT count(*) FROM order_vouchers v JOIN orders o ON o.id=v.order_id
                WHERE v.code=? AND o.status IN ('PENDING','COMPLETED')
                """,Long.class,code);
        long amount = discounted(price,rule.percent());
        if (used >= rule.capacity() || amount <= 0 || amount >= price) throw unavailable();
        return new Discount(code,rule.percent(),price,amount);
    }

    @Transactional
    public Discount preview(UUID user, UUID product, String code) {
        Long price = db.query("""
                SELECT price FROM products p JOIN users u ON u.id=? AND u.role='CUSTOMER' AND u.status='ACTIVE'
                WHERE p.id=? AND p.status='PUBLISHED'
                """, (rs,n) -> rs.getLong(1),user,product).stream().findFirst().orElseThrow(Vouchers::unavailable);
        return calculate(normalize(code),price);
    }

    @Transactional(propagation=Propagation.MANDATORY)
    public void apply(UUID id, String code, long price) {
        var quote = calculate(code,price);
        if (db.update("UPDATE orders SET amount=? WHERE id=? AND amount=? AND status='PENDING'",
                quote.amount(),id,price) != 1) throw unavailable();
        db.update("INSERT INTO order_vouchers(order_id,code,list_price) VALUES(?,?,?)",id,code,price);
    }

    public Discount forOrder(UUID id, long amount) {
        return db.query("""
                SELECT code,percent_off,list_price FROM order_vouchers JOIN vouchers USING(code)
                WHERE order_id=?
                """, (r,n) -> new Discount(r.getString(1),r.getInt(2),r.getLong(3),amount),id)
                .stream().findFirst().orElse(null);
    }

    public static long currentPrice(Discount discount, long price) {
        return discount == null ? price : discounted(price,discount.percentOff());
    }
}
