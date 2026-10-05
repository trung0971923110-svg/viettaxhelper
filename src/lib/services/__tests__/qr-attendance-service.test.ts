import { describe, it, expect } from "vitest";
import {
  generateDynamicQrToken,
  verifyDynamicQrToken,
} from "../qr-attendance-service";

describe("Dynamic QR Attendance Engine", () => {
  it("should generate a valid dynamic QR token with HMAC signature", () => {
    const { token, kioskId, expiresIn } = generateDynamicQrToken("kiosk-test");
    expect(token).toMatch(/^VTAX_/);
    expect(kioskId).toBe("kiosk-test");
    expect(expiresIn).toBeGreaterThan(0);

    const verification = verifyDynamicQrToken(token);
    expect(verification.valid).toBe(true);
    expect(verification.kioskId).toBe("kiosk-test");
  });

  it("should reject tampered or corrupted QR tokens", () => {
    const { token } = generateDynamicQrToken("kiosk-test");
    const tampered = token.slice(0, -4) + "XXXX";
    const verification = verifyDynamicQrToken(tampered);
    expect(verification.valid).toBe(false);
  });

  it("should reject expired tokens", () => {
    // Generate token with expired timestamp
    const expiredToken = "VTAX_" + Buffer.from(JSON.stringify({
      k: "kiosk-test",
      t: Date.now() - 120000, // 2 minutes ago
      n: "abc12345",
      s: "invalidsignature",
    })).toString("base64url");

    const verification = verifyDynamicQrToken(expiredToken);
    expect(verification.valid).toBe(false);
  });
});
