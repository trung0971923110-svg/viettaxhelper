import fs from "fs";
import path from "path";

const SUPABASE_URL = "https://rgpurpmmsjsyqgnzbtrz.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJncHVycG1tc2pzeXFnbnpidHJ6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk5OTg5ODcsImV4cCI6MjEwNTU3NDk4N30.TjpCt1tPuIMwW2KoVUoXiNs_SA26xKpelAr2MbWMvuk";

const headers = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  "Content-Type": "application/json",
  Prefer: "resolution=merge-duplicates",
};

async function postgrestUpsert(table, data) {
  if (!data || data.length === 0) return { count: 0 };
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: "POST",
    headers,
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to upsert to ${table}: ${res.status} ${errorText}`);
  }
  return { count: data.length };
}

async function main() {
  console.log("=== BẮT ĐẦU ĐỒNG BỘ DỮ LIỆU 2 CHIỀU VỚI SUPABASE ===");

  const dataFilePath = path.join(process.cwd(), "data", "company-data.json");
  const raw = fs.readFileSync(dataFilePath, "utf-8");
  const localData = JSON.parse(raw);

  // 1. Đồng bộ 2 chiều: Lấy nv004 từ Supabase bổ sung vào local data nếu chưa có
  const empRes = await fetch(`${SUPABASE_URL}/rest/v1/company_employees?select=*`, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
  });
  if (empRes.ok) {
    const sbEmployees = await empRes.json();
    for (const sbEmp of sbEmployees) {
      const exists = localData.employees.some(
        (e) => e.id === sbEmp.id || e.username === sbEmp.username
      );
      if (!exists) {
        console.log(`+ Thêm nhân viên từ Supabase vào local: ${sbEmp.username} (${sbEmp.full_name})`);
        localData.employees.push(sbEmp);
      }
    }
  }

  // Lưu lại company-data.json đã đồng bộ
  fs.writeFileSync(dataFilePath, JSON.stringify(localData, null, 2), "utf-8");
  console.log("-> Đã cập nhật file local company-data.json thành công.");

  // 2. Đồng bộ company_departments lên Supabase
  if (localData.departments && localData.departments.length > 0) {
    console.log(`Đang đồng bộ ${localData.departments.length} phòng ban...`);
    const deptPayload = localData.departments.map((d) => ({
      id: d.id,
      code: d.code || "DEPT",
      name: d.name,
      description: d.description || "",
      head_employee_id: d.head_employee_id || null,
      head_employee_name: d.head_employee_name || null,
      member_count: d.member_count || 0,
      total_salary: d.total_salary || 0,
    }));
    await postgrestUpsert("company_departments", deptPayload);
    console.log(`✓ Đồng bộ company_departments: ${deptPayload.length} bản ghi`);
  }

  // 3. Đồng bộ company_employees lên Supabase
  if (localData.employees && localData.employees.length > 0) {
    console.log(`Đang đồng bộ ${localData.employees.length} nhân viên...`);
    const empPayload = localData.employees.map((e) => ({
      id: e.id,
      username: e.username,
      password: e.password || "123456",
      full_name: e.full_name,
      employee_code: e.employee_code || "NV001",
      email: e.email || `${e.username}@company.local`,
      phone: e.phone || e.phone_number || null,
      role: e.role || "EMPLOYEE",
      department: e.department || "Phòng Kỹ Thuật",
      position: e.position || "Nhân viên",
      base_salary: e.base_salary || 15000000,
      permissions: e.permissions || ["cham_cong", "xem_luong"],
      status: e.status || "active",
      created_at: e.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
      phone_number: e.phone_number || e.phone || null,
      email_notifications: e.email_notifications ?? true,
      sms_notifications: e.sms_notifications ?? false,
    }));
    await postgrestUpsert("company_employees", empPayload);
    console.log(`✓ Đồng bộ company_employees: ${empPayload.length} bản ghi`);
  }

  // 4. Đồng bộ raw_punch_logs lên Supabase
  if (localData.raw_punch_logs && localData.raw_punch_logs.length > 0) {
    console.log(`Đang đồng bộ ${localData.raw_punch_logs.length} bản ghi quẹt thẻ (raw_punch_logs)...`);
    const rawPayload = localData.raw_punch_logs.map((l) => ({
      id: l.id,
      employee_id: l.employee_id,
      employee_code: l.employee_code || null,
      employee_name: l.employee_name || null,
      department: l.department || null,
      date: l.date,
      time: l.time,
      device: l.device || "Kiosk QR Lễ Tân",
      machine_status: l.machine_status || "Vào",
      verify_type: l.verify_type || "Mã QR Động",
      source: l.source || "machine",
      note: l.note || null,
      timestamp: l.timestamp || `${l.date}T${l.time}.000Z`,
      created_at: l.created_at || new Date().toISOString(),
    }));
    await postgrestUpsert("raw_punch_logs", rawPayload);
    console.log(`✓ Đồng bộ raw_punch_logs: ${rawPayload.length} bản ghi`);
  }

  // 5. Đồng bộ leave_records lên Supabase
  if (localData.leave_records && localData.leave_records.length > 0) {
    console.log(`Đang đồng bộ ${localData.leave_records.length} đơn vắng/nghỉ phép (leave_records)...`);
    const leavePayload = localData.leave_records.map((r) => ({
      id: r.id,
      employee_id: r.employee_id,
      employee_code: r.employee_code || null,
      employee_name: r.employee_name || null,
      department: r.department || null,
      from_date: r.from_date,
      to_date: r.to_date,
      leave_type: r.leave_type || "P",
      leave_type_name: r.leave_type_name || "Nghỉ phép năm",
      session: r.session || "Cả ngày",
      days_count: Number(r.days_count) || 1,
      is_paid_leave: r.is_paid_leave !== false,
      status: r.status || "approved",
      reason: r.reason || "",
      approved_by: r.approved_by || "Ban Giám Đốc",
      created_at: r.created_at || new Date().toISOString(),
    }));
    await postgrestUpsert("leave_records", leavePayload);
    console.log(`✓ Đồng bộ leave_records: ${leavePayload.length} bản ghi`);
  }

  // 6. Đồng bộ attendance lên Supabase (attendance_records)
  if (localData.attendance && localData.attendance.length > 0) {
    console.log(`Đang đồng bộ ${localData.attendance.length} bản ghi chấm công tổng hợp (attendance_records)...`);
    const attPayload = localData.attendance.map((a) => ({
      id: a.id,
      employee_id: a.employee_id,
      employee_code: a.employee_code || null,
      employee_name: a.employee_name || null,
      department: a.department || null,
      date: a.date,
      check_in_time: a.check_in_time || null,
      check_out_time: a.check_out_time || null,
      status: a.status || "on_time",
      work_hours: Number(a.work_hours) || 0,
      work_day: Number(a.work_day) || 0,
      ot_hours: Number(a.ot_hours) || 0,
      shift_code: a.shift_code || "HC",
      leave_type: a.leave_type || null,
      is_paid_leave: !!a.is_paid_leave,
      late_minutes: Number(a.late_minutes) || 0,
      early_minutes: Number(a.early_minutes) || 0,
      note: a.note || null,
      created_at: a.created_at || new Date().toISOString(),
      updated_at: a.updated_at || new Date().toISOString(),
    }));

    // Chia thành các mảng nhỏ 50 bản ghi để gửi an toàn
    const chunkSize = 50;
    for (let i = 0; i < attPayload.length; i += chunkSize) {
      const chunk = attPayload.slice(i, i + chunkSize);
      await postgrestUpsert("attendance_records", chunk);
    }
    console.log(`✓ Đồng bộ attendance_records: ${attPayload.length} bản ghi`);
  }

  console.log("\n=== TỔNG KẾT ĐỒNG BỘ SUPABASE THÀNH CÔNG ===");
}

main().catch((err) => {
  console.error("LỖI ĐỒNG BỘ SUPABASE:", err);
  process.exit(1);
});
