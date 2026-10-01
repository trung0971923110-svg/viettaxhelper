-- ==============================================================================
-- SCHEMA BẢNG CHẤM CÔNG TOÀN DIỆN LIÊN KẾT 3 MỤC (SUPABASE / POSTGRESQL)
-- Dành cho hệ thống VietTaxHelper Enterprise
-- Bao gồm:
--   1. Dữ liệu vào/ra (Raw Punch Logs)
--   2. Chấm công vắng (Leave Records)
--   3. Tổng hợp Báo cáo (Attendance Records)
--   4. Danh sách Nhân sự (Company Employees)
-- ==============================================================================

-- 1. Bật Extension tạo UUID nếu chưa có
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- BẢNG 1: NHÂN SỰ CÔNG TY (company_employees)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.company_employees (
    id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::text,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    full_name TEXT NOT NULL,
    employee_code TEXT UNIQUE NOT NULL,
    email TEXT,
    phone TEXT,
    phone_number TEXT,
    role TEXT NOT NULL DEFAULT 'employee',
    department TEXT DEFAULT 'Văn phòng',
    position TEXT DEFAULT 'Nhân viên',
    base_salary NUMERIC(15, 0) DEFAULT 10000000,
    permissions TEXT[] DEFAULT ARRAY['cham_cong', 'xem_luong'],
    status TEXT DEFAULT 'active',
    bank_name TEXT,
    bank_account_number TEXT,
    bank_account_name TEXT,
    email_notifications BOOLEAN DEFAULT true,
    sms_notifications BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==============================================================================
-- BẢNG 2: DỮ LIỆU VÀO/RA THÔ (raw_punch_logs) - Màn hình 1
-- Nhật ký thô ghi nhận mỗi lần quét mã QR Động, Vân tay, Khuôn mặt hoặc Web Terminal
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.raw_punch_logs (
    id TEXT PRIMARY KEY,
    employee_id TEXT NOT NULL,
    employee_code TEXT NOT NULL,
    employee_name TEXT NOT NULL,
    department TEXT DEFAULT 'Văn phòng',
    date DATE NOT NULL,                         -- '2026-10-01'
    time TEXT NOT NULL,                         -- '07:54:12'
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    device TEXT DEFAULT 'Kiosk QR Lễ Tân',      -- Tên máy chấm công / Đầu đọc / Web
    machine_status TEXT DEFAULT 'Vào',          -- 'Vào' hoặc 'Ra'
    verify_type TEXT DEFAULT 'Mã QR Động',      -- 'Mã QR Động', 'Vân tay', 'Khuôn mặt', 'Web Terminal'
    source TEXT DEFAULT 'machine',              -- 'machine', 'web', 'manual'
    note TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==============================================================================
-- BẢNG 3: CHẤM CÔNG VẮNG (leave_records) - Màn hình 2
-- Danh sách đơn nghỉ phép năm, đi công tác, nghỉ ốm, thai sản, việc riêng không lương
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.leave_records (
    id TEXT PRIMARY KEY,
    employee_id TEXT NOT NULL,
    employee_code TEXT NOT NULL,
    employee_name TEXT NOT NULL,
    department TEXT DEFAULT 'Văn phòng',
    from_date DATE NOT NULL,                    -- '2026-10-06'
    to_date DATE NOT NULL,                      -- '2026-10-06'
    leave_type TEXT NOT NULL,                   -- 'P', 'CT', 'OM', 'TS', 'R0'...
    leave_type_name TEXT NOT NULL,              -- 'Nghỉ phép năm', 'Nghỉ công tác', 'Việc riêng không lương'...
    session TEXT DEFAULT 'Cả ngày',             -- 'Cả ngày', 'Buổi sáng', 'Buổi chiều'
    days_count NUMERIC(4, 1) DEFAULT 1.0,
    is_paid_leave BOOLEAN DEFAULT true,         -- true: Hưởng lương (1 công), false: Không hưởng lương (0 công)
    status TEXT DEFAULT 'approved',             -- 'approved' (Đã duyệt), 'pending' (Chờ duyệt), 'rejected' (Từ chối)
    reason TEXT,
    approved_by TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==============================================================================
-- BẢNG 4: TỔNG HỢP BÁO CÁO CÔNG (attendance_records) - Màn hình 3
-- Kết quả tính toán tự động gộp từ Màn hình 1 (Vào đầu - Ra cuối) và Màn hình 2 (Đơn vắng)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.attendance_records (
    id TEXT PRIMARY KEY,
    employee_id TEXT NOT NULL,
    employee_code TEXT,
    employee_name TEXT,
    department TEXT,
    date DATE NOT NULL,                         -- '2026-10-01'
    check_in_time TEXT,                         -- '07:54:12' (Giờ vào ca / Vào đầu)
    check_out_time TEXT,                        -- '17:05:18' (Giờ tan ca / Ra cuối)
    status TEXT DEFAULT 'on_time',              -- 'on_time', 'late', 'early_leave', 'on_leave', 'absent', 'holiday'
    work_hours NUMERIC(4, 2) DEFAULT 0,         -- Giờ làm việc thực tế
    work_day NUMERIC(4, 2) DEFAULT 1.0,         -- Số công: 1.0, 0.5, 0.0
    ot_hours NUMERIC(4, 2) DEFAULT 0,           -- Giờ tăng ca ngoài giờ
    shift_code TEXT DEFAULT 'HC',               -- Mã ca: HC, C1, OFF, P, CT, R0...
    leave_type TEXT,                            -- Ký hiệu nghỉ vắng nếu có
    is_paid_leave BOOLEAN DEFAULT true,         -- Hưởng lương hay không
    late_minutes INTEGER DEFAULT 0,             -- Số phút đi muộn
    early_minutes INTEGER DEFAULT 0,            -- Số phút về sớm
    note TEXT,                                  -- Ghi chú tổng hợp
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE (employee_id, date)
);

-- Đảm bảo tương thích nếu bảng attendance_records đã tồn tại trước đó từ phiên bản cũ
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS employee_code TEXT;
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS employee_name TEXT;
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS department TEXT;
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS work_day NUMERIC(4, 2) DEFAULT 0;
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS shift_code TEXT;
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS leave_type TEXT;
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS is_paid_leave BOOLEAN DEFAULT true;
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS late_minutes INTEGER DEFAULT 0;
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS early_minutes INTEGER DEFAULT 0;

-- ==============================================================================
-- 5. CHỈ MỤC TỐI ƯU TRUY VẤN (INDEXES)
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_emp_code ON public.company_employees(employee_code);
CREATE INDEX IF NOT EXISTS idx_emp_username ON public.company_employees(username);

CREATE INDEX IF NOT EXISTS idx_raw_date ON public.raw_punch_logs(date);
CREATE INDEX IF NOT EXISTS idx_raw_emp_date ON public.raw_punch_logs(employee_id, date);
CREATE INDEX IF NOT EXISTS idx_raw_emp_code ON public.raw_punch_logs(employee_code);

CREATE INDEX IF NOT EXISTS idx_leave_from ON public.leave_records(from_date);
CREATE INDEX IF NOT EXISTS idx_leave_to ON public.leave_records(to_date);
CREATE INDEX IF NOT EXISTS idx_leave_emp ON public.leave_records(employee_id);
CREATE INDEX IF NOT EXISTS idx_leave_emp_code ON public.leave_records(employee_code);

CREATE INDEX IF NOT EXISTS idx_att_date ON public.attendance_records(date);
CREATE INDEX IF NOT EXISTS idx_att_emp_date ON public.attendance_records(employee_id, date);
CREATE INDEX IF NOT EXISTS idx_att_emp_code ON public.attendance_records(employee_code);

-- ==============================================================================
-- 6. BẬT ROW LEVEL SECURITY (RLS) & CHÍNH SÁCH TRUY CẬP CHO ANON CLIENT
-- ==============================================================================
ALTER TABLE public.company_employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raw_punch_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phép truy cập nhân sự nội bộ" ON public.company_employees;
CREATE POLICY "Cho phép truy cập nhân sự nội bộ" ON public.company_employees
    FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Cho phép truy cập dữ liệu vào ra thô" ON public.raw_punch_logs;
CREATE POLICY "Cho phép truy cập dữ liệu vào ra thô" ON public.raw_punch_logs
    FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Cho phép truy cập chấm công vắng" ON public.leave_records;
CREATE POLICY "Cho phép truy cập chấm công vắng" ON public.leave_records
    FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Cho phép truy cập tổng hợp báo cáo công" ON public.attendance_records;
CREATE POLICY "Cho phép truy cập tổng hợp báo cáo công" ON public.attendance_records
    FOR ALL USING (true) WITH CHECK (true);

-- ==============================================================================
-- 7. DỮ LIỆU MẪU BAN ĐẦU ĐỒNG BỘ 3 MÀN HÌNH (DÀNH CHO THÁNG 10/2026 & 09/2026)
-- Khớp với mã nhân sự có sẵn: TP001 (Trưởng Phòng), KT001 (Kế Toán), NV001 (Nhân Viên)
-- ==============================================================================

-- 7.1 Dữ liệu vào/ra thô (Raw punch logs)
INSERT INTO public.raw_punch_logs (
    id, employee_id, employee_code, employee_name, department, date, time, timestamp, device, machine_status, verify_type, source, note
) VALUES 
-- Ngày 01/10/2026: TP001 (Nguyễn Văn Trưởng Phòng) quẹt đủ 4 lần (Vào sáng, Ra trưa, Vào chiều, Ra chiều)
('raw-1001-1', '2f7869a9-f91e-4fd1-9a1a-c5abb1d93701', 'TP001', 'Nguyễn Văn Trưởng Phòng', 'văn phòng', '2026-10-01', '07:54:12', '2026-10-01 07:54:12+00', 'Kiosk QR Lễ Tân', 'Vào', 'Mã QR Động', 'machine', 'Quẹt vào đầu ca sáng'),
('raw-1001-2', '2f7869a9-f91e-4fd1-9a1a-c5abb1d93701', 'TP001', 'Nguyễn Văn Trưởng Phòng', 'văn phòng', '2026-10-01', '11:58:30', '2026-10-01 11:58:30+00', 'Kiosk QR Lễ Tân', 'Ra', 'Mã QR Động', 'machine', 'Quẹt ra nghỉ trưa'),
('raw-1001-3', '2f7869a9-f91e-4fd1-9a1a-c5abb1d93701', 'TP001', 'Nguyễn Văn Trưởng Phòng', 'văn phòng', '2026-10-01', '12:56:45', '2026-10-01 12:56:45+00', 'Kiosk QR Lễ Tân', 'Vào', 'Mã QR Động', 'machine', 'Quẹt vào ca chiều'),
('raw-1001-4', '2f7869a9-f91e-4fd1-9a1a-c5abb1d93701', 'TP001', 'Nguyễn Văn Trưởng Phòng', 'văn phòng', '2026-10-01', '17:05:18', '2026-10-01 17:05:18+00', 'Kiosk QR Lễ Tân', 'Ra', 'Mã QR Động', 'machine', 'Quẹt ra tan ca chiều'),

-- Ngày 01/10/2026: KT001 (Trần Thị Kế Toán) đi muộn (08:18), ra đúng giờ (17:02)
('raw-1001-5', 'b64348c0-88de-4da2-9f13-35f37af0206c', 'KT001', 'Trần Thị Kế Toán', 'Phòng Kế Toán - Tài Chính', '2026-10-01', '08:18:22', '2026-10-01 08:18:22+00', 'Web Terminal', 'Vào', 'Web Terminal', 'web', 'Quẹt vào muộn 18 phút'),
('raw-1001-6', 'b64348c0-88de-4da2-9f13-35f37af0206c', 'KT001', 'Trần Thị Kế Toán', 'Phòng Kế Toán - Tài Chính', '2026-10-01', '17:02:40', '2026-10-01 17:02:40+00', 'Web Terminal', 'Ra', 'Web Terminal', 'web', 'Quẹt ra đúng giờ'),

-- Ngày 01/10/2026: NV001 (Lê Văn Nhân Viên) vào sớm (07:50), về sớm (16:32)
('raw-1001-7', 'f286d5f4-e25e-45a1-8e40-32d72759e13c', 'NV001', 'Lê Văn Nhân Viên', 'văn phòng', '2026-10-01', '07:50:05', '2026-10-01 07:50:05+00', 'Kiosk QR Lễ Tân', 'Vào', 'Mã QR Động', 'machine', 'Quẹt vào sớm'),
('raw-1001-8', 'f286d5f4-e25e-45a1-8e40-32d72759e13c', 'NV001', 'Lê Văn Nhân Viên', 'văn phòng', '2026-10-01', '16:32:00', '2026-10-01 16:32:00+00', 'Kiosk QR Lễ Tân', 'Ra', 'Mã QR Động', 'machine', 'Về sớm 28 phút do việc riêng'),

-- Ngày 02/10/2026: Lượt quẹt chuẩn
('raw-1002-1', '2f7869a9-f91e-4fd1-9a1a-c5abb1d93701', 'TP001', 'Nguyễn Văn Trưởng Phòng', 'văn phòng', '2026-10-02', '07:55:00', '2026-10-02 07:55:00+00', 'Kiosk QR Lễ Tân', 'Vào', 'Mã QR Động', 'machine', 'Đúng giờ'),
('raw-1002-2', '2f7869a9-f91e-4fd1-9a1a-c5abb1d93701', 'TP001', 'Nguyễn Văn Trưởng Phòng', 'văn phòng', '2026-10-02', '18:15:00', '2026-10-02 18:15:00+00', 'Kiosk QR Lễ Tân', 'Ra', 'Mã QR Động', 'machine', 'Tăng ca +1.2h OT'),
('raw-1002-3', 'b64348c0-88de-4da2-9f13-35f37af0206c', 'KT001', 'Trần Thị Kế Toán', 'Phòng Kế Toán - Tài Chính', '2026-10-02', '07:58:10', '2026-10-02 07:58:10+00', 'Web Terminal', 'Vào', 'Web Terminal', 'web', 'Đúng giờ'),
('raw-1002-4', 'b64348c0-88de-4da2-9f13-35f37af0206c', 'KT001', 'Trần Thị Kế Toán', 'Phòng Kế Toán - Tài Chính', '2026-10-02', '17:01:25', '2026-10-02 17:01:25+00', 'Web Terminal', 'Ra', 'Web Terminal', 'web', 'Đúng giờ')
ON CONFLICT (id) DO NOTHING;

-- 7.2 Chấm công vắng (Leave records)
INSERT INTO public.leave_records (
    id, employee_id, employee_code, employee_name, department, from_date, to_date, leave_type, leave_type_name, session, days_count, is_paid_leave, status, reason, approved_by
) VALUES
-- TP001 nghỉ phép năm P ngày 06/10/2026 (Hưởng 100% lương = 1 công)
('leave-01', '2f7869a9-f91e-4fd1-9a1a-c5abb1d93701', 'TP001', 'Nguyễn Văn Trưởng Phòng', 'văn phòng', '2026-10-06', '2026-10-06', 'P', 'Nghỉ phép năm', 'Cả ngày', 1.0, true, 'approved', 'Khám sức khỏe định kỳ', 'Ban Giám Đốc'),

-- KT001 đi công tác CT từ 22/09/2026 đến 23/09/2026 (Hưởng 100% lương = 2 công)
('leave-02', 'b64348c0-88de-4da2-9f13-35f37af0206c', 'KT001', 'Trần Thị Kế Toán', 'Phòng Kế Toán - Tài Chính', '2026-09-22', '2026-09-23', 'CT', 'Nghỉ công tác', 'Cả ngày', 2.0, true, 'approved', 'Làm việc với Cục Thuế và Kiểm toán chi nhánh', 'Giám Đốc Tài Chính'),

-- NV001 nghỉ việc riêng không lương R0 ngày 25/09/2026 (0 công)
('leave-03', 'f286d5f4-e25e-45a1-8e40-32d72759e13c', 'NV001', 'Lê Văn Nhân Viên', 'văn phòng', '2026-09-25', '2026-09-25', 'R0', 'Nghỉ việc riêng không lương', 'Cả ngày', 1.0, false, 'approved', 'Việc gia đình riêng đột xuất', 'Trưởng Phòng Kỹ Thuật')
ON CONFLICT (id) DO NOTHING;
