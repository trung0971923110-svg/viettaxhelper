// Test script for User Profile & Notification settings API
const BASE_URL = "http://localhost:3000";

async function runTests() {
  console.log("=== BẮT ĐẦU KIỂM THỬ API USER PROFILE & NOTIFICATIONS ===");
  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passed++;
    } else {
      console.error(`[FAIL] ${message}`);
      failed++;
    }
  }

  // 1. Test GET /api/user/profile khi chưa đăng nhập -> 401
  try {
    const res = await fetch(`${BASE_URL}/api/user/profile`);
    assert(res.status === 401, "GET /api/user/profile khi chưa đăng nhập trả về 401 Unauthorized");
  } catch (err) {
    assert(false, `Lỗi kết nối test 1: ${err.message}`);
  }

  // 2. Test PUT /api/user/profile khi chưa đăng nhập -> 401
  try {
    const res = await fetch(`${BASE_URL}/api/user/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phoneNumber: "0901234567" }),
    });
    assert(res.status === 401, "PUT /api/user/profile khi chưa đăng nhập trả về 401 Unauthorized");
  } catch (err) {
    assert(false, `Lỗi kết nối test 2: ${err.message}`);
  }

  // 3. Đăng nhập với tài khoản admin
  let sessionCookie = "";
  try {
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "Admin123" }),
    });
    const setCookie = loginRes.headers.get("set-cookie");
    if (setCookie) {
      sessionCookie = setCookie.split(";")[0];
    }
    assert(loginRes.ok && sessionCookie.length > 0, "Đăng nhập tài khoản admin thành công và lấy session cookie");
  } catch (err) {
    assert(false, `Lỗi đăng nhập test 3: ${err.message}`);
  }

  // 4. Test GET /api/user/profile sau khi đăng nhập -> 200 OK
  let originalProfile = null;
  try {
    const res = await fetch(`${BASE_URL}/api/user/profile`, {
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert(res.status === 200 && data.success && data.profile, "GET /api/user/profile trả về 200 và dữ liệu hồ sơ cá nhân");
    assert(data.profile.username === "admin", "Thông tin profile đúng là của tài khoản đang đăng nhập (admin)");
    assert("emailNotifications" in data.profile, "Profile có trường emailNotifications");
    assert("smsNotifications" in data.profile, "Profile có trường smsNotifications");
    assert("bankName" in data.profile, "Profile có trường bankName");
    assert("bankAccountNumber" in data.profile, "Profile có trường bankAccountNumber");
    assert("bankAccountName" in data.profile, "Profile có trường bankAccountName");
    originalProfile = data.profile;
  } catch (err) {
    assert(false, `Lỗi test 4: ${err.message}`);
  }

  // 5. Test PUT /api/user/profile cập nhật thông tin và chuẩn hóa tên in hoa không dấu
  try {
    const updatePayload = {
      phoneNumber: "0988776655",
      bankName: "Vietcombank",
      bankAccountNumber: "0011002233445",
      bankAccountName: "nguyễn văn admin thử nghiệm",
      emailNotifications: true,
      smsNotifications: true,
    };

    const res = await fetch(`${BASE_URL}/api/user/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify(updatePayload),
    });
    const data = await res.json();

    assert(res.status === 200 && data.success, "PUT /api/user/profile trả về 200 OK");
    assert(data.profile.phoneNumber === "0988776655", "Cập nhật phoneNumber thành công");
    assert(data.profile.bankName === "Vietcombank", "Cập nhật bankName thành công");
    assert(data.profile.bankAccountNumber === "0011002233445", "Cập nhật bankAccountNumber thành công");
    assert(
      data.profile.bankAccountName === "NGUYEN VAN ADMIN THU NGHIEM",
      `Tên chủ tài khoản tự động chuẩn hóa in hoa không dấu: "${data.profile.bankAccountName}"`
    );
    assert(data.profile.smsNotifications === true, "Bật smsNotifications thành công");
  } catch (err) {
    assert(false, `Lỗi test 5: ${err.message}`);
  }

  // 6. Test GET lại để xác thực dữ liệu đã lưu kiên cố
  try {
    const res = await fetch(`${BASE_URL}/api/user/profile`, {
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert(data.profile.phoneNumber === "0988776655", "GET xác thực phoneNumber đã được lưu bền vững");
    assert(data.profile.bankName === "Vietcombank", "GET xác thực bankName đã được lưu bền vững");
    assert(data.profile.bankAccountName === "NGUYEN VAN ADMIN THU NGHIEM", "GET xác thực bankAccountName đã được lưu bền vững");
    assert(data.profile.smsNotifications === true, "GET xác thực smsNotifications đã được lưu bền vững");
  } catch (err) {
    assert(false, `Lỗi test 6: ${err.message}`);
  }

  // 7. Test BẢO MẬT: Không được phép sửa tài khoản của người khác
  try {
    const maliciousPayload = {
      id: "malicious-user-id-999",
      phoneNumber: "0999999999",
    };

    const res = await fetch(`${BASE_URL}/api/user/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify(maliciousPayload),
    });
    const data = await res.json();

    assert(
      res.status === 403,
      `Bảo mật: Cố ý sửa User ID khác bị từ chối với mã 403 Forbidden (${data.message})`
    );
  } catch (err) {
    assert(false, `Lỗi test 7: ${err.message}`);
  }

  // 8. Test xóa/làm trống thông tin ngân hàng (nhập null hoặc rỗng)
  try {
    const clearPayload = {
      bankName: null,
      bankAccountNumber: "",
      bankAccountName: "",
      smsNotifications: false,
    };

    const res = await fetch(`${BASE_URL}/api/user/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify(clearPayload),
    });
    const data = await res.json();

    assert(res.status === 200, "Xóa/làm trống thông tin ngân hàng thành công");
    assert(data.profile.bankName === null, "bankName đã được làm trống (null)");
    assert(data.profile.bankAccountNumber === null, "bankAccountNumber đã được làm trống (null)");
    assert(data.profile.bankAccountName === null, "bankAccountName đã được làm trống (null)");
    assert(data.profile.smsNotifications === false, "Tắt smsNotifications thành công");
  } catch (err) {
    assert(false, `Lỗi test 8: ${err.message}`);
  }

  console.log(`\n=== KẾT QUẢ: ${passed} PASSED, ${failed} FAILED ===`);
  if (failed > 0) process.exit(1);
}

runTests();
