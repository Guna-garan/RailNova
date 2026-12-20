package com.railnova.security;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Base64;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class JwtServiceTest {
    private static String secret(int bytes) {
        byte[] b = new byte[bytes];
        for (int i = 0; i < bytes; i++) b[i] = (byte) (i * 7 + 3);
        return Base64.getEncoder().encodeToString(b);
    }

    @Test
    void issuedTokenRoundTripsWithIdentityAndRoles() {
        JwtService jwt = new JwtService(secret(48), 15);
        UUID id = UUID.randomUUID();
        AuthenticatedUser u = jwt.parse(jwt.issue(id, List.of("PASSENGER"))).orElseThrow();
        assertEquals(id, u.id());
        assertEquals(List.of("PASSENGER"), u.roles());
    }

    @Test
    void tamperedTokenIsRejected() {
        JwtService jwt = new JwtService(secret(48), 15);
        String token = jwt.issue(UUID.randomUUID(), List.of("ADMIN"));
        assertTrue(jwt.parse(token.substring(0, token.length() - 2) + "xx").isEmpty());
    }

    @Test
    void tokenSignedWithAnotherKeyIsRejected() {
        String token = new JwtService(secret(48), 15).issue(UUID.randomUUID(), List.of("ADMIN"));
        assertTrue(new JwtService(secret(40), 15).parse(token).isEmpty());
    }

    @Test
    void expiredTokenIsRejected() {
        JwtService jwt = new JwtService(secret(48), -1);
        assertTrue(jwt.parse(jwt.issue(UUID.randomUUID(), List.of("PASSENGER"))).isEmpty());
    }

    @Test
    void shortSecretIsRefusedAtStartup() {
        assertThrows(IllegalStateException.class, () -> new JwtService(secret(16), 15));
    }

    @Test
    void urlSafeBase64SecretsAreAccepted() {
        String urlSafe = secret(48).replace('+', '-').replace('/', '_').replace("=", "");
        JwtService jwt = new JwtService(urlSafe, 15);
        assertTrue(jwt.parse(jwt.issue(UUID.randomUUID(), List.of("PASSENGER"))).isPresent());
    }

    @Test
    void secretThatIsNotBase64IsRefusedWithAHelpfulMessage() {
        IllegalStateException e = assertThrows(IllegalStateException.class, () -> new JwtService("not base64 !!", 15));
        assertTrue(e.getMessage().contains("openssl rand -base64 48"));
    }

    @Test
    void reverifyTokensWorkOnlyForReverification() {
        JwtService jwt = new JwtService(secret(48), 15);
        UUID id = UUID.randomUUID();
        String proof = jwt.issueReverify(id);
        assertEquals(id, jwt.parseReverify(proof).orElseThrow());
        assertTrue(jwt.parse(proof).isEmpty(), "a re-verification proof must never work as a login token");
        assertTrue(jwt.parseReverify(jwt.issue(id, List.of("PASSENGER"))).isEmpty(), "a login token must never count as a re-verification");
        assertTrue(jwt.parseReverify(null).isEmpty());
    }

    @Test
    void garbageIsRejected() {
        assertTrue(new JwtService(secret(48), 15).parse("not.a.jwt").isEmpty());
    }
}
