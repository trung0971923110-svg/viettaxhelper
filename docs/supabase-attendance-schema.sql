-- ==============================================================================
-- SCHEMA BẢNG CHẤM CÔNG & QUẢN LÝ NHÂN SỰ CÔNG TY (SUPABASE / POSTGRESQL)
-- Dành cho hệ thống VietTaxHelper Enterprise
-- ==============================================================================

-- 1. Bật Extension tạo UUID nếu chưa có
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Bảng Nhân viên & Tài khoản Công ty (company_employees)
CREATE TABLE IF NOT EXISTS public.company_employees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    full_name TEXT NOT NULL,
    employee_code TEXT UNIQUE NOT NULL,
    email TEXT,
    phone TEXT,
    role TEXT NOT NULL DEFAULT 'employee' CHECK (role IN ('admin', 'employee', 'manager', 'accountant')),
    department TEXT DEFAULT 'Nhân sự',
    position TEXT DEFAULT 'Nhân viên',
    base_salary NUMERIC(15, 0) DEFAULT 10000000,
    permissions TEXT[] DEFAULT ARRAY['cham_cong', 'xem_luong'],
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'locked')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Bảng Dữ liệu Chấm công Hàng ngày (attendance_records)
CREATE TABLE IF NOT EXISTS public.attendance_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES public.company_employees(id) ON DELETE CASCADE NOT NULL,
    date DATE NOT NULL,
    check_in_time TEXT,     -- Ví dụ: '08:05:22'
    check_out_time TEXT,    -- Ví dụ: '17:32:15'
    status TEXT DEFAULT 'on_time' CHECK (status IN ('on_time', 'late', 'early_leave', 'on_leave', 'absent', 'holiday')),
    work_hours NUMERIC(4, 2) DEFAULT 0,
    ot_hours NUMERIC(4, 2) DEFAULT 0,
    note TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE (employee_id, date)
);

-- 4. Tạo chỉ mục tìm kiếm nhanh (Indexes)
CREATE INDEX IF NOT EXISTS idx_employees_username ON public.company_employees(username);
CREATE INDEX IF NOT EXISTS idx_employees_code ON public.company_employees(employee_code);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance_records(date);
CREATE INDEX IF NOT EXISTS idx_attendance_emp_date ON public.attendance_records(employee_id, date);

-- 5. Bật Row Level Security (RLS) hoặc cho phép truy cập qua Anon Key đã cấp
ALTER TABLE public.company_employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

-- Cho phép toàn quyền đọc/ghi qua Anon Client cho hệ thống nội bộ công ty
DROP POLICY IF EXISTS "Cho phép truy cập nhân sự nội bộ" ON public.company_employees;
CREATE POLICY "Cho phép truy cập nhân sự nội bộ" ON public.company_employees
    FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Cho phép truy cập chấm công nội bộ" ON public.attendance_records;
CREATE POLICY "Cho phép truy cập chấm công nội bộ" ON public.attendance_records
    FOR ALL USING (true) WITH CHECK (true);

-- 6. Khởi tạo tài khoản Quản trị viên (admin / Admin123) và nhân viên mẫu
INSERT INTO public.company_employees (
    username, password, full_name, employee_code, email, role, department, position, base_salary, permissions, status
) VALUES 
(
    'admin', 
    'Admin123', 
    'Quản trị viên (Admin)', 
    'ADMIN01', 
    'admin@company.local', 
    'admin', 
    'Ban Giám Đốc', 
    'Quản trị hệ thống', 
    30000000, 
    ARRAY['ALL', 'cham_cong', 'xem_luong', 'quan_ly_cham_cong', 'quan_ly_nhan_su', 'tinh_luong_hang_loat'], 
    'active'
),
(
    'nv_nguyenvana', 
    '123456', 
    'Nguyễn Văn A', 
    'NV001', 
    'nguyenvana@company.local', 
    'employee', 
    'Phòng Kỹ Thuật', 
    'Kỹ sư phần mềm', 
    18000000, 
    ARRAY['cham_cong', 'xem_luong'], 
    'active'
),
(
    'nv_tranthib', 
    '123456', 
    'Trần Thị B', 
    'NV002', 
    'tranthib@company.local', 
    'employee', 
    'Phòng Kế Toán', 
    'Kế toán viên', 
    15000000, 
    ARRAY['cham_cong', 'xem_luong', 'tinh_luong_hang_loat'], 
    'active'
)
ON CONFLICT (username) DO NOTHING;
