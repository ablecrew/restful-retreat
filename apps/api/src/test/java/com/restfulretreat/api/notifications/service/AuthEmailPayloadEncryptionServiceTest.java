
package com.restfulretreat.api.notifications.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class AuthEmailPayloadEncryptionServiceTest {

    private AuthEmailPayloadEncryptionService encryptionService;

    @BeforeEach
    void setUp() {
        byte[] testKey = new byte[32];

        for (int i = 0; i < testKey.length; i++) {
            testKey[i] = (byte) (i + 1);
        }

        String encodedKey = Base64.getEncoder()
                .encodeToString(testKey);

        encryptionService =
                new AuthEmailPayloadEncryptionService(encodedKey);
    }

    @Test
    void encryptsAndDecryptsPayloadSuccessfully() {
        String plaintext =
                "Verify your email using token: sample-secret-token";

        String encrypted = encryptionService.encrypt(plaintext);

        assertNotEquals(plaintext, encrypted);
        assertTrue(encrypted.startsWith("v1:"));

        assertEquals(
                plaintext,
                encryptionService.decrypt(encrypted)
        );
    }

    @Test
    void generatesDifferentCiphertextForSamePlaintext() {
        String plaintext = "sample-authentication-token";

        String first = encryptionService.encrypt(plaintext);
        String second = encryptionService.encrypt(plaintext);

        assertNotEquals(first, second);

        assertEquals(plaintext, encryptionService.decrypt(first));
        assertEquals(plaintext, encryptionService.decrypt(second));
    }

    @Test
    void rejectsTamperedCiphertext() {
        String encrypted =
                encryptionService.encrypt("sample-secret-token");

        char replacement = encrypted.charAt(encrypted.length() - 1) == 'A'
                ? 'B'
                : 'A';

        String tampered = encrypted.substring(0, encrypted.length() - 1)
                + replacement;

        assertThrows(
                IllegalStateException.class,
                () -> encryptionService.decrypt(tampered)
        );
    }

    @Test
    void rejectsUnsupportedPayloadVersion() {
        assertThrows(
                IllegalArgumentException.class,
                () -> encryptionService.decrypt("v2:invalid-payload")
        );
    }

    @Test
    void rejectsInvalidEncryptionKey() {
        String invalidKey = Base64.getEncoder()
                .encodeToString("short-key".getBytes(StandardCharsets.UTF_8));

        assertThrows(
                IllegalStateException.class,
                () -> new AuthEmailPayloadEncryptionService(invalidKey)
        );
    }

    @Test
    void rejectsEmptyPlaintext() {
        assertThrows(
                IllegalArgumentException.class,
                () -> encryptionService.encrypt(" ")
        );
    }
}
