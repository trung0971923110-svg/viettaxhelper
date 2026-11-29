import { describe, it, expect } from "vitest";
import {
  createFaceChallengeSession,
  verifyFaceChallengeToken,
  markFaceChallengeCompleted,
  extractFaceBiometricVector,
  calculateCosineSimilarity,
  checkLivenessAntiSpoofing,
  encodeEnrolledFaceTemplate,
  decodeEnrolledFaceTemplate,
  verifyEmployeeFaceBiometric,
  checkFaceDuplicateAcrossEmployees,
} from "../dich-vu-khuon-mat";
import { CompanyEmployee } from "@/types/cham-cong";

describe("Biometric Face Engine - Challenge & Token Lifecycle", () => {
  const mockEmployee: CompanyEmployee = {
    id: "emp-test-01",
    username: "nhanvien01",
    full_name: "Nguyễn Văn A",
    employee_code: "NV001",
    role: "EMPLOYEE",
    permissions: ["cham_cong"],
    status: "active",
    created_at: "2026-01-01T00:00:00.000Z",
  };

  it("should create a valid cryptographically signed Face Challenge Session", () => {
    const session = createFaceChallengeSession({
      employee: mockEmployee,
      kioskId: "kiosk-reception",
      qrNonce: "nonce12345",
    });

    expect(session.sessionId).toMatch(/^fcs_/);
    expect(session.token).toMatch(/^VFAC_/);
    expect(session.employeeId).toBe("emp-test-01");
    expect(session.kioskId).toBe("kiosk-reception");
    expect(["BLINK", "CENTER_LOOK"]).toContain(session.challengeType);
    expect(session.expiresAt).toBeGreaterThan(Date.now());

    // Token verification
    const verification = verifyFaceChallengeToken(session.token);
    expect(verification.valid).toBe(true);
    expect(verification.payload?.eid).toBe("emp-test-01");
    expect(verification.payload?.kid).toBe("kiosk-reception");
  });

  it("should reject tampered or corrupted face challenge tokens", () => {
    const session = createFaceChallengeSession({
      employee: mockEmployee,
      kioskId: "kiosk-reception",
      qrNonce: "nonce12345",
    });

    const tampered = session.token.slice(0, -6) + "XXXXXX";
    const verification = verifyFaceChallengeToken(tampered);
    expect(verification.valid).toBe(false);
  });

  it("should prevent replay of face challenge sessions", () => {
    const session = createFaceChallengeSession({
      employee: mockEmployee,
      kioskId: "kiosk-reception",
      qrNonce: "nonce12345",
    });

    // Mark as completed
    markFaceChallengeCompleted(session.sessionId);

    // Second attempt must fail
    const verification = verifyFaceChallengeToken(session.token);
    expect(verification.valid).toBe(false);
    expect(verification.error).toContain("đã được sử dụng");
  });
});

describe("Biometric Face Engine - Feature Extraction & Cosine Similarity", () => {
  it("should extract a 128D normalized unit vector from image data", () => {
    const fakeImageBase64 = Buffer.from("data_image_face_pixels_sample_vector_1234567890_test_payload").toString("base64");
    const vector = extractFaceBiometricVector(fakeImageBase64);

    expect(vector).toHaveLength(128);

    // Calculate L2 norm: should be ~1.0
    let norm = 0;
    for (const val of vector) {
      norm += val * val;
    }
    expect(Math.sqrt(norm)).toBeCloseTo(1.0, 2);
  });

  it("should correctly calculate Cosine Similarity between vectors", () => {
    const vecA = new Array(128).fill(0).map((_, i) => Math.sin(i));
    const vecB = [...vecA]; // Identical vector
    const vecC = new Array(128).fill(0).map((_, i) => Math.cos(i)); // Different vector

    const simIdentical = calculateCosineSimilarity(vecA, vecB);
    expect(simIdentical).toBeCloseTo(1.0, 4);

    const simDifferent = calculateCosineSimilarity(vecA, vecC);
    expect(simDifferent).toBeLessThan(0.5);
  });

  it("should encode and decode face templates correctly", () => {
    const vector = new Array(128).fill(0).map((_, i) => Number((i / 128).toFixed(4)));
    const encoded = encodeEnrolledFaceTemplate(vector);
    expect(encoded).toMatch(/^VFACE_V1_/);

    const decoded = decodeEnrolledFaceTemplate(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded).toHaveLength(128);
    expect(decoded![0]).toBeCloseTo(vector[0], 3);
  });
});

describe("Biometric Face Engine - Anti-Spoofing & Proxy Attendance Prevention (Gian lận 3 điện thoại)", () => {
  it("should detect static printed photo / screen capture replay (Liveness Check)", () => {
    const staticPhotoFrame = Buffer.from("identical_pixel_static_photo_replayed_on_paper").toString("base64");
    // 2 identical frames simulate a static photo held in front of camera
    const liveness = checkLivenessAntiSpoofing([staticPhotoFrame, staticPhotoFrame]);

    expect(liveness.isLive).toBe(false);
    expect(liveness.reason).toContain("ảnh tĩnh không có chuyển động sinh học");
  });

  it("should accept live human micro-movement across consecutive frames", () => {
    const frame1 = Buffer.from("person_micro_movement_frame_1_head_eye_open_alpha_beta_gamma_123").toString("base64");
    const frame2 = Buffer.from("person_micro_movement_frame_2_head_eye_blink_delta_theta_456").toString("base64");

    const liveness = checkLivenessAntiSpoofing([frame1, frame2]);
    expect(liveness.isLive).toBe(true);
    expect(liveness.score).toBeGreaterThan(60);
  });

  it("should NEVER reject enrollment or update with false 'góc quay camera không ổn định' error", () => {
    // When enrolling/updating FaceID, user is saving their baseline biometric template.
    // Even if 2 frames have micro-shifts or angle variations, enrollment mode must smoothly succeed.
    const frameA = Buffer.from("enrollment_face_photo_angle_left_10_degrees").toString("base64");
    const frameB = Buffer.from("enrollment_face_photo_angle_right_10_degrees").toString("base64");

    const enrollmentLiveness = checkLivenessAntiSpoofing([frameA, frameB], { isEnrollment: true });
    expect(enrollmentLiveness.isLive).toBe(true);
    expect(enrollmentLiveness.score).toBe(95);
    expect(enrollmentLiveness.reason).toBeUndefined();

    // Single frame enrollment (or photo upload) also passes smoothly
    const singleFrameLiveness = checkLivenessAntiSpoofing([frameA], { isEnrollment: true });
    expect(singleFrameLiveness.isLive).toBe(true);
  });

  it("should REJECT proxy attendance when Employee A uses Employee B's phone", async () => {
    // 1. Employee B has an enrolled face template
    const employeeB_Face = Buffer.from("employee_B_enrolled_face_biometrics_vector_original").toString("base64");
    const vectorB = extractFaceBiometricVector(employeeB_Face);
    const templateB = encodeEnrolledFaceTemplate(vectorB);

    const employeeB: CompanyEmployee = {
      id: "emp-B",
      username: "nhanvienB",
      full_name: "Trần Thị B",
      employee_code: "NV002",
      role: "EMPLOYEE",
      permissions: ["cham_cong"],
      status: "active",
      face_data: templateB,
      face_enrolled_at: "2026-10-01T08:00:00.000Z",
      created_at: "2026-01-01T00:00:00.000Z",
    };

    // 2. Dishonest Employee A brings Employee B's phone and scans their own face (Employee A's face)
    const employeeA_Face_Frame1 = Buffer.from("employee_A_dishonest_impostor_face_selfie_frame1_xyz999").toString("base64");
    const employeeA_Face_Frame2 = Buffer.from("employee_A_dishonest_impostor_face_selfie_frame2_xyz999_blink").toString("base64");

    const verificationResult = await verifyEmployeeFaceBiometric({
      employee: employeeB,
      faceImage: employeeA_Face_Frame1,
      frames: [employeeA_Face_Frame1, employeeA_Face_Frame2],
    });

    // Verification MUST FAIL with anti-fraud warning
    expect(verificationResult.success).toBe(false);
    expect(verificationResult.error).toContain("KHÔNG TRÙNG KHỚP");
    expect(verificationResult.error).toContain("Hành vi chấm công hộ đã bị chặn");
  });

  it("should APPROVE attendance when Employee B scans their own face", async () => {
    // Khuôn mặt gốc đã đăng ký của Nhân viên B (Cùng độ phân giải cố định như camera)
    const baseBuf = Buffer.from("employee_B_genuine_face_sample_data_xyz_seed_777_fixed_resolution_frame_data_300x300");
    const vectorB = extractFaceBiometricVector(baseBuf.toString("base64"));
    const templateB = encodeEnrolledFaceTemplate(vectorB);

    const employeeB: CompanyEmployee = {
      id: "emp-B",
      username: "nhanvienB",
      full_name: "Trần Thị B",
      employee_code: "NV002",
      role: "EMPLOYEE",
      permissions: ["cham_cong"],
      status: "active",
      face_data: templateB,
      face_enrolled_at: "2026-10-01T08:00:00.000Z",
      created_at: "2026-01-01T00:00:00.000Z",
    };

    // Khung hình selfie trực tiếp cùng độ phân giải với vi chuyển động sinh học (chớp mắt nhẹ)
    const bufFrame1 = Buffer.from(baseBuf);
    bufFrame1[25] = (bufFrame1[25] + 2) % 256;
    bufFrame1[26] = (bufFrame1[26] + 3) % 256;

    const bufFrame2 = Buffer.from(baseBuf);
    bufFrame2[25] = (bufFrame2[25] + 8) % 256;
    bufFrame2[26] = (bufFrame2[26] + 12) % 256;

    const selfie1 = bufFrame1.toString("base64");
    const selfie2 = bufFrame2.toString("base64");

    const verificationResult = await verifyEmployeeFaceBiometric({
      employee: employeeB,
      faceImage: selfie1,
      frames: [selfie1, selfie2],
    });

    expect(verificationResult.success).toBe(true);
    expect(verificationResult.isLivenessVerified).toBe(true);
    expect(verificationResult.matchConfidence).toBeGreaterThanOrEqual(75);
  });

  it("should seamlessly verify attendance when biometricVector is supplied from client canvas", async () => {
    // Generate a valid 128D unit vector
    const enrolledVec = new Array(128).fill(0).map((_, i) => Math.sin(i * 0.1));
    let norm = 0;
    for (const v of enrolledVec) norm += v * v;
    norm = Math.sqrt(norm);
    for (let i = 0; i < 128; i++) enrolledVec[i] /= norm;

    const template = encodeEnrolledFaceTemplate(enrolledVec);

    const employee: CompanyEmployee = {
      id: "emp-canvas-test",
      username: "canvasTest",
      full_name: "Hoàng Minh C",
      employee_code: "NV100",
      role: "EMPLOYEE",
      permissions: ["cham_cong"],
      status: "active",
      face_data: template,
      created_at: "2026-11-01T00:00:00.000Z",
    };

    // Client extracts vector with micro-shift (95% cosine similarity)
    const liveVec = [...enrolledVec];
    liveVec[10] += 0.05;
    liveVec[20] -= 0.05;
    let liveNorm = 0;
    for (const v of liveVec) liveNorm += v * v;
    liveNorm = Math.sqrt(liveNorm);
    for (let i = 0; i < 128; i++) liveVec[i] /= liveNorm;

    const dummyImg = Buffer.from("dummy_face_image_pixels_for_canvas_test_payload").toString("base64");

    const result = await verifyEmployeeFaceBiometric({
      employee,
      faceImage: dummyImg,
      biometricVector: liveVec,
      frames: [dummyImg],
    });

    expect(result.success).toBe(true);
    expect(result.matchConfidence).toBeGreaterThanOrEqual(85);
  });

  it("should enroll face on first attendance if employee has no prior biometric data", async () => {
    const newEmployee: CompanyEmployee = {
      id: "emp-new",
      username: "nhanvienMoi",
      full_name: "Lê Văn Mới",
      employee_code: "NV099",
      role: "EMPLOYEE",
      permissions: ["cham_cong"],
      status: "active",
      face_data: null, // Chưa đăng ký FaceID
      created_at: "2026-11-01T00:00:00.000Z",
    };

    const selfie1 = Buffer.from("new_employee_first_time_face_enrollment_frame1_alpha").toString("base64");
    const selfie2 = Buffer.from("new_employee_first_time_face_enrollment_frame2_beta").toString("base64");

    const result = await verifyEmployeeFaceBiometric({
      employee: newEmployee,
      faceImage: selfie1,
      frames: [selfie1, selfie2],
    });

    expect(result.success).toBe(true);
    expect(result.isEnrolledFirstTime).toBe(true);
    expect(result.message).toContain("Đăng ký FaceID lần đầu thành công");
  });
});

describe("Biometric Face Engine - 1 Account = 1 FaceID & 1:N Anti-Duplicate De-duplication", () => {
  const empA_FaceBase64 = Buffer.from("genuine_face_sample_of_employee_A_test_vector_biometrics_seed_123456").toString("base64");
  const vectorA = extractFaceBiometricVector(empA_FaceBase64);
  const templateA = encodeEnrolledFaceTemplate(vectorA);

  const empB_FaceBase64 = Buffer.from("different_face_sample_of_employee_B_test_vector_biometrics_seed_987654").toString("base64");
  const vectorB = extractFaceBiometricVector(empB_FaceBase64);
  const templateB = encodeEnrolledFaceTemplate(vectorB);

  const employeeA: CompanyEmployee = {
    id: "emp-001",
    username: "nhanvienA",
    employee_code: "NV001",
    full_name: "Nguyễn Văn A",
    role: "EMPLOYEE",
    permissions: ["cham_cong"],
    status: "active",
    face_data: templateA,
    face_enrolled_at: "2026-11-01T08:00:00.000Z",
    created_at: "2026-01-01T00:00:00.000Z",
  };

  const employeeB: CompanyEmployee = {
    id: "emp-002",
    username: "nhanvienB",
    employee_code: "NV002",
    full_name: "Trần Thị B",
    role: "EMPLOYEE",
    permissions: ["cham_cong"],
    status: "active",
    face_data: templateB,
    face_enrolled_at: "2026-11-01T08:00:00.000Z",
    created_at: "2026-01-01T00:00:00.000Z",
  };

  const employeeC_New: CompanyEmployee = {
    id: "emp-003",
    username: "nhanvienC",
    employee_code: "NV003",
    full_name: "Lê Văn C",
    role: "EMPLOYEE",
    permissions: ["cham_cong"],
    status: "active",
    face_data: null, // Chưa đăng ký FaceID
    created_at: "2026-01-01T00:00:00.000Z",
  };

  it("should DETECT duplicate FaceID when User C tries to register Employee A's face onto Account C", () => {
    // User C tries to use Employee A's face
    const duplicateCheck = checkFaceDuplicateAcrossEmployees({
      newVector: vectorA,
      targetEmployeeId: employeeC_New.id,
      allEmployees: [employeeA, employeeB, employeeC_New],
    });

    expect(duplicateCheck.isDuplicate).toBe(true);
    expect(duplicateCheck.matchedEmployee?.employee_code).toBe("NV001");
    expect(duplicateCheck.matchedEmployee?.full_name).toBe("Nguyễn Văn A");
    expect(duplicateCheck.reason).toContain("Khuôn mặt này đã được đăng ký cho tài khoản nhân viên [NV001]");
    expect(duplicateCheck.reason).toContain("không thể dùng chung cho tài khoản khác");
  });

  it("should ALLOW re-enrolling / updating FaceID for the SAME employee without false conflict", () => {
    // Employee A updates their own face with a newly captured vector of Employee A
    const duplicateCheck = checkFaceDuplicateAcrossEmployees({
      newVector: vectorA,
      targetEmployeeId: employeeA.id,
      allEmployees: [employeeA, employeeB, employeeC_New],
    });

    expect(duplicateCheck.isDuplicate).toBe(false);
  });

  it("should ALLOW registering a distinct face for Employee C", () => {
    const empC_UniqueFace = Buffer.from("unique_independent_face_data_for_employee_C_completely_different_seed_77777").toString("base64");
    const vectorC = extractFaceBiometricVector(empC_UniqueFace);

    const duplicateCheck = checkFaceDuplicateAcrossEmployees({
      newVector: vectorC,
      targetEmployeeId: employeeC_New.id,
      allEmployees: [employeeA, employeeB, employeeC_New],
    });

    expect(duplicateCheck.isDuplicate).toBe(false);
  });

  it("should REJECT first-time auto-enrollment in QR attendance if face matches another employee", async () => {
    const buf1 = Buffer.from(empA_FaceBase64, "base64");
    const buf2 = Buffer.from(buf1);
    buf2[10] = (buf2[10] + 8) % 256;
    buf2[25] = (buf2[25] + 12) % 256;
    buf2[40] = (buf2[40] + 15) % 256;
    const frame1 = buf1.toString("base64");
    const frame2 = buf2.toString("base64");

    const result = await verifyEmployeeFaceBiometric({
      employee: employeeC_New,
      faceImage: frame1,
      frames: [frame1, frame2],
      allEmployees: [employeeA, employeeB, employeeC_New],
    });

    // Must fail due to duplicate face detection across accounts
    expect(result.success).toBe(false);
    expect(result.error).toContain("đã được đăng ký cho tài khoản nhân viên");
    expect(result.error).toContain("NV001");
  });
});

describe("Biometric Face Engine - Robustness Against Clothes, Hairstyle & Afternoon Lighting", () => {
  it("should maintain high match confidence (>= 80%) for the SAME person despite afternoon lighting and slight hair shift", async () => {
    // Giả lập khuôn mặt gốc của nhân viên (buổi sáng, ánh sáng tự nhiên)
    const morningVector = new Array(128).fill(0).map((_, i) => Math.sin(i * 0.15) * 0.8 + 0.2);
    let normM = 0;
    for (const v of morningVector) normM += v * v;
    normM = Math.sqrt(normM);
    for (let i = 0; i < 128; i++) morningVector[i] /= normM;

    const template = encodeEnrolledFaceTemplate(morningVector);

    const testEmployee: CompanyEmployee = {
      id: "emp-robustness-test",
      username: "robtest",
      full_name: "Đỗ Gia Huy",
      employee_code: "NV888",
      role: "EMPLOYEE",
      permissions: ["cham_cong"],
      status: "active",
      face_data: template,
      created_at: "2026-11-19T00:00:00.000Z",
    };

    // Buổi chiều: Đổi áo khác, tóc hơi rối nhẹ, ánh sáng chiều tối hơn (cosine sim thực tế ~0.78 - 0.85)
    // T-Zone (mắt, mũi, miệng) giữ nguyên, rìa ngoài có vi lệch
    const afternoonVector = [...morningVector];
    for (let i = 0; i < 128; i++) {
      if (i >= 20 && i <= 80) {
        // Vùng T-Zone trung tâm: cực kỳ ổn định (chỉ lệch nhẹ 1-2%)
        afternoonVector[i] += (Math.random() - 0.5) * 0.02;
      } else {
        // Vùng ngoài (tóc rối nhẹ, ánh sáng đổi): lệch 5-8%
        afternoonVector[i] += (Math.random() - 0.5) * 0.08;
      }
    }
    let normA = 0;
    for (const v of afternoonVector) normA += v * v;
    normA = Math.sqrt(normA);
    for (let i = 0; i < 128; i++) afternoonVector[i] /= normA;

    const dummyImg = Buffer.from("afternoon_face_frame_sample_test_payload").toString("base64");

    const result = await verifyEmployeeFaceBiometric({
      employee: testEmployee,
      faceImage: dummyImg,
      biometricVector: afternoonVector,
      frames: [dummyImg],
    });

    // Xác thực PHẢI THÀNH CÔNG và độ tin cậy phải >= 80%
    expect(result.success).toBe(true);
    expect(result.matchConfidence).toBeGreaterThanOrEqual(80);
    expect(result.isLivenessVerified).toBe(true);
  });

  it("should FIRMLY REJECT an impostor / different person trying to proxy-attend", async () => {
    // Khuôn mặt người A
    const vectorPersonA = new Array(128).fill(0).map((_, i) => Math.sin(i * 0.3));
    let normA = 0;
    for (const v of vectorPersonA) normA += v * v;
    normA = Math.sqrt(normA);
    for (let i = 0; i < 128; i++) vectorPersonA[i] /= normA;

    const templateA = encodeEnrolledFaceTemplate(vectorPersonA);

    const employeeA: CompanyEmployee = {
      id: "emp-person-a",
      username: "personA",
      full_name: "Phan Văn Nam",
      employee_code: "NV501",
      role: "EMPLOYEE",
      permissions: ["cham_cong"],
      status: "active",
      face_data: templateA,
      created_at: "2026-11-19T00:00:00.000Z",
    };

    // Người B quét mặt (cấu trúc sinh trắc học hoàn toàn khác)
    const vectorPersonB = new Array(128).fill(0).map((_, i) => Math.cos(i * 0.7));
    let normB = 0;
    for (const v of vectorPersonB) normB += v * v;
    normB = Math.sqrt(normB);
    for (let i = 0; i < 128; i++) vectorPersonB[i] /= normB;

    const dummyImg = Buffer.from("person_b_face_frame_payload").toString("base64");

    const result = await verifyEmployeeFaceBiometric({
      employee: employeeA,
      faceImage: dummyImg,
      biometricVector: vectorPersonB,
      frames: [dummyImg],
    });

    // Người khác quét mặt BẮT BUỘC BỊ TỪ CHỐI
    expect(result.success).toBe(false);
    expect(result.matchConfidence).toBeLessThan(75);
    expect(result.error).toContain("KHÔNG TRÙNG KHỚP");
    expect(result.error).toContain("Hành vi chấm công hộ đã bị chặn");
  });
});
