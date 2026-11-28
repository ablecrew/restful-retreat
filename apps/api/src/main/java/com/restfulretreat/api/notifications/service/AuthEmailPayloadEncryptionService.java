
package com.restfulretreat.api.notifications.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;

@Service
public class AuthEmailPayloadEncryptionService {

    private static final String ALGORITHM = "AES/GCM/NoPadding";
    private static final String VERSION = "v1:";
    private static final String AAD = "restful-retreat:auth-email:v1";

    private static final int KEY_LENGTH_BYTES = 32;
    private static final int NONCE_LENGTH_BYTES = 12;
    private static final int TAG_LENGTH_BITS = 128;

    private final SecureRandom secureRandom = new SecureRandom();
    private final SecretKeySpec secretKey;

    public AuthEmailPayloadEncryptionService(
            @Value("${app.auth.email-payload-encryption-key:}")
            String encodedKey
    ) {
        if (encodedKey == null || encodedKey.isBlank()) {
            throw new IllegalStateException(
                    "Authentication email encryption key is not configured."
            );
        }

        try {
            byte[] key = Base64.getDecoder().decode(encodedKey.trim());

            if (key.length != KEY_LENGTH_BYTES) {
                throw new IllegalArgumentException(
                        "Authentication email encryption key must decode to exactly 32 bytes."
                );
            }

            this.secretKey = new SecretKeySpec(key, "AES");

            Arrays.fill(key, (byte) 0);

        } catch (IllegalArgumentException exception) {
            throw new IllegalStateException(
                    "Authentication email encryption key must be valid Base64 encoding of 32 bytes.",
                    exception
            );
        }
    }

    public String encrypt(String plaintext) {
        if (plaintext == null || plaintext.isBlank()) {
            throw new IllegalArgumentException(
                    "Authentication email payload cannot be empty."
            );
        }

        byte[] nonce = new byte[NONCE_LENGTH_BYTES];
        secureRandom.nextBytes(nonce);

        try {
            Cipher cipher = Cipher.getInstance(ALGORITHM);

            cipher.init(
                    Cipher.ENCRYPT_MODE,
                    secretKey,
                    new GCMParameterSpec(TAG_LENGTH_BITS, nonce)
            );

            cipher.updateAAD(AAD.getBytes(StandardCharsets.UTF_8));

            byte[] ciphertext = cipher.doFinal(
                    plaintext.getBytes(StandardCharsets.UTF_8)
            );

            byte[] combined = new byte[nonce.length + ciphertext.length];

            System.arraycopy(
                    nonce, 0, combined, 0, nonce.length
            );

            System.arraycopy(
                    ciphertext, 0,
                    combined, nonce.length,
                    ciphertext.length
            );

            return VERSION + Base64.getEncoder().encodeToString(combined);

        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException(
                    "Could not encrypt authentication email payload.",
                    exception
            );
        }
    }

    public String decrypt(String encryptedPayload) {
        if (encryptedPayload == null
                || !encryptedPayload.startsWith(VERSION)) {
            throw new IllegalArgumentException(
                    "Unsupported or invalid authentication email payload."
            );
        }

        try {
            byte[] combined = Base64.getDecoder().decode(
                    encryptedPayload.substring(VERSION.length())
            );

            if (combined.length <= NONCE_LENGTH_BYTES) {
                throw new IllegalArgumentException(
                        "Invalid authentication email payload."
                );
            }

            byte[] nonce = Arrays.copyOfRange(
                    combined, 0, NONCE_LENGTH_BYTES
            );

            byte[] ciphertext = Arrays.copyOfRange(
                    combined, NONCE_LENGTH_BYTES, combined.length
            );

            Cipher cipher = Cipher.getInstance(ALGORITHM);

            cipher.init(
                    Cipher.DECRYPT_MODE,
                    secretKey,
                    new GCMParameterSpec(TAG_LENGTH_BITS, nonce)
            );

            cipher.updateAAD(AAD.getBytes(StandardCharsets.UTF_8));

            byte[] plaintext = cipher.doFinal(ciphertext);

            return new String(plaintext, StandardCharsets.UTF_8);

        } catch (GeneralSecurityException | IllegalArgumentException exception) {
            throw new IllegalStateException(
                    "Could not decrypt authentication email payload.",
                    exception
            );
        }
    }
}
