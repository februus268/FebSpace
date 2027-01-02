package com.febspace.identity.internal;

import static org.junit.jupiter.api.Assertions.*;

import com.febspace.db.UsersQueries;
import java.time.Duration;
import java.util.UUID;
import net.datafaker.Faker;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.AfterAll;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import static com.febspace.common.FrontendRequests.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties={"spring.mail.host=localhost","spring.mail.username=test@example.test","febspace.resend.api-key="})
@AutoConfigureMockMvc
@org.springframework.test.context.event.RecordApplicationEvents
@Transactional // Roll back test data after each test.
class AuthServiceTest {

    private static final String SCHEMA = "auth_test_" + UUID.randomUUID().toString().replace("-", "");

    @DynamicPropertySource
    static void isolateDatabase(DynamicPropertyRegistry properties) {
        properties.add("spring.flyway.schemas", () -> SCHEMA);
        properties.add("spring.flyway.default-schema", () -> SCHEMA);
        properties.add("spring.datasource.hikari.schema", () -> SCHEMA);
    }

    @AfterAll
    static void removeTestSchema(@Autowired JdbcTemplate jdbc) {
        jdbc.execute("DROP SCHEMA " + SCHEMA + " CASCADE");
    }

    @Autowired
    private OAuthExchange exchange;

    @Test
    void oauthCodeRequiresOriginalVerifierAndCanOnlyBeUsedOnce() throws Exception {
        String verifier = "A".repeat(43);
        byte[] digest = java.security.MessageDigest.getInstance("SHA-256")
                .digest(verifier.getBytes(java.nio.charset.StandardCharsets.US_ASCII));
        String challenge = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        String email = "oauth-" + UUID.randomUUID() + "@example.test";
        String token = authService.loginWithProvider(email, "Test", "GOOGLE", UUID.randomUUID().toString(), null);
        UUID code = exchange.issue(challenge, token);
        assertThrows(IllegalArgumentException.class, () -> exchange.redeem(code, "B".repeat(43)));
        assertEquals(email, jwtDecoder.decode(exchange.redeem(code, verifier)).getClaimAsString("email"));
        assertThrows(IllegalArgumentException.class, () -> exchange.redeem(code, verifier));
    }

    @Test
    void profileUsesAuthenticatedIdentityAndRequiresActiveAccount(@Autowired MockMvc mvc) throws Exception {
        String email = UUID.randomUUID() + "@example.test";
        UUID id = authService.register(email, "test-password", "Profile Owner");
        String bearer = "Bearer " + authService.login(email, "test-password");
        String path = "/api/v1/users/me";
        mvc.perform(get(path).accept("application/json")).andExpect(status().isUnauthorized());
        mvc.perform(get(path).header("Authorization", bearer).param("userId", UUID.randomUUID().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(id.toString()))
                .andExpect(jsonPath("$.data.email").value(email))
                .andExpect(jsonPath("$.data.fullName").value("Profile Owner"))
                .andExpect(jsonPath("$.data.provider").value("LOCAL"))
                .andExpect(jsonPath("$.data.createdAt").exists())
                .andExpect(jsonPath("$.data.passwordHash").doesNotExist());
        jdbc.update("UPDATE users SET status = 'LOCKED' WHERE id = ?", id);
        mvc.perform(get(path).header("Authorization", bearer)).andExpect(status().isForbidden());
    }

    private final Faker faker = new Faker();

    @Autowired
    private JwtDecoder jwtDecoder;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private AuthService authService;

    @Autowired
    private UsersQueries usersQueries;

    @Test
    void register_ShouldCreateUserSuccessfully() throws Exception {
        String email = faker.internet().safeEmailAddress(faker.internet().uuidv4());
        String password = faker.internet().password(12, 20);
        String fullName = faker.name().fullName();

        UUID userId = authService.register(email, password, fullName);

        var savedUser = usersQueries.getUserByEmail(email).orElseThrow();
        assertEquals(userId, savedUser.id());
        assertEquals("LOCAL", savedUser.provider());
        assertNull(savedUser.providerId());
        assertEquals(fullName, savedUser.fullName());
        assertTrue(passwordEncoder.matches(password, savedUser.passwordHash()));
    }

    @Test
    void register_ShouldThrowException_WhenEmailAlreadyExists() throws Exception {
        String email = faker.internet().safeEmailAddress(faker.internet().uuidv4());
        authService.register(email, faker.internet().password(12, 20), faker.name().fullName());

        String otherPassword = faker.internet().password(12, 20);
        String otherName = faker.name().fullName();
        assertThrows(IllegalArgumentException.class,
                () -> authService.register(email, otherPassword, otherName));
    }

    @Test
    void signupOnlyCreatesCustomerAfterLatestVerification(@Autowired AccountLinks links,
            @Autowired org.springframework.test.context.event.ApplicationEvents events) throws Exception {
        String email = UUID.randomUUID() + "@example.test";
        authService.signup(email,"first-password","First Name");
        authService.signup(email,"second-password","Updated Name");
        links.request(email,"verify");
        var tokens = events.stream(AccountLinks.Link.class).map(AccountLinks.Link::token).toList();
        assertEquals(3,tokens.size());
        assertThrows(IllegalArgumentException.class,()->links.redeem(tokens.get(0),"first-password","verify"));
        assertThrows(IllegalArgumentException.class,()->links.redeem(tokens.get(1),"second-password","verify"));
        assertThrows(IllegalArgumentException.class,()->links.redeem(tokens.get(2),"first-password","verify"));
        assertTrue(usersQueries.getUserByEmail(email).isEmpty());
        links.redeem(tokens.get(2),"second-password","verify");
        assertEquals("Updated Name", usersQueries.getUserByEmail(email).orElseThrow().fullName());
    }

    @Test
    void login_validCredentials_returnsSignedToken() throws Exception {
        String email = faker.internet().safeEmailAddress(faker.internet().uuidv4());
        String password = faker.internet().password(12, 20);
        UUID userId = authService.register(email, password, faker.name().fullName());

        var token = jwtDecoder.decode(authService.login(email, password));

        assertEquals(userId.toString(), token.getSubject());
        assertEquals(email, token.getClaimAsString("email"));
        assertEquals("CUSTOMER", token.getClaimAsString("role"));
        assertEquals(Duration.ofHours(24), Duration.between(token.getIssuedAt(), token.getExpiresAt()));
    }

    @Test
    void login_unknownEmail_returnsGenericError() {
        assertLoginRejected(faker.internet().safeEmailAddress(faker.internet().uuidv4()), "wrong-password");
    }

    @Test
    void login_wrongPassword_returnsGenericError() throws Exception {
        String email = faker.internet().safeEmailAddress(faker.internet().uuidv4());
        String password = faker.internet().password(12, 20);
        authService.register(email, password, faker.name().fullName());
        assertLoginRejected(email, password + "!");
    }

    @Test
    void login_lockedUser_returnsGenericError() throws Exception {
        String email = faker.internet().safeEmailAddress(faker.internet().uuidv4());
        String password = faker.internet().password(12, 20);
        UUID userId = authService.register(email, password, faker.name().fullName());
        jdbc.update("UPDATE users SET status = 'LOCKED' WHERE id = ?", userId);
        assertLoginRejected(email, password);
    }

    @Test
    void oauthAccountsCannotSignInWithLocalPasswords() throws Exception {
        for (String provider : java.util.List.of("GOOGLE", "GITHUB")) {
            String email = faker.internet().safeEmailAddress(faker.internet().uuidv4());
            jdbc.update("""
                    INSERT INTO users (email, full_name, provider, provider_id, avatar_url)
                    VALUES (?, ?, ?, 'shared-id', 'https://example.org/avatar.png')
                    """, email, faker.name().fullName(), provider);
            var user = usersQueries.getUserByEmail(email).orElseThrow();
            assertEquals(provider, user.provider());
            assertNull(user.passwordHash());
            assertEquals("https://example.org/avatar.png", user.avatarUrl());
            assertLoginRejected(email, "password");
        }
    }

    private void assertLoginRejected(String email, String password) {
        var error = assertThrows(IllegalArgumentException.class, () -> authService.login(email, password));
        assertTrue(error.getMessage().startsWith("We couldn't sign you in with those details."));
    }

    @Test
    void verificationAndResetAreSingleUseAndResetRevokesSessions(@Autowired AccountLinks links, @Autowired org.springframework.test.context.event.ApplicationEvents events) throws Exception {
        String email = UUID.randomUUID()+"@example.test";
        String password = "temporary-password";
        authService.signup(email, password, "Test");
        assertLoginRejected(email,password);
        String token = events.stream(AccountLinks.Link.class).findFirst().orElseThrow().token();
        String digest = com.febspace.common.operations.RequestLimits.digest(token);
        links.redeem(token,password,"verify");
        UUID id = usersQueries.getUserByEmail(email).orElseThrow().id();
        assertThrows(IllegalArgumentException.class, () -> links.redeem(token,password,"verify"));
        String jwt = authService.login(email,password);
        jwtDecoder.decode(jwt);
        links.request(email,"reset");
        assertEquals(1,jdbc.update("UPDATE account_links SET digest=? WHERE user_id=?",digest,id));
        links.redeem(token,"replacement-password","reset");
        assertThrows(IllegalArgumentException.class, () -> links.redeem(token,password,"reset"));
        assertThrows(org.springframework.security.oauth2.jwt.JwtException.class, () -> jwtDecoder.decode(jwt));
        jwtDecoder.decode(authService.login(email,"replacement-password"));
    }

    @Test
    void throttlesRepeatedRequests(@Autowired com.febspace.common.operations.RequestLimits limits) {
        limits.check("test","Example",1,60);
        var error = assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> limits.check("test","example",1,60));
        assertEquals(429,error.getStatusCode().value());
    }
}
