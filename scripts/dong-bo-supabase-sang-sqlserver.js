const fs = require("fs");
const path = require("path");
const sql = require("mssql");
const { createClient } = require("@supabase/supabase-js");

// Đọc file .env.local
function loadEnv() {
  const envPath = path.resolve(__dirname, "../.env.local");
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf-8").split("\n");
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx !== -1) {
        const key = trimmed.slice(0, eqIdx).trim();
        const val = trimmed.slice(eqIdx + 1).trim();
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
}

loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://rgpurpmmsjsyqgnzbtrz.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const supabase = createClient(supabaseUrl, supabaseAnonKey);

const sqlConfig = {
  user: process.env.DB_USER || process.env.MSSQL_USER || "sa",
  password: process.env.DB_PASSWORD || process.env.MSSQL_PASSWORD || "",
  server: process.env.DB_SERVER || process.env.MSSQL_SERVER || "localhost",
  database: process.env.DB_NAME || process.env.MSSQL_DATABASE || "Viettaxhelper",
  port: parseInt(process.env.DB_PORT || process.env.MSSQL_PORT || "1433", 10),
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

// Định nghĩa cấu trúc bảng tiếng Việt không dấu và DDL tương ứng
const TABLE_DEFINITIONS = [
  {
    supabaseTable: "company_departments",
    sqlTable: "phong_ban",
    createSql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'phong_ban')
      BEGIN
        CREATE TABLE phong_ban (
          id NVARCHAR(100) PRIMARY KEY,
          code NVARCHAR(50) NULL,
          name NVARCHAR(255) NULL,
          description NVARCHAR(MAX) NULL,
          head_employee_id NVARCHAR(100) NULL,
          head_employee_name NVARCHAR(255) NULL,
          member_count INT DEFAULT 0,
          total_salary DECIMAL(18,2) DEFAULT 0,
          created_at DATETIME2 NULL
        );
      END
    `,
  },
  {
    supabaseTable: "company_employees",
    sqlTable: "nhan_vien",
    createSql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'nhan_vien')
      BEGIN
        CREATE TABLE nhan_vien (
          id NVARCHAR(100) PRIMARY KEY,
          username NVARCHAR(100) NULL,
          password NVARCHAR(255) NULL,
          full_name NVARCHAR(255) NULL,
          employee_code NVARCHAR(50) NULL,
          email NVARCHAR(255) NULL,
          phone NVARCHAR(50) NULL,
          role NVARCHAR(50) NULL,
          department NVARCHAR(100) NULL,
          position NVARCHAR(100) NULL,
          base_salary DECIMAL(18,2) NULL,
          permissions NVARCHAR(MAX) NULL,
          status NVARCHAR(50) NULL,
          created_at DATETIME2 NULL,
          updated_at DATETIME2 NULL,
          phone_number NVARCHAR(50) NULL,
          bank_name NVARCHAR(100) NULL,
          bank_account_number NVARCHAR(100) NULL,
          bank_account_name NVARCHAR(255) NULL,
          email_notifications BIT DEFAULT 1,
          sms_notifications BIT DEFAULT 0
        );
      END
    `,
  },
  {
    supabaseTable: "attendance_records",
    sqlTable: "cham_cong",
    createSql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'cham_cong')
      BEGIN
        CREATE TABLE cham_cong (
          id NVARCHAR(100) PRIMARY KEY,
          employee_id NVARCHAR(100) NULL,
          employee_code NVARCHAR(50) NULL,
          employee_name NVARCHAR(255) NULL,
          department NVARCHAR(100) NULL,
          date NVARCHAR(50) NULL,
          check_in_time NVARCHAR(50) NULL,
          check_out_time NVARCHAR(50) NULL,
          status NVARCHAR(50) NULL,
          work_hours DECIMAL(10,2) DEFAULT 0,
          work_day DECIMAL(10,2) DEFAULT 0,
          ot_hours DECIMAL(10,2) DEFAULT 0,
          shift_code NVARCHAR(50) NULL,
          leave_type NVARCHAR(50) NULL,
          is_paid_leave BIT DEFAULT 0,
          late_minutes DECIMAL(10,2) DEFAULT 0,
          early_minutes DECIMAL(10,2) DEFAULT 0,
          note NVARCHAR(MAX) NULL,
          created_at DATETIME2 NULL,
          updated_at DATETIME2 NULL
        );
      END
    `,
  },
  {
    supabaseTable: "raw_punch_logs",
    sqlTable: "nhat_ky_quet_the",
    createSql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'nhat_ky_quet_the')
      BEGIN
        CREATE TABLE nhat_ky_quet_the (
          id NVARCHAR(100) PRIMARY KEY,
          employee_id NVARCHAR(100) NULL,
          employee_code NVARCHAR(50) NULL,
          employee_name NVARCHAR(255) NULL,
          department NVARCHAR(100) NULL,
          date NVARCHAR(50) NULL,
          time NVARCHAR(50) NULL,
          device NVARCHAR(100) NULL,
          machine_status NVARCHAR(100) NULL,
          verify_type NVARCHAR(100) NULL,
          source NVARCHAR(100) NULL,
          note NVARCHAR(MAX) NULL,
          timestamp NVARCHAR(100) NULL,
          created_at DATETIME2 NULL
        );
      END
    `,
  },
  {
    supabaseTable: "leave_records",
    sqlTable: "nghi_phep",
    createSql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'nghi_phep')
      BEGIN
        CREATE TABLE nghi_phep (
          id NVARCHAR(100) PRIMARY KEY,
          employee_id NVARCHAR(100) NULL,
          employee_code NVARCHAR(50) NULL,
          employee_name NVARCHAR(255) NULL,
          department NVARCHAR(100) NULL,
          from_date NVARCHAR(50) NULL,
          to_date NVARCHAR(50) NULL,
          leave_type NVARCHAR(50) NULL,
          leave_type_name NVARCHAR(255) NULL,
          session NVARCHAR(50) NULL,
          days_count DECIMAL(10,2) DEFAULT 1,
          is_paid_leave BIT DEFAULT 1,
          status NVARCHAR(50) NULL,
          reason NVARCHAR(MAX) NULL,
          approved_by NVARCHAR(255) NULL,
          created_at DATETIME2 NULL
        );
      END
    `,
  },
  {
    supabaseTable: "salary_records",
    sqlTable: "bang_luong",
    createSql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'bang_luong')
      BEGIN
        CREATE TABLE bang_luong (
          id NVARCHAR(100) PRIMARY KEY,
          user_id NVARCHAR(100) NULL,
          calculation_direction NVARCHAR(50) NULL,
          gross_salary DECIMAL(18,2) NULL,
          net_salary DECIMAL(18,2) NULL,
          insurance_amount DECIMAL(18,2) NULL,
          tax_amount DECIMAL(18,2) NULL,
          dependents INT DEFAULT 0,
          region NVARCHAR(50) NULL,
          period NVARCHAR(50) NULL,
          note NVARCHAR(MAX) NULL,
          created_at DATETIME2 NULL
        );
      END
    `,
  },
  {
    supabaseTable: "dependents",
    sqlTable: "nguoi_phu_thuoc",
    createSql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'nguoi_phu_thuoc')
      BEGIN
        CREATE TABLE nguoi_phu_thuoc (
          id NVARCHAR(100) PRIMARY KEY,
          user_id NVARCHAR(100) NULL,
          full_name NVARCHAR(255) NULL,
          relationship NVARCHAR(100) NULL,
          tax_code NVARCHAR(100) NULL,
          id_card_number NVARCHAR(100) NULL,
          birth_date NVARCHAR(50) NULL,
          deduction_amount DECIMAL(18,2) NULL,
          created_at DATETIME2 NULL
        );
      END
    `,
  },
  {
    supabaseTable: "feedback_contacts",
    sqlTable: "phan_hoi",
    createSql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'phan_hoi')
      BEGIN
        CREATE TABLE phan_hoi (
          id NVARCHAR(100) PRIMARY KEY,
          user_id NVARCHAR(100) NULL,
          sender_name NVARCHAR(255) NULL,
          sender_email NVARCHAR(255) NULL,
          topic NVARCHAR(255) NULL,
          message NVARCHAR(MAX) NULL,
          is_resolved BIT DEFAULT 0,
          created_at DATETIME2 NULL
        );
      END
    `,
  },
  {
    supabaseTable: "users",
    sqlTable: "nguoi_dung",
    createSql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'nguoi_dung')
      BEGIN
        CREATE TABLE nguoi_dung (
          id NVARCHAR(100) PRIMARY KEY,
          email NVARCHAR(255) NULL,
          username NVARCHAR(100) NULL,
          full_name NVARCHAR(255) NULL,
          role NVARCHAR(50) NULL,
          department NVARCHAR(100) NULL,
          position NVARCHAR(100) NULL,
          phone NVARCHAR(50) NULL,
          avatar_url NVARCHAR(MAX) NULL,
          status NVARCHAR(50) NULL,
          created_at DATETIME2 NULL,
          updated_at DATETIME2 NULL,
          phone_number NVARCHAR(50) NULL,
          bank_name NVARCHAR(100) NULL,
          bank_account_number NVARCHAR(100) NULL,
          bank_account_name NVARCHAR(255) NULL,
          email_notifications BIT DEFAULT 1,
          sms_notifications BIT DEFAULT 0
        );
      END
    `,
  },
  {
    supabaseTable: "projects",
    sqlTable: "du_an",
    createSql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'du_an')
      BEGIN
        CREATE TABLE du_an (
          id BIGINT PRIMARY KEY,
          title NVARCHAR(255) NULL,
          description NVARCHAR(MAX) NULL,
          image_url NVARCHAR(MAX) NULL,
          demo_url NVARCHAR(MAX) NULL,
          github_url NVARCHAR(MAX) NULL,
          tags NVARCHAR(MAX) NULL,
          created_at DATETIME2 NULL
        );
      END
    `,
  },
  {
    supabaseTable: "contacts",
    sqlTable: "lien_he",
    createSql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'lien_he')
      BEGIN
        CREATE TABLE lien_he (
          id BIGINT PRIMARY KEY IDENTITY(1,1),
          name NVARCHAR(255) NULL,
          email NVARCHAR(255) NULL,
          message NVARCHAR(MAX) NULL,
          created_at DATETIME2 NULL
        );
      END
    `,
  },
];

async function syncAll() {
  console.log("=== BẮT ĐẦU ĐỒNG BỘ DỮ LIỆU TỪ SUPABASE SANG SQL SERVER (VIETTAXHELPER) ===");
  console.log("SQL Server:", sqlConfig.server, "Database:", sqlConfig.database);

  let pool;
  try {
    pool = await sql.connect(sqlConfig);
    console.log("-> Kết nối SQL Server thành công.\n");
  } catch (err) {
    console.error("Lỗi kết nối SQL Server:", err.message);
    process.exit(1);
  }

  const summary = [];

  for (const item of TABLE_DEFINITIONS) {
    const { supabaseTable, sqlTable, createSql } = item;
    console.log(`----------------------------------------------------------------`);
    console.log(`[BƯỚC] Đồng bộ: ${supabaseTable} -> ${sqlTable}`);

    // 1. Tạo bảng nếu chưa tồn tại
    try {
      await pool.request().query(createSql);
    } catch (e) {
      console.error(`Lỗi tạo bảng ${sqlTable}:`, e.message);
      summary.push({ supabaseTable, sqlTable, status: "LỖI TẠO BẢNG", count: 0 });
      continue;
    }

    // 2. Lấy toàn bộ dữ liệu từ Supabase
    let sbRows = [];
    try {
      // Supabase mặc định giới hạn 1000 rows, phân trang nếu cần
      let from = 0;
      const step = 1000;
      let hasMore = true;
      while (hasMore) {
        const { data, error } = await supabase
          .from(supabaseTable)
          .select("*")
          .range(from, from + step - 1);

        if (error) {
          throw error;
        }
        if (data && data.length > 0) {
          sbRows.push(...data);
          if (data.length < step) hasMore = false;
          else from += step;
        } else {
          hasMore = false;
        }
      }
    } catch (err) {
      console.error(`Lỗi đọc Supabase bảng ${supabaseTable}:`, err.message);
      summary.push({ supabaseTable, sqlTable, status: "LỖI ĐỌC SUPABASE", count: 0 });
      continue;
    }

    console.log(`-> Đã tải ${sbRows.length} dòng từ Supabase [${supabaseTable}].`);

    if (sbRows.length === 0) {
      summary.push({ supabaseTable, sqlTable, status: "THÀNH CÔNG (0 dòng)", count: 0 });
      continue;
    }

    // 3. Xóa dữ liệu cũ trong SQL Server để đồng bộ mới hoàn toàn
    try {
      await pool.request().query(`DELETE FROM ${sqlTable};`);
    } catch (e) {
      console.warn(`Cảnh báo khi xóa dữ liệu cũ bảng ${sqlTable}:`, e.message);
    }

    // 4. Chèn dữ liệu vào bảng SQL Server
    let insertedCount = 0;
    for (const row of sbRows) {
      const request = pool.request();
      const keys = Object.keys(row);
      const cols = [];
      const valParams = [];

      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        let val = row[key];

        // Format mảng hoặc object sang chuỗi JSON
        if (val !== null && typeof val === "object" && !(val instanceof Date)) {
          val = JSON.stringify(val);
        }

        // Format Boolean thành 1 hoặc 0
        if (typeof val === "boolean") {
          val = val ? 1 : 0;
        }

        request.input(`param_${i}`, val);
        cols.push(`[${key}]`);
        valParams.push(`@param_${i}`);
      }

      const insertQuery = `INSERT INTO [${sqlTable}] (${cols.join(", ")}) VALUES (${valParams.join(", ")});`;

      try {
        await request.query(insertQuery);
        insertedCount++;
      } catch (err) {
        console.error(`Lỗi chèn dòng vào ${sqlTable}:`, err.message);
      }
    }

    console.log(`-> Đã chèn thành công ${insertedCount}/${sbRows.length} dòng vào [${sqlTable}].`);
    summary.push({
      supabaseTable,
      sqlTable,
      status: "THÀNH CÔNG",
      count: insertedCount,
    });
  }

  await pool.close();

  console.log("\n================================================================");
  console.log("            BÁO CÁO TỔNG HỢP ĐỒNG BỘ DỮ LIỆU                   ");
  console.log("================================================================");
  console.table(summary);
  console.log("Đồng bộ hoàn tất 100%!");
}

syncAll().catch((err) => {
  console.error("Lỗi toàn cục:", err);
  process.exit(1);
});
