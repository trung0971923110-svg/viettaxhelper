const fs = require('fs');
const path = require('path');

const companyData = require('../data/company-data.json');
const companyInfo = require('../data/company-info.json');

function esc(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? val.toString() : '0';
  if (typeof val === 'boolean') return val ? '1' : '0';
  if (typeof val === 'object') return "N'" + JSON.stringify(val).replace(/'/g, "''") + "'";
  return "N'" + String(val).replace(/'/g, "''") + "'";
}

let sql = '';
sql += '-- ==============================================================================\n';
sql += '-- CƠ SỞ DỮ LIỆU VIETTAXHELPER & ERP ENTERPRISE (MICROSOFT SQL SERVER 2019 / 2022)\n';
sql += '-- Xuất tự động toàn bộ Cấu trúc (Schema) và Dữ liệu hạt giống (Seed Data)\n';
sql += '-- Sẵn sàng thực thi 100% trên CloudBeaver / SSMS / sqlcmd\n';
sql += '-- ==============================================================================\n\n';

sql += 'SET NOCOUNT ON;\n';
sql += 'SET XACT_ABORT ON;\n\n';

// 1. PHÒNG BAN
sql += '-- ==============================================================================\n';
sql += '-- 1. BẢNG PHÒNG BAN (phong_ban)\n';
sql += '-- ==============================================================================\n';
sql += 'IF OBJECT_ID(N\'dbo.phong_ban\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.phong_ban (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    code NVARCHAR(50) NOT NULL,\n';
sql += '    name NVARCHAR(255) NOT NULL,\n';
sql += '    description NVARCHAR(MAX) NULL,\n';
sql += '    head_employee_id NVARCHAR(100) NULL,\n';
sql += '    head_employee_name NVARCHAR(255) NULL,\n';
sql += '    member_count INT DEFAULT 0,\n';
sql += '    total_salary DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE(),\n';
sql += '    updated_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\nEND;\nGO\n\n';

// 2. NHÂN VIÊN
sql += '-- ==============================================================================\n';
sql += '-- 2. BẢNG NHÂN VIÊN & TÀI KHOẢN (nhan_vien)\n';
sql += '-- ==============================================================================\n';
sql += 'IF OBJECT_ID(N\'dbo.nhan_vien\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.nhan_vien (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    username NVARCHAR(100) NULL,\n';
sql += '    password NVARCHAR(255) NULL,\n';
sql += '    full_name NVARCHAR(255) NOT NULL,\n';
sql += '    employee_code NVARCHAR(50) NOT NULL,\n';
sql += '    email NVARCHAR(255) NULL,\n';
sql += '    phone NVARCHAR(50) NULL,\n';
sql += '    phone_number NVARCHAR(50) NULL,\n';
sql += '    role NVARCHAR(50) NOT NULL DEFAULT \'employee\',\n';
sql += '    department NVARCHAR(100) NULL,\n';
sql += '    position NVARCHAR(100) NULL,\n';
sql += '    base_salary DECIMAL(18, 2) DEFAULT 10000000,\n';
sql += '    permissions NVARCHAR(MAX) NULL,\n';
sql += '    status NVARCHAR(50) DEFAULT \'active\',\n';
sql += '    bank_name NVARCHAR(255) NULL,\n';
sql += '    bank_account_number NVARCHAR(100) NULL,\n';
sql += '    bank_account_name NVARCHAR(255) NULL,\n';
sql += '    email_notifications BIT DEFAULT 1,\n';
sql += '    sms_notifications BIT DEFAULT 0,\n';
sql += '    birth_date NVARCHAR(50) NULL,\n';
sql += '    gender NVARCHAR(20) NULL,\n';
sql += '    id_card NVARCHAR(50) NULL,\n';
sql += '    id_card_date NVARCHAR(50) NULL,\n';
sql += '    id_card_place NVARCHAR(255) NULL,\n';
sql += '    address NVARCHAR(MAX) NULL,\n';
sql += '    hometown NVARCHAR(255) NULL,\n';
sql += '    join_date NVARCHAR(50) NULL,\n';
sql += '    leave_date NVARCHAR(50) NULL,\n';
sql += '    attendance_code NVARCHAR(50) NULL,\n';
sql += '    tax_code NVARCHAR(50) NULL,\n';
sql += '    dependents_count INT DEFAULT 0,\n';
sql += '    contract_type NVARCHAR(50) DEFAULT \'CHINH_THUC\',\n';
sql += '    is_overtime_eligible BIT DEFAULT 1,\n';
sql += '    avatar_url NVARCHAR(MAX) NULL,\n';
sql += '    face_data NVARCHAR(MAX) NULL,\n';
sql += '    face_enrolled_at DATETIME2 NULL,\n';
sql += '    face_verified_at DATETIME2 NULL,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE(),\n';
sql += '    updated_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\n';
sql += '  CREATE INDEX IX_nhan_vien_code ON dbo.nhan_vien (employee_code);\n';
sql += '  CREATE INDEX IX_nhan_vien_role ON dbo.nhan_vien (role);\n';
sql += '  CREATE INDEX IX_nhan_vien_dept ON dbo.nhan_vien (department);\n';
sql += 'END;\nGO\n\n';

// 3. NGƯỜI PHỤ THUỘC
sql += '-- ==============================================================================\n';
sql += '-- 3. BẢNG NGƯỜI PHỤ THUỘC (nguoi_phu_thuoc)\n';
sql += '-- ==============================================================================\n';
sql += 'IF OBJECT_ID(N\'dbo.nguoi_phu_thuoc\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.nguoi_phu_thuoc (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    user_id NVARCHAR(100) NULL,\n';
sql += '    employee_code NVARCHAR(50) NULL,\n';
sql += '    employee_name NVARCHAR(255) NULL,\n';
sql += '    department NVARCHAR(100) NULL,\n';
sql += '    dependent_name NVARCHAR(255) NULL,\n';
sql += '    full_name NVARCHAR(255) NULL,\n';
sql += '    relationship NVARCHAR(100) NULL,\n';
sql += '    birth_date NVARCHAR(50) NULL,\n';
sql += '    tax_code NVARCHAR(50) NULL,\n';
sql += '    id_card_number NVARCHAR(50) NULL,\n';
sql += '    start_date NVARCHAR(50) NULL,\n';
sql += '    status NVARCHAR(50) DEFAULT \'ACTIVE\',\n';
sql += '    documents_status NVARCHAR(50) DEFAULT \'VERIFIED\',\n';
sql += '    notes NVARCHAR(MAX) NULL,\n';
sql += '    attached_file_name NVARCHAR(255) NULL,\n';
sql += '    attached_file_size INT NULL,\n';
sql += '    deduction_amount DECIMAL(18, 2) DEFAULT 4400000,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE(),\n';
sql += '    updated_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\nEND;\nGO\n\n';

// 4. CA LÀM VIỆC
sql += '-- ==============================================================================\n';
sql += '-- 4. BẢNG CA LÀM VIỆC (ca_lam_viec)\n';
sql += '-- ==============================================================================\n';
sql += 'IF OBJECT_ID(N\'dbo.ca_lam_viec\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.ca_lam_viec (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    code NVARCHAR(50) NOT NULL,\n';
sql += '    name NVARCHAR(255) NOT NULL,\n';
sql += '    category NVARCHAR(50) DEFAULT \'WORK\',\n';
sql += '    shift_type NVARCHAR(100) NULL,\n';
sql += '    in_out_status NVARCHAR(100) NULL,\n';
sql += '    work_type NVARCHAR(100) NULL,\n';
sql += '    pairing_mode NVARCHAR(100) NULL,\n';
sql += '    first_half_start NVARCHAR(20) NULL,\n';
sql += '    first_half_end NVARCHAR(20) NULL,\n';
sql += '    first_half_minutes INT NULL,\n';
sql += '    second_half_start NVARCHAR(20) NULL,\n';
sql += '    second_half_end NVARCHAR(20) NULL,\n';
sql += '    second_half_minutes INT NULL,\n';
sql += '    ot_start_time_after_shift NVARCHAR(20) NULL,\n';
sql += '    detect_start NVARCHAR(20) NULL,\n';
sql += '    detect_end NVARCHAR(20) NULL,\n';
sql += '    allow_late_minutes INT DEFAULT 5,\n';
sql += '    allow_early_minutes INT DEFAULT 5,\n';
sql += '    attendance_unit_minutes INT DEFAULT 1,\n';
sql += '    ot_unit_minutes INT DEFAULT 1,\n';
sql += '    break_total_minutes INT DEFAULT 0,\n';
sql += '    min_ot_before_shift INT DEFAULT 60,\n';
sql += '    min_ot_after_shift INT DEFAULT 30,\n';
sql += '    add_break_to_work_time BIT DEFAULT 0,\n';
sql += '    single_punch_counted BIT DEFAULT 1,\n';
sql += '    compensate_ot_to_work_time BIT DEFAULT 0,\n';
sql += '    allow_out_no_deduction BIT DEFAULT 0,\n';
sql += '    is_active BIT DEFAULT 1,\n';
sql += '    work_hours DECIMAL(5, 2) DEFAULT 8.0,\n';
sql += '    work_coefficient DECIMAL(5, 2) DEFAULT 1.0,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\nEND;\nGO\n\n';

// 5. PHÂN CÔNG LỊCH TRÌNH
sql += '-- ==============================================================================\n';
sql += '-- 5. BẢNG PHÂN CÔNG LỊCH TRÌNH (phan_cong_lich_trinh)\n';
sql += '-- ==============================================================================\n';
sql += 'IF OBJECT_ID(N\'dbo.phan_cong_lich_trinh\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.phan_cong_lich_trinh (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    employee_id NVARCHAR(100) NOT NULL,\n';
sql += '    employee_code NVARCHAR(50) NULL,\n';
sql += '    employee_name NVARCHAR(255) NULL,\n';
sql += '    department NVARCHAR(100) NULL,\n';
sql += '    schedule_id NVARCHAR(100) NULL,\n';
sql += '    schedule_name NVARCHAR(255) NULL,\n';
sql += '    effective_date NVARCHAR(50) NULL,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE(),\n';
sql += '    updated_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\nEND;\nGO\n\n';

// 6. NHẬT KÝ QUẸT THẺ THÔ
sql += '-- ==============================================================================\n';
sql += '-- 6. BẢNG NHẬT KÝ QUẸT THẺ THÔ (nhat_ky_quet_the)\n';
sql += '-- ==============================================================================\n';
sql += 'IF OBJECT_ID(N\'dbo.nhat_ky_quet_the\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.nhat_ky_quet_the (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    employee_id NVARCHAR(100) NOT NULL,\n';
sql += '    employee_code NVARCHAR(50) NOT NULL,\n';
sql += '    employee_name NVARCHAR(255) NOT NULL,\n';
sql += '    department NVARCHAR(100) NULL,\n';
sql += '    date NVARCHAR(50) NOT NULL,\n';
sql += '    time NVARCHAR(50) NOT NULL,\n';
sql += '    device NVARCHAR(100) DEFAULT N\'QR Chấm Công\',\n';
sql += '    machine_status NVARCHAR(50) DEFAULT N\'Vào\',\n';
sql += '    verify_type NVARCHAR(50) DEFAULT N\'Mã QR Động\',\n';
sql += '    source NVARCHAR(50) DEFAULT \'machine\',\n';
sql += '    note NVARCHAR(MAX) NULL,\n';
sql += '    attendance_code NVARCHAR(50) NULL,\n';
sql += '    timestamp DATETIME2 DEFAULT GETDATE(),\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\n';
sql += '  CREATE INDEX IX_nhat_ky_quet_the_emp_date ON dbo.nhat_ky_quet_the (employee_id, date);\n';
sql += '  CREATE INDEX IX_nhat_ky_quet_the_code_date ON dbo.nhat_ky_quet_the (employee_code, date);\n';
sql += 'END;\nGO\n\n';

// 7. CHẤM CÔNG HÀNG NGÀY
sql += '-- ==============================================================================\n';
sql += '-- 7. BẢNG TỔNG HỢP CÔNG HÀNG NGÀY (cham_cong)\n';
sql += '-- ==============================================================================\n';
sql += 'IF OBJECT_ID(N\'dbo.cham_cong\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.cham_cong (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    employee_id NVARCHAR(100) NULL,\n';
sql += '    employee_code NVARCHAR(50) NULL,\n';
sql += '    employee_name NVARCHAR(255) NULL,\n';
sql += '    department NVARCHAR(100) NULL,\n';
sql += '    date NVARCHAR(50) NULL,\n';
sql += '    check_in_time NVARCHAR(50) NULL,\n';
sql += '    check_out_time NVARCHAR(50) NULL,\n';
sql += '    status NVARCHAR(50) DEFAULT \'on_time\',\n';
sql += '    work_hours DECIMAL(10, 2) DEFAULT 0,\n';
sql += '    work_day DECIMAL(10, 2) DEFAULT 0,\n';
sql += '    ot_hours DECIMAL(10, 2) DEFAULT 0,\n';
sql += '    shift_code NVARCHAR(50) DEFAULT \'HC\',\n';
sql += '    leave_type NVARCHAR(50) NULL,\n';
sql += '    is_paid_leave BIT DEFAULT 0,\n';
sql += '    late_minutes DECIMAL(10, 2) DEFAULT 0,\n';
sql += '    early_minutes DECIMAL(10, 2) DEFAULT 0,\n';
sql += '    note NVARCHAR(MAX) NULL,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE(),\n';
sql += '    updated_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\n';
sql += '  CREATE INDEX IX_cham_cong_emp_date ON dbo.cham_cong (employee_id, date);\n';
sql += '  CREATE INDEX IX_cham_cong_code_date ON dbo.cham_cong (employee_code, date);\n';
sql += 'END;\nGO\n\n';

// 8. NGHỈ PHÉP
sql += '-- ==============================================================================\n';
sql += '-- 8. BẢNG NGHỈ PHÉP & CÔNG TÁC (nghi_phep)\n';
sql += '-- ==============================================================================\n';
sql += 'IF OBJECT_ID(N\'dbo.nghi_phep\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.nghi_phep (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    employee_id NVARCHAR(100) NULL,\n';
sql += '    employee_code NVARCHAR(50) NULL,\n';
sql += '    employee_name NVARCHAR(255) NULL,\n';
sql += '    department NVARCHAR(100) NULL,\n';
sql += '    from_date NVARCHAR(50) NULL,\n';
sql += '    to_date NVARCHAR(50) NULL,\n';
sql += '    leave_type NVARCHAR(50) NULL,\n';
sql += '    leave_type_name NVARCHAR(255) NULL,\n';
sql += '    session NVARCHAR(50) DEFAULT N\'Cả ngày\',\n';
sql += '    days_count DECIMAL(5, 2) DEFAULT 1.0,\n';
sql += '    is_paid_leave BIT DEFAULT 1,\n';
sql += '    status NVARCHAR(50) DEFAULT \'approved\',\n';
sql += '    reason NVARCHAR(MAX) NULL,\n';
sql += '    approved_by NVARCHAR(255) NULL,\n';
sql += '    is_deleted BIT DEFAULT 0,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE(),\n';
sql += '    updated_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\n';
sql += '  CREATE INDEX IX_nghi_phep_emp_dates ON dbo.nghi_phep (employee_id, from_date, to_date);\n';
sql += '  CREATE INDEX IX_nghi_phep_code_dates ON dbo.nghi_phep (employee_code, from_date, to_date);\n';
sql += 'END;\nGO\n\n';

// 9. GIẢI TRÌNH CHẤM CÔNG
sql += '-- ==============================================================================\n';
sql += '-- 9. BẢNG GIẢI TRÌNH CHẤM CÔNG (giai_trinh_cham_cong)\n';
sql += '-- ==============================================================================\n';
sql += 'IF OBJECT_ID(N\'dbo.giai_trinh_cham_cong\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.giai_trinh_cham_cong (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    employee_id NVARCHAR(100) NULL,\n';
sql += '    employee_name NVARCHAR(255) NULL,\n';
sql += '    employee_code NVARCHAR(50) NULL,\n';
sql += '    department NVARCHAR(100) NULL,\n';
sql += '    date NVARCHAR(50) NULL,\n';
sql += '    reason_type NVARCHAR(50) NULL,\n';
sql += '    reason_detail NVARCHAR(MAX) NULL,\n';
sql += '    check_in_proposed NVARCHAR(50) NULL,\n';
sql += '    check_out_proposed NVARCHAR(50) NULL,\n';
sql += '    status NVARCHAR(50) DEFAULT \'PENDING\',\n';
sql += '    approved_by NVARCHAR(255) NULL,\n';
sql += '    reviewed_at NVARCHAR(100) NULL,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\nEND;\nGO\n\n';

// 10. TẠM ỨNG LƯƠNG
sql += '-- ==============================================================================\n';
sql += '-- 10. BẢNG TẠM ỨNG LƯƠNG EWA (tam_ung_luong)\n';
sql += '-- ==============================================================================\n';
sql += 'IF OBJECT_ID(N\'dbo.tam_ung_luong\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.tam_ung_luong (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    employee_id NVARCHAR(100) NULL,\n';
sql += '    employee_code NVARCHAR(50) NULL,\n';
sql += '    employee_name NVARCHAR(255) NULL,\n';
sql += '    department NVARCHAR(100) NULL,\n';
sql += '    month NVARCHAR(50) NULL,\n';
sql += '    accrued_days DECIMAL(10, 2) DEFAULT 0,\n';
sql += '    accrued_salary DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    max_advance_limit DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    advance_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    approved_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    fee_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    fee_payer NVARCHAR(50) DEFAULT \'EMPLOYEE\',\n';
sql += '    reason NVARCHAR(MAX) NULL,\n';
sql += '    status NVARCHAR(50) DEFAULT \'APPROVED\',\n';
sql += '    bank_name NVARCHAR(255) NULL,\n';
sql += '    bank_account_number NVARCHAR(100) NULL,\n';
sql += '    bank_account_name NVARCHAR(255) NULL,\n';
sql += '    payout_method NVARCHAR(50) DEFAULT \'BANK_TRANSFER\',\n';
sql += '    recovery_period NVARCHAR(50) NULL,\n';
sql += '    net_disbursed_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    audit_logs NVARCHAR(MAX) NULL,\n';
sql += '    approved_by NVARCHAR(255) NULL,\n';
sql += '    reviewed_at NVARCHAR(100) NULL,\n';
sql += '    transaction_code NVARCHAR(100) NULL,\n';
sql += '    notes NVARCHAR(MAX) NULL,\n';
sql += '    position NVARCHAR(100) NULL,\n';
sql += '    role NVARCHAR(50) NULL,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE(),\n';
sql += '    updated_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\nEND;\nGO\n\n';

// 11. BẢNG LƯƠNG TỔNG HỢP
sql += '-- ==============================================================================\n';
sql += '-- 11. BẢNG BẢNG LƯƠNG TỔNG HỢP (bang_luong)\n';
sql += '-- ==============================================================================\n';
sql += 'IF OBJECT_ID(N\'dbo.bang_luong\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.bang_luong (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    user_id NVARCHAR(100) NULL,\n';
sql += '    employee_code NVARCHAR(50) NULL,\n';
sql += '    employee_name NVARCHAR(255) NULL,\n';
sql += '    department NVARCHAR(100) NULL,\n';
sql += '    position NVARCHAR(100) NULL,\n';
sql += '    role NVARCHAR(50) NULL,\n';
sql += '    month NVARCHAR(50) NULL,\n';
sql += '    calculation_direction NVARCHAR(50) DEFAULT \'GROSS_TO_NET\',\n';
sql += '    contract_type NVARCHAR(50) DEFAULT \'CHINH_THUC\',\n';
sql += '    tax_calculation_method NVARCHAR(50) DEFAULT \'LUY_TIEN\',\n';
sql += '    gross_salary DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    net_salary DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    insurance_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    bhxh_employee DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    bhyt_employee DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    bhtn_employee DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    insurance_employee DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    bhxh_employer DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    bhyt_employer DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    bhtn_employer DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    bhtnld_employer DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    insurance_employer DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    tax_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    taxable_income DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    assessable_income DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    personal_deduction DECIMAL(18, 2) DEFAULT 11000000,\n';
sql += '    dependents INT DEFAULT 0,\n';
sql += '    dependent_deduction DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    region NVARCHAR(20) DEFAULT \'I\',\n';
sql += '    period NVARCHAR(50) NULL,\n';
sql += '    standard_work_days DECIMAL(10, 2) DEFAULT 22,\n';
sql += '    actual_work_days DECIMAL(10, 2) DEFAULT 0,\n';
sql += '    paid_leave_days DECIMAL(10, 2) DEFAULT 0,\n';
sql += '    unpaid_leave_days DECIMAL(10, 2) DEFAULT 0,\n';
sql += '    is_insurance_exempt BIT DEFAULT 0,\n';
sql += '    base_salary DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    actual_base_salary DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    hourly_rate DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    taxable_allowances DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    non_taxable_allowances DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    total_allowances DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    bonus_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    other_deductions DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    allowance_breakdown NVARCHAR(MAX) NULL,\n';
sql += '    ot_normal_hours DECIMAL(10, 2) DEFAULT 0,\n';
sql += '    ot_weekend_hours DECIMAL(10, 2) DEFAULT 0,\n';
sql += '    ot_holiday_hours DECIMAL(10, 2) DEFAULT 0,\n';
sql += '    total_ot_hours DECIMAL(10, 2) DEFAULT 0,\n';
sql += '    ot_normal_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    ot_weekend_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    ot_holiday_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    total_ot_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    ot_exempt_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    ot_taxable_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    advance_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    final_take_home DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    is_negative_take_home BIT DEFAULT 0,\n';
sql += '    clawback_amount DECIMAL(18, 2) DEFAULT 0,\n';
sql += '    bank_account_number NVARCHAR(100) NULL,\n';
sql += '    bank_name NVARCHAR(255) NULL,\n';
sql += '    transaction_code NVARCHAR(100) NULL,\n';
sql += '    payment_date DATETIME2 NULL,\n';
sql += '    paid_by NVARCHAR(255) NULL,\n';
sql += '    status NVARCHAR(50) DEFAULT \'DRAFT\',\n';
sql += '    note NVARCHAR(MAX) NULL,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE(),\n';
sql += '    updated_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\n';
sql += '  CREATE INDEX IX_bang_luong_month ON dbo.bang_luong (month);\n';
sql += '  CREATE INDEX IX_bang_luong_code ON dbo.bang_luong (employee_code);\n';
sql += 'END;\nGO\n\n';

// 12. CÁC BẢNG AUDIT & PHỤ TRỢ
sql += '-- ==============================================================================\n';
sql += '-- 12. BẢNG PHỤ TRỢ: AUDIT, KHÓA KỲ CÔNG, NGÀY LỄ, THÔNG BÁO\n';
sql += '-- ==============================================================================\n';
sql += 'IF OBJECT_ID(N\'dbo.nhat_ky_bang_luong\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.nhat_ky_bang_luong (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    action NVARCHAR(50) NOT NULL,\n';
sql += '    month_key NVARCHAR(50) NOT NULL,\n';
sql += '    performed_by NVARCHAR(255) NULL,\n';
sql += '    role NVARCHAR(50) NULL,\n';
sql += '    reason NVARCHAR(MAX) NULL,\n';
sql += '    record_count INT NULL,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\nEND;\nGO\n\n';

sql += 'IF OBJECT_ID(N\'dbo.ky_cham_cong_khoa\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.ky_cham_cong_khoa (\n';
sql += '    month_key NVARCHAR(20) NOT NULL PRIMARY KEY,\n';
sql += '    is_locked BIT NOT NULL DEFAULT 1,\n';
sql += '    locked_by NVARCHAR(255) NULL,\n';
sql += '    locked_role NVARCHAR(50) NULL,\n';
sql += '    reason NVARCHAR(MAX) NULL,\n';
sql += '    locked_at DATETIME2 NULL,\n';
sql += '    unlocked_at DATETIME2 NULL,\n';
sql += '    updated_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\nEND;\nGO\n\n';

sql += 'IF OBJECT_ID(N\'dbo.nhat_ky_kiem_toan_cham_cong\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.nhat_ky_kiem_toan_cham_cong (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    action NVARCHAR(50) NOT NULL,\n';
sql += '    month_key NVARCHAR(20) NULL,\n';
sql += '    target_id NVARCHAR(100) NULL,\n';
sql += '    performed_by NVARCHAR(255) NULL,\n';
sql += '    role NVARCHAR(50) NULL,\n';
sql += '    reason NVARCHAR(MAX) NULL,\n';
sql += '    details NVARCHAR(MAX) NULL,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\nEND;\nGO\n\n';

sql += 'IF OBJECT_ID(N\'dbo.ngay_le_cong_ty\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.ngay_le_cong_ty (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    date NVARCHAR(20) NOT NULL,\n';
sql += '    name NVARCHAR(255) NOT NULL,\n';
sql += '    work_coefficient DECIMAL(5, 2) NOT NULL DEFAULT 3.0,\n';
sql += '    is_paid BIT NOT NULL DEFAULT 1,\n';
sql += '    note NVARCHAR(MAX) NULL,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\nEND;\nGO\n\n';

sql += 'IF OBJECT_ID(N\'dbo.thong_bao\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.thong_bao (\n';
sql += '    id NVARCHAR(100) NOT NULL PRIMARY KEY,\n';
sql += '    title NVARCHAR(255) NOT NULL,\n';
sql += '    category NVARCHAR(50) NOT NULL DEFAULT \'SYSTEM\',\n';
sql += '    content NVARCHAR(MAX) NOT NULL,\n';
sql += '    priority NVARCHAR(20) NOT NULL DEFAULT \'NORMAL\',\n';
sql += '    author NVARCHAR(255) NOT NULL,\n';
sql += '    author_role NVARCHAR(50) NULL,\n';
sql += '    target_department NVARCHAR(100) NULL,\n';
sql += '    document_number NVARCHAR(100) NULL,\n';
sql += '    attachment_url NVARCHAR(MAX) NULL,\n';
sql += '    is_pinned BIT NOT NULL DEFAULT 0,\n';
sql += '    created_at DATETIME2 DEFAULT GETDATE(),\n';
sql += '    updated_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\nEND;\nGO\n\n';

sql += 'IF OBJECT_ID(N\'dbo.thong_tin_cong_ty\', N\'U\') IS NULL\nBEGIN\n';
sql += '  CREATE TABLE dbo.thong_tin_cong_ty (\n';
sql += '    id INT IDENTITY(1,1) PRIMARY KEY,\n';
sql += '    name NVARCHAR(255) NOT NULL,\n';
sql += '    short_name NVARCHAR(100) NULL,\n';
sql += '    tax_code NVARCHAR(50) NULL,\n';
sql += '    tax_authority NVARCHAR(255) NULL,\n';
sql += '    address NVARCHAR(MAX) NULL,\n';
sql += '    phone NVARCHAR(50) NULL,\n';
sql += '    rep_name NVARCHAR(255) NULL,\n';
sql += '    rep_title NVARCHAR(100) NULL,\n';
sql += '    accountant_name NVARCHAR(255) NULL,\n';
sql += '    accountant_title NVARCHAR(100) NULL,\n';
sql += '    email NVARCHAR(255) NULL,\n';
sql += '    bank_account NVARCHAR(100) NULL,\n';
sql += '    bank_name NVARCHAR(255) NULL,\n';
sql += '    latitude DECIMAL(10, 6) NULL,\n';
sql += '    longitude DECIMAL(10, 6) NULL,\n';
sql += '    radius_meters INT DEFAULT 1000,\n';
sql += '    updated_at DATETIME2 DEFAULT GETDATE()\n';
sql += '  );\nEND;\nGO\n\n';

// ==============================================================================
// SEED DATA
// ==============================================================================
sql += '-- ==============================================================================\n';
sql += '-- DỮ LIỆU MẪU (SEED DATA)\n';
sql += '-- ==============================================================================\n\n';

// Seed Company Info
if (companyInfo) {
  sql += '-- Thông tin công ty\n';
  sql += 'IF NOT EXISTS (SELECT 1 FROM dbo.thong_tin_cong_ty)\n';
  sql += 'BEGIN\n';
  sql += '  INSERT INTO dbo.thong_tin_cong_ty (name, short_name, tax_code, tax_authority, address, phone, rep_name, rep_title, accountant_name, accountant_title, email, bank_account, bank_name, latitude, longitude, radius_meters)\n';
  sql += `  VALUES (${esc(companyInfo.name)}, ${esc(companyInfo.shortName)}, ${esc(companyInfo.taxCode)}, ${esc(companyInfo.taxAuthority)}, ${esc(companyInfo.address)}, ${esc(companyInfo.phone)}, ${esc(companyInfo.repName)}, ${esc(companyInfo.repTitle)}, ${esc(companyInfo.accountantName)}, ${esc(companyInfo.accountantTitle)}, ${esc(companyInfo.email)}, ${esc(companyInfo.bankAccount)}, ${esc(companyInfo.bankName)}, ${esc(companyInfo.latitude)}, ${esc(companyInfo.longitude)}, ${esc(companyInfo.radiusMeters)});\n`;
  sql += 'END;\nGO\n\n';
}

// Seed Departments
if (companyData.departments && companyData.departments.length > 0) {
  sql += '-- Dữ liệu Phòng ban\n';
  for (const d of companyData.departments) {
    sql += `IF NOT EXISTS (SELECT 1 FROM dbo.phong_ban WHERE id = ${esc(d.id)}) `;
    sql += `INSERT INTO dbo.phong_ban (id, code, name, description, head_employee_id, head_employee_name, member_count, total_salary) `;
    sql += `VALUES (${esc(d.id)}, ${esc(d.code)}, ${esc(d.name)}, ${esc(d.description)}, ${esc(d.headEmployeeId || d.head_employee_id)}, ${esc(d.headEmployeeName || d.head_employee_name)}, ${esc(d.memberCount || d.member_count || 0)}, ${esc(d.totalSalary || d.total_salary || 0)});\n`;
  }
  sql += 'GO\n\n';
}

// Seed Employees
if (companyData.employees && companyData.employees.length > 0) {
  sql += '-- Dữ liệu Nhân viên (Tài khoản đăng nhập hệ thống)\n';
  for (const e of companyData.employees) {
    sql += `IF NOT EXISTS (SELECT 1 FROM dbo.nhan_vien WHERE id = ${esc(e.id)}) `;
    sql += `INSERT INTO dbo.nhan_vien (id, username, password, full_name, employee_code, email, phone, phone_number, role, department, position, base_salary, permissions, status, bank_name, bank_account_number, bank_account_name, birth_date, gender, id_card, address, hometown, join_date, attendance_code, tax_code, dependents_count, contract_type, is_overtime_eligible) `;
    sql += `VALUES (${esc(e.id)}, ${esc(e.username)}, ${esc(e.password)}, ${esc(e.full_name || e.name)}, ${esc(e.employee_code || e.code)}, ${esc(e.email)}, ${esc(e.phone)}, ${esc(e.phone_number || e.phone)}, ${esc(e.role || 'employee')}, ${esc(e.department)}, ${esc(e.position)}, ${esc(e.base_salary || 10000000)}, ${esc(e.permissions)}, ${esc(e.status || 'active')}, ${esc(e.bank_name)}, ${esc(e.bank_account_number)}, ${esc(e.bank_account_name)}, ${esc(e.birth_date)}, ${esc(e.gender)}, ${esc(e.id_card)}, ${esc(e.address)}, ${esc(e.hometown)}, ${esc(e.join_date)}, ${esc(e.attendance_code || e.employee_code)}, ${esc(e.tax_code)}, ${esc(e.dependents_count || 0)}, ${esc(e.contract_type || 'CHINH_THUC')}, ${esc(e.is_overtime_eligible !== false)});\n`;
  }
  sql += 'GO\n\n';
}

// Seed Shifts
if (companyData.shifts && companyData.shifts.length > 0) {
  sql += '-- Dữ liệu Ca làm việc\n';
  for (const s of companyData.shifts) {
    sql += `IF NOT EXISTS (SELECT 1 FROM dbo.ca_lam_viec WHERE id = ${esc(s.id)}) `;
    sql += `INSERT INTO dbo.ca_lam_viec (id, code, name, category, shift_type, in_out_status, work_type, pairing_mode, first_half_start, first_half_end, first_half_minutes, second_half_start, second_half_end, second_half_minutes, ot_start_time_after_shift, detect_start, detect_end, allow_late_minutes, allow_early_minutes, attendance_unit_minutes, ot_unit_minutes, break_total_minutes, min_ot_before_shift, min_ot_after_shift, add_break_to_work_time, single_punch_counted, compensate_ot_to_work_time, allow_out_no_deduction, is_active, work_hours, work_coefficient) `;
    sql += `VALUES (${esc(s.id)}, ${esc(s.code)}, ${esc(s.name)}, ${esc(s.category)}, ${esc(s.shiftType)}, ${esc(s.inOutStatus)}, ${esc(s.workType)}, ${esc(s.pairingMode)}, ${esc(s.firstHalfStart)}, ${esc(s.firstHalfEnd)}, ${esc(s.firstHalfMinutes)}, ${esc(s.secondHalfStart)}, ${esc(s.secondHalfEnd)}, ${esc(s.secondHalfMinutes)}, ${esc(s.otStartTimeAfterShift)}, ${esc(s.detectStart)}, ${esc(s.detectEnd)}, ${esc(s.allowLateMinutes)}, ${esc(s.allowEarlyMinutes)}, ${esc(s.attendanceUnitMinutes)}, ${esc(s.otUnitMinutes)}, ${esc(s.breakTotalMinutes)}, ${esc(s.minOtBeforeShift)}, ${esc(s.minOtAfterShift)}, ${esc(s.addBreakToWorkTime)}, ${esc(s.singlePunchCounted)}, ${esc(s.compensateOtToWorkTime)}, ${esc(s.allowOutNoDeduction)}, ${esc(s.isActive)}, ${esc(s.workHours)}, ${esc(s.workCoefficient)});\n`;
  }
  sql += 'GO\n\n';
}

// Seed Schedule Assignments
if (companyData.assignments && companyData.assignments.length > 0) {
  sql += '-- Dữ liệu Phân công lịch trình\n';
  for (let idx = 0; idx < companyData.assignments.length; idx++) {
    const a = companyData.assignments[idx];
    const assignId = 'assign-' + (idx + 1);
    sql += `IF NOT EXISTS (SELECT 1 FROM dbo.phan_cong_lich_trinh WHERE id = ${esc(assignId)}) `;
    sql += `INSERT INTO dbo.phan_cong_lich_trinh (id, employee_id, employee_code, employee_name, department, schedule_id, schedule_name, effective_date) `;
    sql += `VALUES (${esc(assignId)}, ${esc(a.employeeId)}, ${esc(a.employeeCode)}, ${esc(a.employeeName)}, ${esc(a.department)}, ${esc(a.scheduleId)}, ${esc(a.scheduleName)}, ${esc(a.effectiveDate)});\n`;
  }
  sql += 'GO\n\n';
}

// Seed Dependents
if (companyData.dependents && companyData.dependents.length > 0) {
  sql += '-- Dữ liệu Người phụ thuộc\n';
  for (const dep of companyData.dependents) {
    sql += `IF NOT EXISTS (SELECT 1 FROM dbo.nguoi_phu_thuoc WHERE id = ${esc(dep.id)}) `;
    sql += `INSERT INTO dbo.nguoi_phu_thuoc (id, user_id, employee_code, employee_name, department, dependent_name, full_name, relationship, birth_date, tax_code, id_card_number, start_date, status, documents_status, notes, deduction_amount) `;
    sql += `VALUES (${esc(dep.id)}, ${esc(dep.userId || dep.user_id)}, ${esc(dep.employeeCode || dep.employee_code)}, ${esc(dep.employeeName || dep.employee_name)}, ${esc(dep.department)}, ${esc(dep.dependentName || dep.dependent_name || dep.fullName)}, ${esc(dep.fullName || dep.full_name || dep.dependentName)}, ${esc(dep.relationship)}, ${esc(dep.birthDate || dep.birth_date)}, ${esc(dep.taxCode || dep.tax_code)}, ${esc(dep.idNumber || dep.id_card_number)}, ${esc(dep.startDate || dep.start_date || '2026-01-01')}, ${esc(dep.status || 'ACTIVE')}, ${esc(dep.documentsStatus || 'VERIFIED')}, ${esc(dep.notes)}, ${esc(dep.deductionAmount || 4400000)});\n`;
  }
  sql += 'GO\n\n';
}

// Seed Raw Punches (Batch 50)
if (companyData.raw_punch_logs && companyData.raw_punch_logs.length > 0) {
  sql += '-- Dữ liệu Quẹt thẻ thô (Mẫu 135 lượt vào/ra)\n';
  const CHUNK = 50;
  for (let i = 0; i < companyData.raw_punch_logs.length; i += CHUNK) {
    const chunk = companyData.raw_punch_logs.slice(i, i + CHUNK);
    for (const p of chunk) {
      sql += `IF NOT EXISTS (SELECT 1 FROM dbo.nhat_ky_quet_the WHERE id = ${esc(p.id)}) `;
      sql += `INSERT INTO dbo.nhat_ky_quet_the (id, employee_id, employee_code, employee_name, department, date, time, device, machine_status, verify_type, source, note, attendance_code) `;
      sql += `VALUES (${esc(p.id)}, ${esc(p.employee_id)}, ${esc(p.employee_code)}, ${esc(p.employee_name)}, ${esc(p.department)}, ${esc(p.date)}, ${esc(p.time)}, ${esc(p.device)}, ${esc(p.machine_status)}, ${esc(p.verify_type)}, ${esc(p.source)}, ${esc(p.note)}, ${esc(p.attendance_code || p.employee_code)});\n`;
    }
    sql += 'GO\n\n';
  }
}

// Seed Attendance Records (Batch 50)
if (companyData.attendance && companyData.attendance.length > 0) {
  sql += '-- Dữ liệu Chấm công tổng hợp hàng ngày\n';
  const CHUNK = 50;
  for (let i = 0; i < companyData.attendance.length; i += CHUNK) {
    const chunk = companyData.attendance.slice(i, i + CHUNK);
    for (const a of chunk) {
      sql += `IF NOT EXISTS (SELECT 1 FROM dbo.cham_cong WHERE id = ${esc(a.id)}) `;
      sql += `INSERT INTO dbo.cham_cong (id, employee_id, employee_code, employee_name, department, date, check_in_time, check_out_time, status, work_hours, work_day, ot_hours, shift_code, leave_type, is_paid_leave, late_minutes, early_minutes, note) `;
      sql += `VALUES (${esc(a.id)}, ${esc(a.employee_id)}, ${esc(a.employee_code)}, ${esc(a.employee_name)}, ${esc(a.department)}, ${esc(a.date)}, ${esc(a.check_in_time)}, ${esc(a.check_out_time)}, ${esc(a.status)}, ${esc(a.work_hours)}, ${esc(a.work_day)}, ${esc(a.ot_hours)}, ${esc(a.shift_code)}, ${esc(a.leave_type)}, ${esc(a.is_paid_leave)}, ${esc(a.late_minutes)}, ${esc(a.early_minutes)}, ${esc(a.note)});\n`;
    }
    sql += 'GO\n\n';
  }
}

// Seed Leave Records
if (companyData.leave_records && companyData.leave_records.length > 0) {
  sql += '-- Dữ liệu Nghỉ phép & Đơn vắng\n';
  for (const l of companyData.leave_records) {
    sql += `IF NOT EXISTS (SELECT 1 FROM dbo.nghi_phep WHERE id = ${esc(l.id)}) `;
    sql += `INSERT INTO dbo.nghi_phep (id, employee_id, employee_code, employee_name, department, from_date, to_date, leave_type, leave_type_name, session, days_count, is_paid_leave, status, reason, approved_by) `;
    sql += `VALUES (${esc(l.id)}, ${esc(l.employee_id)}, ${esc(l.employee_code)}, ${esc(l.employee_name)}, ${esc(l.department)}, ${esc(l.from_date)}, ${esc(l.to_date)}, ${esc(l.leave_type)}, ${esc(l.leave_type_name)}, ${esc(l.session)}, ${esc(l.days_count)}, ${esc(l.is_paid_leave)}, ${esc(l.status)}, ${esc(l.reason)}, ${esc(l.approved_by)});\n`;
  }
  sql += 'GO\n\n';
}

// Seed Advances
if (companyData.advances && companyData.advances.length > 0) {
  sql += '-- Dữ liệu Tạm ứng lương EWA\n';
  for (const adv of companyData.advances) {
    sql += `IF NOT EXISTS (SELECT 1 FROM dbo.tam_ung_luong WHERE id = ${esc(adv.id)}) `;
    sql += `INSERT INTO dbo.tam_ung_luong (id, employee_id, employee_code, employee_name, department, month, accrued_days, accrued_salary, max_advance_limit, advance_amount, approved_amount, fee_amount, fee_payer, reason, status, bank_name, bank_account_number, bank_account_name, payout_method, recovery_period, net_disbursed_amount, notes, position, role) `;
    sql += `VALUES (${esc(adv.id)}, ${esc(adv.employee_id)}, ${esc(adv.employee_code)}, ${esc(adv.employee_name)}, ${esc(adv.department)}, ${esc(adv.month)}, ${esc(adv.accrued_days)}, ${esc(adv.accrued_salary)}, ${esc(adv.max_advance_limit)}, ${esc(adv.advance_amount)}, ${esc(adv.approved_amount)}, ${esc(adv.fee_amount)}, ${esc(adv.fee_payer)}, ${esc(adv.reason)}, ${esc(adv.status)}, ${esc(adv.bank_name)}, ${esc(adv.bank_account_number)}, ${esc(adv.bank_account_name)}, ${esc(adv.payout_method)}, ${esc(adv.recovery_period)}, ${esc(adv.net_disbursed_amount)}, ${esc(adv.notes)}, ${esc(adv.position)}, ${esc(adv.role)});\n`;
  }
  sql += 'GO\n\n';
}

// Seed Announcements
if (companyData.announcements && companyData.announcements.length > 0) {
  sql += '-- Dữ liệu Thông báo nội bộ\n';
  for (const ann of companyData.announcements) {
    sql += `IF NOT EXISTS (SELECT 1 FROM dbo.thong_bao WHERE id = ${esc(ann.id)}) `;
    sql += `INSERT INTO dbo.thong_bao (id, title, category, content, priority, author, author_role, target_department, document_number, is_pinned) `;
    sql += `VALUES (${esc(ann.id)}, ${esc(ann.title)}, ${esc(ann.category)}, ${esc(ann.content)}, ${esc(ann.priority)}, ${esc(ann.author)}, ${esc(ann.author_role || ann.authorRole)}, ${esc(ann.target_department || ann.targetDepartment)}, ${esc(ann.document_number || ann.documentNumber)}, ${esc(ann.is_pinned || ann.isPinned ? 1 : 0)});\n`;
  }
  sql += 'GO\n\n';
}

// Seed Public Holidays (Vietnamese 2026)
sql += '-- Dữ liệu Ngày lễ Việt Nam 2026\n';
const holidays = [
  { id: 'hol-2026-01-01', date: '2026-01-01', name: 'Tết Dương Lịch 2026', coef: 3.0 },
  { id: 'hol-2026-02-16', date: '2026-02-16', name: 'Tết Nguyên Đán 2026 (29 Tết)', coef: 3.0 },
  { id: 'hol-2026-02-17', date: '2026-02-17', name: 'Tết Nguyên Đán 2026 (Mùng 1)', coef: 3.0 },
  { id: 'hol-2026-02-18', date: '2026-02-18', name: 'Tết Nguyên Đán 2026 (Mùng 2)', coef: 3.0 },
  { id: 'hol-2026-02-19', date: '2026-02-19', name: 'Tết Nguyên Đán 2026 (Mùng 3)', coef: 3.0 },
  { id: 'hol-2026-02-20', date: '2026-02-20', name: 'Tết Nguyên Đán 2026 (Mùng 4)', coef: 3.0 },
  { id: 'hol-2026-04-26', date: '2026-04-26', name: 'Giỗ Tổ Hùng Vương (10/3 ÂL)', coef: 3.0 },
  { id: 'hol-2026-04-30', date: '2026-04-30', name: 'Ngày Giải phóng miền Nam 30/4', coef: 3.0 },
  { id: 'hol-2026-05-01', date: '2026-05-01', name: 'Ngày Quốc tế Lao động 1/5', coef: 3.0 },
  { id: 'hol-2026-09-02', date: '2026-09-02', name: 'Quốc khánh nước CHXHCN Việt Nam 2/9', coef: 3.0 },
];
for (const h of holidays) {
  sql += `IF NOT EXISTS (SELECT 1 FROM dbo.ngay_le_cong_ty WHERE id = ${esc(h.id)}) `;
  sql += `INSERT INTO dbo.ngay_le_cong_ty (id, date, name, work_coefficient, is_paid) VALUES (${esc(h.id)}, ${esc(h.date)}, ${esc(h.name)}, ${h.coef}, 1);\n`;
}
sql += 'GO\n\n';

sql += 'PRINT N\'>>> KHỞI TẠO VÀ NẠP CƠ SỞ DỮ LIỆU VIETTAXHELPER THÀNH CÔNG 100%! <<<\';\n';
sql += 'GO\n';

const outPath = path.join(__dirname, '../docs/viettaxhelper-database-full.sql');
fs.writeFileSync(outPath, sql, 'utf8');
console.log('Successfully generated SQL script at:', outPath);
console.log('Script size:', (sql.length / 1024).toFixed(2), 'KB');
