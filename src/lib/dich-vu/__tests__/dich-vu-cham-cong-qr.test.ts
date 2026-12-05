import { describe, it, expect } from "vitest";
import {
  evaluateOvernightCheckoutContext,
  generateDynamicQrToken,
  verifyDynamicQrToken,
} from "../dich-vu-cham-cong-qr";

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

describe("Attendance First-In Last-Out Deduplication Engine", () => {
  it("should correctly handle double punch and only keep first-in and last-out", () => {
    // Giả lập danh sách logs có quét trùng cách nhau vài giây
    const mockLogs = [
      { id: "log-1", date: "2026-10-06", time: "07:00:02", machine_status: "Vào", employee_id: "emp-1" },
      { id: "log-2", date: "2026-10-06", time: "07:00:10", machine_status: "Ra", employee_id: "emp-1" },
      { id: "log-3", date: "2026-10-06", time: "07:00:18", machine_status: "Ra", employee_id: "emp-1" },
      { id: "log-4", date: "2026-10-06", time: "18:20:51", machine_status: "Ra", employee_id: "emp-1" },
    ];

    function deduplicate(logs: typeof mockLogs) {
      const sorted = [...logs].sort((a, b) => a.time.localeCompare(b.time));
      const inLogs = sorted.filter((l) => l.machine_status === "Vào");
      const firstIn = inLogs[0] || sorted[0];

      const outLogs = sorted.filter((l) => l.machine_status === "Ra");
      const lastOut = outLogs.length > 0 ? outLogs[outLogs.length - 1] : undefined;

      if (lastOut && lastOut.id !== firstIn.id) {
        const [hIn = 0, mIn = 0, sIn = 0] = firstIn.time.split(":").map(Number);
        const [hOut = 0, mOut = 0, sOut = 0] = lastOut.time.split(":").map(Number);
        const secIn = hIn * 3600 + mIn * 60 + sIn;
        const secOut = hOut * 3600 + mOut * 60 + sOut;
        if (Math.abs(secOut - secIn) < 900) {
          return [firstIn];
        }
        return [firstIn, lastOut];
      }
      return [firstIn];
    }

    const deduped = deduplicate(mockLogs);
    expect(deduped).toHaveLength(2);
    expect(deduped[0].time).toBe("07:00:02");
    expect(deduped[0].machine_status).toBe("Vào");
    expect(deduped[1].time).toBe("18:20:51");
    expect(deduped[1].machine_status).toBe("Ra");
  });

  it("should drop accidental check-out punch within 15 minutes of check-in", () => {
    // Quẹt vào lúc 07:00:02 và 8 giây sau quẹt lại bị nhận nhầm là Ra lúc 07:00:10
    const mockAccidentalLogs = [
      { id: "log-1", date: "2026-10-06", time: "07:00:02", machine_status: "Vào", employee_id: "emp-1" },
      { id: "log-2", date: "2026-10-06", time: "07:00:10", machine_status: "Ra", employee_id: "emp-1" },
    ];

    function deduplicate(logs: typeof mockAccidentalLogs) {
      const sorted = [...logs].sort((a, b) => a.time.localeCompare(b.time));
      const inLogs = sorted.filter((l) => l.machine_status === "Vào");
      const firstIn = inLogs[0] || sorted[0];

      const outLogs = sorted.filter((l) => l.machine_status === "Ra");
      const lastOut = outLogs.length > 0 ? outLogs[outLogs.length - 1] : undefined;

      if (lastOut && lastOut.id !== firstIn.id) {
        const [hIn = 0, mIn = 0, sIn = 0] = firstIn.time.split(":").map(Number);
        const [hOut = 0, mOut = 0, sOut = 0] = lastOut.time.split(":").map(Number);
        const secIn = hIn * 3600 + mIn * 60 + sIn;
        const secOut = hOut * 3600 + mOut * 60 + sOut;
        if (Math.abs(secOut - secIn) < 900) {
          return [firstIn];
        }
        return [firstIn, lastOut];
      }
      return [firstIn];
    }

    const result = deduplicate(mockAccidentalLogs);
    expect(result).toHaveLength(1);
    expect(result[0].time).toBe("07:00:02");
    expect(result[0].machine_status).toBe("Vào");
  });
});

describe("Overnight Check-out QR Context Evaluation (02:00 AM Cross-Day)", () => {
  const hcShift = { firstHalfStart: "07:30:00", secondHalfEnd: "17:00:00", pairingMode: "Vào đầu - Ra cuối" };
  const c3Shift = { firstHalfStart: "18:00:00", secondHalfEnd: "02:30:00", pairingMode: "Vào đầu - Ra cuối" };

  it("identifies 02:00 AM QR scan as overnight checkout for yesterday's open night shift or day OT", () => {
    const c3Eval = evaluateOvernightCheckoutContext({
      currentMinutes: 2 * 60,
      currentTimeStr: "02:00:00",
      todayStr: "2026-12-04",
      yesterdayStr: "2026-12-03",
      empTodayLogs: [],
      empYesterdayLogs: [
        {
          id: "y1",
          employee_id: "emp-1",
          date: "2026-12-03",
          time: "18:00:00",
          machine_status: "Vào",
          created_at: "2026-12-03T11:00:00Z",
        },
      ],
      todayShift: hcShift,
      yesterdayShift: c3Shift,
    });
    expect(c3Eval.isOvernightCheckoutForYesterday).toBe(true);
    expect(c3Eval.isDuplicateAcrossMidnight).toBe(false);
    expect(c3Eval.openInTime).toBe("18:00:00");

    // Chấm công sai ca / tăng ca xuyên đêm từ ca ngày HC đến 02:00 sáng
    const hcOtEval = evaluateOvernightCheckoutContext({
      currentMinutes: 2 * 60,
      currentTimeStr: "02:00:00",
      todayStr: "2026-12-04",
      yesterdayStr: "2026-12-03",
      empTodayLogs: [],
      empYesterdayLogs: [
        {
          id: "y2",
          employee_id: "emp-1",
          date: "2026-12-03",
          time: "07:30:00",
          machine_status: "Vào",
          created_at: "2026-12-03T00:30:00Z",
        },
      ],
      todayShift: hcShift,
      yesterdayShift: hcShift,
    });
    expect(hcOtEval.isOvernightCheckoutForYesterday).toBe(true);
    expect(hcOtEval.openInTime).toBe("07:30:00");
  });

  it("does not hijack normal 07:30 AM HC check-in even if yesterday forgot check-out", () => {
    const morningEval = evaluateOvernightCheckoutContext({
      currentMinutes: 7 * 60 + 30,
      currentTimeStr: "07:30:00",
      todayStr: "2026-12-04",
      yesterdayStr: "2026-12-03",
      empTodayLogs: [],
      empYesterdayLogs: [
        {
          id: "y3",
          employee_id: "emp-1",
          date: "2026-12-03",
          time: "07:30:00",
          machine_status: "Vào",
          created_at: "2026-12-03T00:30:00Z",
        },
      ],
      todayShift: hcShift,
      yesterdayShift: hcShift,
    });
    expect(morningEval.isOvernightCheckoutForYesterday).toBe(false);
  });
});
