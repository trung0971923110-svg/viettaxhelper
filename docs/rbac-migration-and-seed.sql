-- ==============================================================================
-- HỆ THỐNG PHÂN QUYỀN RBAC (ROLE-BASED ACCESS CONTROL) SUPABASE
-- Dự án: VietTaxHelper (TNCN)
-- ==============================================================================

-- 1. ENUM ĐỊNH NGHĨA 4 QUYỀN
-- DO $$ BEGIN
--     CREATE TYPE public.user_role AS ENUM (
--         'SUPER_ADMIN',     -- Toàn quyền quản trị, cấp quyền tài khoản khác
--         'ACCOUNTANT',      -- Kế toán (chấm công, tính lương, duyệt ứng)
--         'DEPARTMENT_HEAD', -- Trưởng phòng (duyệt công nội bộ phòng)
--         'EMPLOYEE'         -- Nhân viên thông thường (mặc định)
--     );
-- EXCEPTION
--     WHEN duplicate_object THEN NULL;
-- END $$;

-- ==============================================================================
-- 2. CÁC LỆNH HỮU ÍCH ĐỂ QUẢN TRỊ & THỬ NGHIỆM
-- ==============================================================================

-- [A] Xem danh sách tất cả người dùng và vai trò hiện tại trong bảng public.users:
SELECT id, email, username, full_name, role, department, status, created_at
FROM public.users
ORDER BY created_at DESC;

-- [B] Xem danh sách nhân viên nội bộ trong bảng public.company_employees:
SELECT id, username, full_name, role, department, position, status
FROM public.company_employees
ORDER BY role ASC;

-- [C] CẤP QUYỀN SUPER_ADMIN CHO MỘT EMAIL CỤ THỂ TRONG SUPABASE AUTH:
-- (Thay thế 'trung0971923110@gmail.com' bằng email của bạn nếu cần)
UPDATE public.users
SET role = 'SUPER_ADMIN'::public.user_role
WHERE email = 'trung0971923110@gmail.com';

-- [D] CẤP QUYỀN SUPER_ADMIN HOẶC ROLE KHÁC THEO USERNAME TRONG BẢNG NHÂN VIÊN:
-- Cấp SUPER_ADMIN cho admin:
UPDATE public.company_employees
SET role = 'SUPER_ADMIN'::public.user_role
WHERE username = 'admin';

-- Cấp ACCOUNTANT cho kế toán:
UPDATE public.company_employees
SET role = 'ACCOUNTANT'::public.user_role
WHERE username = 'ketoan01';

-- Cấp DEPARTMENT_HEAD cho trưởng phòng:
UPDATE public.company_employees
SET role = 'DEPARTMENT_HEAD'::public.user_role
WHERE username = 'truongphong_kt';

-- [E] LỆNH CHUYỂN BẤT KỲ TÀI KHOẢN NÀO THÀNH SUPER_ADMIN BẰNG ID:
-- UPDATE public.users
-- SET role = 'SUPER_ADMIN'::public.user_role
-- WHERE id = '<UUID_CUA_USER>';
