// scripts/test-admin-rbac.mjs
const BASE_URL = "http://localhost:3000";

// Helper để tạo cookie session
function createSessionCookie(user) {
  const base64 = Buffer.from(JSON.stringify(user)).toString("base64");
  return `company_session=${base64}`;
}

const employeeUser = {
  id: "emp-test-01",
  username: "nhanvien01",
  role: "EMPLOYEE",
  full_name: "Lê Văn Nhân Viên",
};

const superAdminUser = {
  id: "86046d6b-8d36-4a28-a223-6175b9113bf9",
  username: "admin",
  role: "SUPER_ADMIN",
  full_name: "Quản trị viên Hệ thống",
};

async function runTests() {
  console.log("=== BẮT ĐẦU KIỂM TRA RBAC BACKEND & CÁC API ADMIN ===\n");
  let passed = 0;
  let failed = 0;

  function assert(condition, name, details = "") {
    if (condition) {
      console.log(`✅ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${name} - ${details}`);
      failed++;
    }
  }

  // TEST 1: GET /api/admin/users KHÔNG CÓ AUTH -> Kỳ vọng 401
  try {
    const res = await fetch(`${BASE_URL}/api/admin/users`);
    const data = await res.json();
    assert(res.status === 401 && data.error === "Unauthorized", "Chưa đăng nhập trả về 401 Unauthorized", `Status: ${res.status}`);
  } catch (e) {
    assert(false, "Test 1 lỗi kết nối", e.message);
  }

  // TEST 2: GET /api/admin/users VỚI ROLE EMPLOYEE -> Kỳ vọng 403 Forbidden
  try {
    const res = await fetch(`${BASE_URL}/api/admin/users`, {
      headers: { Cookie: createSessionCookie(employeeUser) },
    });
    const data = await res.json();
    assert(res.status === 403 && data.error === "Forbidden", "Role EMPLOYEE truy cập admin trả về 403 Forbidden", `Status: ${res.status}`);
  } catch (e) {
    assert(false, "Test 2 lỗi kết nối", e.message);
  }

  // TEST 3: GET /api/admin/users VỚI ROLE SUPER_ADMIN -> Kỳ vọng 200 OK & Danh sách users
  let testTargetUserId = "";
  try {
    const res = await fetch(`${BASE_URL}/api/admin/users`, {
      headers: { Cookie: createSessionCookie(superAdminUser) },
    });
    const data = await res.json();
    assert(
      res.status === 200 && data.success && Array.isArray(data.users) && data.users.length > 0,
      "SUPER_ADMIN lấy danh sách users thành công (200 OK)",
      `Count: ${data.users?.length}`
    );
    if (data.users && data.users.length > 0) {
      const u = data.users[0];
      const hasRequiredFields = "id" in u && ("name" in u || "full_name" in u) && "email" in u && "role" in u && "department" in u;
      assert(hasRequiredFields, "Danh sách tài khoản trả về đủ các trường (id, tên, email, role, phòng ban)");
      // Tìm 1 user để test PATCH role
      const subUser = data.users.find((x) => x.username !== "admin" && x.role !== "SUPER_ADMIN") || data.users[data.users.length - 1];
      testTargetUserId = subUser?.id;
    }
  } catch (e) {
    assert(false, "Test 3 lỗi kết nối", e.message);
  }

  // TEST 4: POST /api/admin/users VỚI ROLE EMPLOYEE -> Kỳ vọng 403 Forbidden
  try {
    const res = await fetch(`${BASE_URL}/api/admin/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: createSessionCookie(employeeUser),
      },
      body: JSON.stringify({
        username: "hacker",
        full_name: "Hacker Employee",
        role: "SUPER_ADMIN",
      }),
    });
    assert(res.status === 403, "EMPLOYEE cố gắng tạo tài khoản bị chặn 403 Forbidden");
  } catch (e) {
    assert(false, "Test 4 lỗi kết nối", e.message);
  }

  // TEST 5: POST /api/admin/users VỚI ROLE SUPER_ADMIN -> Tạo tài khoản mới & gán role ban đầu
  const uniqueUsername = `nv_test_${Date.now().toString().slice(-4)}`;
  let newlyCreatedId = "";
  try {
    const res = await fetch(`${BASE_URL}/api/admin/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: createSessionCookie(superAdminUser),
      },
      body: JSON.stringify({
        username: uniqueUsername,
        password: "Password123",
        full_name: "Nguyễn Văn Thử Nghiệm",
        email: `${uniqueUsername}@company.local`,
        role: "ACCOUNTANT",
        department: "Phòng Kế Toán - Tài Chính",
        position: "Chuyên viên Kế toán",
      }),
    });
    const data = await res.json();
    assert(
      res.status === 201 && data.success && data.user?.role === "ACCOUNTANT",
      `SUPER_ADMIN tạo tài khoản mới (${uniqueUsername}) với role ban đầu ACCOUNTANT thành công`,
      data.message
    );
    newlyCreatedId = data.user?.id;
  } catch (e) {
    assert(false, "Test 5 lỗi kết nối", e.message);
  }

  // TEST 6: PATCH /api/admin/users/:id/role VỚI ROLE EMPLOYEE -> Kỳ vọng 403 Forbidden
  try {
    const targetId = newlyCreatedId || testTargetUserId || "86046d6b-8d36-4a28-a223-6175b9113bf9";
    const res = await fetch(`${BASE_URL}/api/admin/users/${targetId}/role`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: createSessionCookie(employeeUser),
      },
      body: JSON.stringify({ role: "SUPER_ADMIN" }),
    });
    assert(res.status === 403, "EMPLOYEE tự nâng quyền bị chặn 403 Forbidden");
  } catch (e) {
    assert(false, "Test 6 lỗi kết nối", e.message);
  }

  // TEST 7: PATCH /api/admin/users/:id/role ĐỔI ROLE CỦA TÀI KHOẢN CON
  try {
    const targetId = newlyCreatedId || testTargetUserId;
    const res = await fetch(`${BASE_URL}/api/admin/users/${targetId}/role`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: createSessionCookie(superAdminUser),
      },
      body: JSON.stringify({ role: "DEPARTMENT_HEAD" }),
    });
    const data = await res.json();
    assert(
      res.status === 200 && data.success && data.user?.role === "DEPARTMENT_HEAD",
      `SUPER_ADMIN đổi vai trò tài khoản ${targetId} sang DEPARTMENT_HEAD thành công (200 OK)`
    );
  } catch (e) {
    assert(false, "Test 7 lỗi kết nối", e.message);
  }

  // TEST 8: PATCH /api/admin/users/:id/role BẢO VỆ ROOT ADMIN
  try {
    const res = await fetch(`${BASE_URL}/api/admin/users/admin/role`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: createSessionCookie(superAdminUser),
      },
      body: JSON.stringify({ role: "EMPLOYEE" }),
    });
    assert(res.status === 400, "Bảo vệ tài khoản root admin không cho hạ quyền thành công (400 Bad Request)");
  } catch (e) {
    assert(false, "Test 8 lỗi kết nối", e.message);
  }

  // TEST 9: ROUTE CHỈ CHO ACCOUNTANT (POST /api/payroll/advances) - EMPLOYEE TRUY CẬP -> BỊ CHẶN 403
  try {
    const res = await fetch(`${BASE_URL}/api/payroll/advances`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: createSessionCookie(employeeUser),
      },
      body: JSON.stringify({ id: "adv-test", status: "approved" }),
    });
    assert(res.status === 403, "Route yêu cầu ACCOUNTANT: EMPLOYEE bị chặn 403 Forbidden");
  } catch (e) {
    assert(false, "Test 9 lỗi kết nối", e.message);
  }

  // TEST 10: ROUTE CHỈ CHO ACCOUNTANT (POST /api/payroll/advances) - SUPER_ADMIN TRUY CẬP -> BYPASS THÀNH CÔNG!
  try {
    const res = await fetch(`${BASE_URL}/api/payroll/advances`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: createSessionCookie(superAdminUser),
      },
      body: JSON.stringify({ id: "adv-test", status: "approved" }),
    });
    // Trả về 200 OK (hoặc kết quả từ handler, không phải 403!)
    assert(res.status !== 403 && res.status !== 401, "SUPER_ADMIN bypass thành công vào route yêu cầu ACCOUNTANT (không bị 403)");
  } catch (e) {
    assert(false, "Test 10 lỗi kết nối", e.message);
  }

  console.log(`\n=== TỔNG KẾT: ${passed} PASS, ${failed} FAIL ===\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
