package com.febspace.identity.internal;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.Base64;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class OAuthExchange {
    public static final String CHALLENGE = "febspace.oauth.challenge";
    private final StringRedisTemplate redis;

    public UUID issue(String challenge, String token) {
        UUID code = UUID.randomUUID();
        redis.opsForValue().set(key(code, challenge), token, Duration.ofSeconds(60));
        return code;
    }

    public String redeem(UUID code, String verifier) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));
            String challenge = Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
            String token = redis.opsForValue().getAndDelete(key(code, challenge));
            if (token == null) throw new IllegalArgumentException("Invalid or expired sign-in code.");
            return token;
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private String key(UUID code, String challenge) {
        return "febspace:oauth:" + code + ":" + challenge;
    }
}
