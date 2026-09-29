// Test script for Email Service, Salary & Advance Payment Notifications API
const BASE_URL = "http://localhost:3000";

async function runTests() {
  console.log("=================================================");
  console.log("TESTING EMAIL SERVICE & SALARY NOTIFICATIONS API");
  console.log("=================================================\n");

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✓ PASS: ${message}`);
      passed++;
    } else {
      console.error(`✗ FAIL: ${message}`);
      failed++;
    }
  }

  // 1. Kiểm tra POST /api/payroll/disburse khi chưa đăng nhập -> 401 Unauthorized
  console.log("--- 1. Kiểm tra phân quyền API khi chưa đăng nhập ---");
  try {
    const res = await fetch(`${BASE_URL}/api/payroll/disburse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeeId: "emp-nv001", month: "2026-09" }),
    });
    assert(res.status === 401, `Chưa đăng nhập trả về 401 Unauthorized (status: ${res.status})`);
  } catch (err) {
    assert(false, `Lỗi test 1: ${err.message}`);
  }

  // 2. Đăng nhập với tài khoản Kế toán (ACCOUNTANT)
  console.log("\n--- 2. Đăng nhập tài khoản Kế toán (nv_tranthib / ACCOUNTANT) ---");
  let accountantCookie = "";
  try {
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "nv_tranthib", password: "Password123" }),
    });
    let loginData = await loginRes.json();
    if (!loginData.success) {
      // Thử mật khẩu 123456
      const retryRes = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "nv_tranthib", password: "123456" }),
      });
      loginData = await retryRes.json();
      accountantCookie = retryRes.headers.get("set-cookie")?.split(";")[0] || "";
    } else {
      accountantCookie = loginRes.headers.get("set-cookie")?.split(";")[0] || "";
    }

    assert(Boolean(accountantCookie), "Đăng nhập Kế toán thành công và nhận session cookie");
  } catch (err) {
    assert(false, `Lỗi đăng nhập Kế toán: ${err.message}`);
  }

  // Fallback đăng nhập admin nếu tài khoản kế toán chưa kích hoạt mật khẩu
  if (!accountantCookie) {
    console.log("Sử dụng tài khoản Quản trị viên (admin / Admin123) có quyền bypass...");
    const adminLogin = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "Admin123" }),
    });
    accountantCookie = adminLogin.headers.get("set-cookie")?.split(";")[0] || "";
  }

  // 3. Test duyệt tạm ứng EWA: POST /api/payroll/advances
  console.log("\n--- 3. Test Kế toán duyệt chi tạm ứng lương (EWA) & Gửi Email ---");
  try {
    // Lấy danh sách tạm ứng
    const listRes = await fetch(`${BASE_URL}/api/payroll/advances`);
    const listData = await listRes.json();
    assert(listData.success === true, "Lấy danh sách phiếu tạm ứng thành công");

    const targetAdv = listData.advances?.find((a) => a.id === "ewa-001") || listData.advances?.[0];
    assert(Boolean(targetAdv), `Tìm thấy phiếu tạm ứng để duyệt: ${targetAdv?.id}`);

    if (targetAdv) {
      const approveRes = await fetch(`${BASE_URL}/api/payroll/advances`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: accountantCookie,
        },
        body: JSON.stringify({
          id: targetAdv.id,
          status: "approved",
          reviewer: "Trần Thị B (Kế toán trưởng)",
        }),
      });

      const approveData = await approveRes.json();
      assert(approveRes.ok, `Duyệt chi tạm ứng thành công (HTTP ${approveRes.status})`);
      assert(approveData.success === true, "Response success === true");
      assert(approveData.data?.status === "approved", "Trạng thái phiếu đã chuyển sang approved");
      assert(Boolean(approveData.data?.transaction_code), `Đã sinh mã giao dịch đối soát: ${approveData.data?.transaction_code}`);
      assert(approveData.emailResult !== undefined, "EmailResult được trả về từ Email Service");
      assert(approveData.emailResult?.success === true, "Email Service xử lý thành công");
      assert(approveData.message.includes("thành công"), `Thông báo người dùng: "${approveData.message}"`);
    }
  } catch (err) {
    assert(false, `Lỗi test duyệt chi tạm ứng: ${err.message}`);
  }

  // 4. Test xác nhận giải ngân tạm ứng: POST /api/payroll/advances
  console.log("\n--- 4. Test Kế toán xác nhận giải ngân tạm ứng & Gửi Email ---");
  try {
    const disburseRes = await fetch(`${BASE_URL}/api/payroll/advances`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: accountantCookie,
      },
      body: JSON.stringify({
        id: "ewa-001",
        status: "disbursed",
        reviewer: "Trần Thị B (Kế toán trưởng)",
      }),
    });

    const disburseData = await disburseRes.json();
    assert(disburseRes.ok, `Xác nhận giải ngân thành công (HTTP ${disburseRes.status})`);
    assert(disburseData.success === true, "Response success === true");
    assert(disburseData.data?.status === "disbursed", "Trạng thái phiếu đã chuyển sang disbursed");
    assert(Boolean(disburseData.data?.transaction_code), `Mã giao dịch đối soát: ${disburseData.data?.transaction_code}`);
  } catch (err) {
    assert(false, `Lỗi test giải ngân tạm ứng: ${err.message}`);
  }

  // 5. Test chi trả lương cá nhân: POST /api/payroll/disburse
  console.log("\n--- 5. Test Kế toán duyệt chi trả lương cá nhân & Gửi Email ---");
  try {
    const payRes = await fetch(`${BASE_URL}/api/payroll/disburse`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: accountantCookie,
      },
      body: JSON.stringify({
        employeeId: "emp-nv001",
        month: "2026-09",
        netSalary: 18450000,
        reviewer: "Trần Thị B (Kế toán trưởng)",
        note: "Chi trả lương Tháng 09/2026 theo bảng chốt",
      }),
    });

    const payData = await payRes.json();
    assert(payRes.ok, `Chuyển lương cá nhân thành công (HTTP ${payRes.status})`);
    assert(payData.success === true, "Response success === true");
    assert(Boolean(payData.data?.transactionCode), `Mã giao dịch chi trả lương: ${payData.data?.transactionCode}`);
    assert(payData.data?.emailResult?.success === true, "Email chi trả lương đã được gửi thành công");
    assert(payData.data?.amount === 18450000, `Số tiền chi trả chính xác: ${payData.data?.amount} ₫`);
    console.log(`[Thông điệp hệ thống] ${payData.message}`);
  } catch (err) {
    assert(false, `Lỗi test chi trả lương cá nhân: ${err.message}`);
  }

  // 6. Test chi trả lương hàng loạt: POST /api/payroll/disburse
  console.log("\n--- 6. Test Kế toán duyệt chi trả lương hàng loạt bảng lương ---");
  try {
    const batchRes = await fetch(`${BASE_URL}/api/payroll/disburse`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: accountantCookie,
      },
      body: JSON.stringify({
        employees: [
          { id: "emp-nv001", netSalary: 18450000 },
          { id: "emp-nv002", netSalary: 16200000 },
          { id: "emp-nv003", netSalary: 14100000 },
        ],
        month: "2026-09",
        reviewer: "Trần Thị B (Kế toán trưởng)",
      }),
    });

    const batchData = await batchRes.json();
    assert(batchRes.ok, `Duyệt chi hàng loạt thành công (HTTP ${batchRes.status})`);
    assert(batchData.success === true, "Batch response success === true");
    assert(batchData.summary?.total === 3, `Đã xử lý đúng 3 nhân viên (total: ${batchData.summary?.total})`);
    assert(batchData.summary?.emailsSent > 0, `Đã gửi ${batchData.summary?.emailsSent} email thành công`);
    console.log(`[Thông điệp hệ thống] ${batchData.message}`);
  } catch (err) {
    assert(false, `Lỗi test chi trả hàng loạt: ${err.message}`);
  }

  console.log("\n=================================================");
  console.log(`TỔNG KẾT: ${passed} PASS, ${failed} FAIL`);
  console.log("=================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Lỗi kịch bản kiểm thử:", err);
  process.exit(1);
});
