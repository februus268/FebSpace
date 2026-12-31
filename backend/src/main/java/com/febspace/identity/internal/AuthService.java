package com.febspace.identity.internal;

import com.febspace.db.UsersQueries;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final String INVALID_CREDENTIALS = "Invalid email or password.";

    private final AccountLinks links;
    private final org.springframework.jdbc.core.JdbcTemplate db;
    private final JwtEncoder jwtEncoder;
    private final UsersQueries usersQueries;
    private final PasswordEncoder passwordEncoder;

    @Transactional(rollbackFor = Exception.class)
    public UUID signup(String email, String rawPassword, String fullName) throws SQLException {
        links.requireMail();
        links.checkPassword(rawPassword);
        UUID id = register(email, rawPassword, fullName);
        links.enroll(id, email.trim());
        return id;
    }

    @Transactional(rollbackFor = Exception.class)
    public UUID register(String email, String rawPassword, String fullName) throws SQLException {
        // Check Email Existence
        if (usersQueries.getUserByEmail(email).isPresent()) {
            throw new IllegalArgumentException("Email exists");
        }

        // Create New User In Transaction
        String hashedPassword = passwordEncoder.encode(rawPassword);
        return usersQueries.createUser(email, hashedPassword, fullName)
                .orElseThrow(() -> new IllegalStateException("Failed to create user"))
                .id();
    }

    @Transactional
    public String login(String email, String rawPassword) throws SQLException {
        // Serialize session issuance with password changes for this account.
        db.query("SELECT id FROM users WHERE email=lower(btrim(?)) FOR SHARE", (rs,n) -> rs.getString(1), email);
        var user = usersQueries.getUserByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException(INVALID_CREDENTIALS));

        if (!"ACTIVE".equals(user.status()) || !"LOCAL".equals(user.provider())
                || user.passwordHash() == null || !passwordEncoder.matches(rawPassword, user.passwordHash())) {
            throw new IllegalArgumentException(INVALID_CREDENTIALS);
        }

        if (Boolean.TRUE.equals(db.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM account_security WHERE user_id=? AND verified_at IS NULL)",
                Boolean.class, user.id()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Please verify your email before signing in.");
        }
        return issueToken(user.id(), user.email(), user.role());
    }

    @Transactional(rollbackFor = Exception.class)
    public String loginWithProvider(String email, String fullName, String provider, String providerId,
            String avatarUrl) throws SQLException {
        var user = usersQueries.upsertOauthUser(email, fullName, provider, providerId, avatarUrl)
                .orElseThrow(() -> new IllegalStateException("OAuth account unavailable."));
        if (!"ACTIVE".equals(user.status())) throw new IllegalArgumentException(INVALID_CREDENTIALS);
        return issueToken(user.id(), user.email(), user.role());
    }

    public record Profile(UUID id, String fullName, String email, String role, String provider,
            OffsetDateTime createdAt) {}

    @Transactional(readOnly = true)
    public Profile getProfile(UUID userId) throws SQLException {
        var user = usersQueries.getUserById(userId)
                .filter(row -> "ACTIVE".equals(row.status()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Account unavailable."));
        return new Profile(user.id(), user.fullName(), user.email(), user.role(), user.provider(), user.createdAt());
    }

    public long sessionVersion(UUID id) {
        return db.queryForObject("SELECT COALESCE((SELECT session_version FROM account_security WHERE user_id=?),0)",
                Long.class, id);
    }

    private String issueToken(UUID id, String email, String role) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(id.toString())
                .claim("email", email)
                .claim("role", role)
                .claim("version", sessionVersion(id))
                .issuedAt(now)
                .expiresAt(now.plus(24, ChronoUnit.HOURS))
                .build();

        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        return jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }
}
