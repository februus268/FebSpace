package com.febspace.identity.internal;

import com.febspace.common.operations.MailDelivery;
import com.febspace.common.operations.Operations;
import com.febspace.common.operations.RequestLimits;
import java.net.URI;
import java.time.Duration;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.HtmlUtils;

@Service
@RequiredArgsConstructor
public class AccountLinks {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final JdbcTemplate db;
    private final ApplicationEventPublisher events;
    private final PasswordEncoder passwords;
    private final MailDelivery mail;
    private final Operations operations;

    @Value("${febspace.security.oauth2-redirect-uri}")
    private String callback;

    public void requireMail() {
        if (!mail.configured()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Email is temporarily unavailable. Try again later.");
    }

    public void checkPassword(String password) {
        if (password.length() < 12 || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Use at least 12 characters and at most 72 UTF-8 bytes.");
        }
    }

    private final StringRedisTemplate redis;
    private static final Duration TTL = Duration.ofMinutes(20);
    private static final DefaultRedisScript<Long> CONSUME = new DefaultRedisScript<>(
            "if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('del',KEYS[1]) end return 0", Long.class);

    private String pendingKey(String email) {
        return "registration:" + RequestLimits.digest(email);
    }

    void enroll(String email, String hash, String name) {
        byte[] random = new byte[32];
        RANDOM.nextBytes(random);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
        String digest = RequestLimits.digest(token);
        String key = pendingKey(email);
        redis.opsForValue().set("verify:" + digest, key, TTL);
        redis.opsForValue().set(key, String.join("\n", digest, hash, email, name), TTL);
        events.publishEvent(new Link(email, token, "verify"));
    }

    private void verify(String digest, String password) {
        String key = redis.opsForValue().get("verify:" + digest);
        if (key == null) throw invalid();
        String value = redis.opsForValue().get(key);
        if (value == null) throw invalid();
        String[] fields = value.split("\n", 4);
        if (!fields[0].equals(digest) || !passwords.matches(password, fields[1])) throw invalid();
        UUID id = db.query("""
                INSERT INTO users(email,password_hash,full_name) VALUES(?,?,?)
                ON CONFLICT(email) DO NOTHING RETURNING id
                """, (rs,n) -> rs.getObject(1,UUID.class),fields[2],fields[1],fields[3])
                .stream().findFirst().orElseThrow(AccountLinks::invalid);
        db.update("INSERT INTO account_security(user_id,verified_at) VALUES(?,now())",id);
        if (!Long.valueOf(1).equals(redis.execute(CONSUME,List.of(key),value))) throw invalid();
        redis.delete("verify:" + digest);
    }

    @Transactional
    public void request(String email, String purpose) {
        requireMail();
        if ("verify".equals(purpose)) {
            String key = pendingKey(email.trim().toLowerCase(java.util.Locale.ROOT));
            String value = redis.opsForValue().get(key);
            if (value != null && Long.valueOf(1).equals(redis.execute(CONSUME,List.of(key),value))) {
                String[] fields = value.split("\n", 4);
                enroll(fields[2], fields[1], fields[3]);
            }
            return;
        }
        db.query("""
                SELECT id,email FROM users WHERE email=lower(btrim(?)) AND provider='LOCAL'
                AND status='ACTIVE' FOR UPDATE
                """, rs -> { issue(rs.getObject(1, UUID.class), rs.getString(2), purpose); }, email);
    }

    public record Link(String email, String token, String purpose) {
        @Override public String toString() { return "Account link [redacted]"; }
    }

    private void issue(UUID id, String email, String purpose) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        db.update("""
                INSERT INTO account_links(user_id,purpose,digest,expires_at)
                VALUES(?,?,?,now()+interval '20 minutes')
                ON CONFLICT(user_id,purpose) DO UPDATE SET digest=excluded.digest, expires_at=excluded.expires_at
                """, id, purpose, RequestLimits.digest(token));
        events.publishEvent(new Link(email, token, purpose));
    }

    @Async
    @TransactionalEventListener
    public void send(Link link) {
        boolean reset = link.purpose().equals("reset");
        String title = reset ? "Reset your password" : "Verify your email";
        try {
            String url = URI.create(callback).resolve(reset ? "/reset-password" : "/verify-email") + "#" + link.token();
            mail.send(link.email(), "[FebSpace] " + title,
                    "<p><a href=\"" + HtmlUtils.htmlEscape(url) + "\">" + title + "</a></p>"
                    + "<p>This link expires in 20 minutes and works once. If you did not request it, ignore this email.</p>",
                    List.of(), "account-" + UUID.randomUUID());
        } catch (Exception failure) {
            operations.record("Account email failed");
        }
    }

    @Transactional
    public void redeem(String token, String password, String purpose) {
        String digest = RequestLimits.digest(token);
        if ("verify".equals(purpose)) {
            verify(digest,password);
            return;
        }
        checkPassword(password);
        UUID id = db.query("""
                SELECT u.id FROM account_links l JOIN users u ON u.id=l.user_id
                WHERE l.digest=? AND l.purpose='reset' AND l.expires_at>clock_timestamp()
                  AND u.provider='LOCAL' AND u.status='ACTIVE' FOR UPDATE OF u
                """, (rs,n) -> rs.getObject(1,UUID.class), digest)
                .stream().findFirst().orElseThrow(AccountLinks::invalid);
        if (db.update("DELETE FROM account_links WHERE digest=? AND expires_at>clock_timestamp()", digest) != 1)
            throw invalid();
        db.update("UPDATE users SET password_hash=?,updated_at=now() WHERE id=?", passwords.encode(password), id);
        db.update("DELETE FROM account_links WHERE user_id=?", id);
        db.update("""
                INSERT INTO account_security(user_id,verified_at,session_version) VALUES(?,now(),1)
                ON CONFLICT(user_id) DO UPDATE SET session_version=account_security.session_version+1
                """, id);
    }

    private static IllegalArgumentException invalid() {
        return new IllegalArgumentException("Invalid or expired link, or incorrect password. Request a new link.");
    }
}
