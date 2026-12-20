package com.railnova.payment;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** HMAC-SHA256 signature over the exact bytes of a payment callback. A callback without a valid signature is ignored. */
@Component
public class WebhookSigner {
    private final byte[] key;

    public WebhookSigner(@Value("${railnova.payment.webhook-secret:}") String secret, @Value("${railnova.jwt.secret}") String jwtSecret) {
        // An empty setting (for example from Docker Compose) means "use the default", which is derived from the JWT secret.
        this.key = (secret == null || secret.isBlank() ? "webhook:" + jwtSecret : secret).getBytes(StandardCharsets.UTF_8);
    }

    public String sign(String body) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    public boolean verify(String body, String signature) {
        if (signature == null) return false;
        return MessageDigest.isEqual(sign(body).getBytes(StandardCharsets.UTF_8), signature.trim().toLowerCase().getBytes(StandardCharsets.UTF_8));
    }
}
