package com.capstone.backend.util;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;

public class JwtUtil {
    private static final String SECRET = "my-ultra-secure-and-very-long-secret-key-123456";
    private static final long EXPIRATION_MS = 86400000; // 24 hours

    public static String hashPassword(String password) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(password.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(hash);
        } catch (Exception e) {
            throw new RuntimeException("Failed to hash password", e);
        }
    }

    public static String generateToken(String username, String role) {
        try {
            String header = "{\"alg\":\"HS256\",\"typ\":\"JWT\"}";
            long exp = System.currentTimeMillis() + EXPIRATION_MS;
            String payload = "{\"sub\":\"" + username + "\",\"role\":\"" + role + "\",\"exp\":" + exp + "}";

            String encodedHeader = base64UrlEncode(header.getBytes(StandardCharsets.UTF_8));
            String encodedPayload = base64UrlEncode(payload.getBytes(StandardCharsets.UTF_8));

            String data = encodedHeader + "." + encodedPayload;
            String signature = hmacSha256(data, SECRET);

            return data + "." + signature;
        } catch (Exception e) {
            throw new RuntimeException("Failed to generate JWT", e);
        }
    }

    public static Map<String, String> validateTokenAndGetClaims(String token) {
        if (token == null || !token.contains(".")) {
            return null;
        }
        try {
            String[] parts = token.split("\\.");
            if (parts.length != 3) {
                return null;
            }
            String header = parts[0];
            String payload = parts[1];
            String signature = parts[2];

            // Re-calculate signature
            String data = header + "." + payload;
            String expectedSignature = hmacSha256(data, SECRET);
            if (!expectedSignature.equals(signature)) {
                return null; // Signature mismatch
            }

            // Parse payload claims
            String decodedPayload = new String(Base64.getUrlDecoder().decode(payload), StandardCharsets.UTF_8);
            
            // Extract "sub" field
            int subIndex = decodedPayload.indexOf("\"sub\":\"");
            if (subIndex == -1) return null;
            int subStart = subIndex + 7;
            int subEnd = decodedPayload.indexOf("\"", subStart);
            String sub = decodedPayload.substring(subStart, subEnd);

            // Extract "role" field
            int roleIndex = decodedPayload.indexOf("\"role\":\"");
            if (roleIndex == -1) return null;
            int roleStart = roleIndex + 8;
            int roleEnd = decodedPayload.indexOf("\"", roleStart);
            String role = decodedPayload.substring(roleStart, roleEnd);

            // Extract "exp" field
            int expIndex = decodedPayload.indexOf("\"exp\":");
            if (expIndex == -1) return null;
            int expStart = expIndex + 6;
            int expEnd = decodedPayload.indexOf("}", expStart);
            if (expEnd == -1) {
                expEnd = decodedPayload.indexOf(",", expStart);
            }
            long exp = Long.parseLong(decodedPayload.substring(expStart, expEnd).trim());

            if (System.currentTimeMillis() > exp) {
                return null; // Expired
            }

            Map<String, String> claims = new HashMap<>();
            claims.put("username", sub);
            claims.put("role", role);
            return claims;
        } catch (Exception e) {
            return null;
        }
    }

    private static String base64UrlEncode(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String hmacSha256(String data, String secret) throws Exception {
        Mac hmac = Mac.getInstance("HmacSHA256");
        SecretKeySpec secretKey = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        hmac.init(secretKey);
        byte[] hash = hmac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        return base64UrlEncode(hash);
    }
}
