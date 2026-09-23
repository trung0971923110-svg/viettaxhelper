-- ==============================================================================
-- SCHEMA CƠ SỞ DỮ LIỆU VIETTAXHELPER (SUPABASE / POSTGRESQL)
-- Chuẩn hóa cho tính năng Đăng nhập Google & Đồng bộ dữ liệu Lương cá nhân
-- ==============================================================================

-- 1. Bật Extension UUID nếu chưa có
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Bảng Hồ sơ người dùng (Liên kết với auth.users của Supabase)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT,
    avatar_url TEXT,
    default_region TEXT DEFAULT 'I' CHECK (default_region IN ('I', 'II', 'III', 'IV')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Bật Row Level Security (RLS) cho profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Người dùng chỉ xem profile của chính mình" 
    ON public.profiles FOR SELECT 
    USING (auth.uid() = id);

CREATE POLICY "Người dùng tự tạo profile của mình" 
    ON public.profiles FOR INSERT 
    WITH CHECK (auth.uid() = id);

CREATE POLICY "Người dùng tự cập nhật profile của mình" 
    ON public.profiles FOR UPDATE 
    USING (auth.uid() = id);

-- 3. Bảng Người phụ thuộc (Dependents)
CREATE TABLE IF NOT EXISTS public.dependents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    full_name TEXT NOT NULL,
    relationship TEXT NOT NULL, -- Con cái, Cha mẹ, Khác...
    tax_code TEXT, -- Mã số thuế người phụ thuộc
    id_card_number TEXT, -- Số CCCD
    birth_date DATE,
    registered_at DATE DEFAULT CURRENT_DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.dependents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Người dùng quản lý NPT của chính mình" 
    ON public.dependents FOR ALL 
    USING (auth.uid() = user_id);

-- 4. Bảng Nhật ký Thu nhập hàng tháng (Income Records)
CREATE TABLE IF NOT EXISTS public.income_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
    year INTEGER NOT NULL CHECK (year >= 2024),
    base_salary NUMERIC(15, 0) DEFAULT 0 NOT NULL,
    bonus NUMERIC(15, 0) DEFAULT 0 NOT NULL,
    ot_exempt NUMERIC(15, 0) DEFAULT 0 NOT NULL, -- OT miễn thuế
    ot_taxable NUMERIC(15, 0) DEFAULT 0 NOT NULL, -- OT chịu thuế
    other_income NUMERIC(15, 0) DEFAULT 0 NOT NULL,
    note TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE (user_id, month, year)
);

ALTER TABLE public.income_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Người dùng quản lý nhật ký thu nhập của mình" 
    ON public.income_records FOR ALL 
    USING (auth.uid() = user_id);

-- 5. Bảng Lịch sử Quyết toán & Dự phóng (Tax Calculations)
CREATE TABLE IF NOT EXISTS public.tax_forecasts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    tax_year INTEGER NOT NULL,
    total_gross NUMERIC(15, 0) NOT NULL,
    total_insurance NUMERIC(15, 0) NOT NULL,
    total_deductions NUMERIC(15, 0) NOT NULL,
    annual_tax_owed NUMERIC(15, 0) NOT NULL,
    monthly_tax_paid NUMERIC(15, 0) NOT NULL,
    tax_difference NUMERIC(15, 0) NOT NULL, -- Chênh lệch thừa / thiếu
    calculated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.tax_forecasts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Người dùng xem lịch sử dự phóng của mình" 
    ON public.tax_forecasts FOR ALL 
    USING (auth.uid() = user_id);

-- 6. Bảng Quản trị Tạm ứng Lương (EWA - Earned Wage Access)
CREATE TABLE IF NOT EXISTS public.ewa_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
    year INTEGER NOT NULL,
    workdays_worked INTEGER NOT NULL,
    total_workdays INTEGER NOT NULL,
    advance_amount NUMERIC(15, 0) NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'reconciled', 'cancelled')),
    request_date TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    reconciled_date TIMESTAMP WITH TIME ZONE
);

ALTER TABLE public.ewa_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Người dùng quản lý giao dịch tạm ứng của mình" 
    ON public.ewa_transactions FOR ALL 
    USING (auth.uid() = user_id);

-- 7. Trigger tự động tạo Profile khi người dùng đăng nhập bằng Google Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, avatar_url)
    VALUES (
        new.id,
        new.email,
        new.raw_user_meta_data->>'full_name',
        new.raw_user_meta_data->>'avatar_url'
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- 8. Bảng Lưu trữ Kết quả Tính Lương & Thuế (Salary Records)
CREATE TABLE IF NOT EXISTS public.salary_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    gross_salary NUMERIC(15, 0) NOT NULL,
    net_salary NUMERIC(15, 0) NOT NULL,
    insurance_amount NUMERIC(15, 0) NOT NULL DEFAULT 0,
    tax_amount NUMERIC(15, 0) NOT NULL DEFAULT 0,
    dependents INTEGER DEFAULT 0,
    region TEXT DEFAULT 'I',
    period TEXT DEFAULT 'H1_2026',
    calculation_direction TEXT DEFAULT 'gross-to-net',
    note TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.salary_records ENABLE ROW LEVEL SECURITY;

-- Cho phép người dùng đã đăng nhập hoặc khách vãng lai lưu kết quả
CREATE POLICY "Cho phép lưu bản ghi tính lương" 
    ON public.salary_records FOR INSERT 
    WITH CHECK (true);

CREATE POLICY "Người dùng chỉ xem lịch sử tính lương của mình" 
    ON public.salary_records FOR SELECT 
    USING (auth.uid() = user_id OR user_id IS NULL);

