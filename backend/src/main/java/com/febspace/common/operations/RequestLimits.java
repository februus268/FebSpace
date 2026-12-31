package com.febspace.common.operations;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class RequestLimits {
    private final JdbcTemplate db;

    public static String digest(String input) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    public void check(String action, String identity, int max, int seconds) {
        String key = digest(action + ":" + identity.trim().toLowerCase(Locale.ROOT));
        int changed = db.update("""
                INSERT INTO request_limits(bucket,hits,expires_at) VALUES(?,1,now()+? * interval '1 second')
                ON CONFLICT(bucket) DO UPDATE SET
                    hits=CASE WHEN request_limits.expires_at<=now() THEN 1 ELSE request_limits.hits+1 END,
                    expires_at=CASE WHEN request_limits.expires_at<=now() THEN excluded.expires_at ELSE request_limits.expires_at END
                WHERE request_limits.expires_at<=now() OR request_limits.hits < ?
                """, key, seconds, max);
        if (changed == 0) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                "Too many requests. Please try again later.");
    }
}
