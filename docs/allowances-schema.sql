-- ==============================================================================
-- SCHEMA BẢNG PHỤ CẤP & HỖ TRỢ CHUẨN THUẾ TNCN & BHXH (SUPABASE / POSTGRESQL)
-- ==============================================================================
-- Phân loại thành 3 nhóm cốt lõi:
--   1. Phụ cấp miễn thuế TNCN (Có điều kiện / hạn mức: Ăn trưa, Trang phục, Điện thoại, Xăng xe, Nhà ở)
--   2. Phụ cấp theo hiệu suất & phúc lợi (Chịu thuế TNCN: Chuyên cần, Trách nhiệm, Thâm niên, Nuôi con nhỏ)
--   3. Làm thêm giờ & làm đêm (OT)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. BẢNG DANH MỤC PHỤ CẤP (allowances)
CREATE TABLE IF NOT EXISTS public.allowances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE NOT NULL,                          -- MEAL, PHONE, UNIFORM, ATTENDANCE, RESPONSIBILITY...
    name TEXT NOT NULL,                                 -- Tiền ăn trưa, Phụ cấp điện thoại, Phụ cấp chức vụ...
    category TEXT NOT NULL DEFAULT 'tax_exempt' 
        CHECK (category IN ('tax_exempt', 'taxable', 'overtime')),
    tax_free_limit NUMERIC(15, 0) DEFAULT 0,            -- Hạn mức miễn thuế tối đa/tháng (730.000 đ cho ăn trưa, 416.667 đ cho trang phục...)
    is_tax_exempt BOOLEAN DEFAULT false,                -- Có được miễn thuế hay không
    is_insurance_subject BOOLEAN DEFAULT false,         -- Có phải trích đóng BHXH hay không (Trách nhiệm, Thâm niên: TRUE)
    legal_basis TEXT,                                   -- Căn cứ pháp lý (TT 111/2013, TT 26/2015, TT 59/2015)
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Index cho tra cứu nhanh theo code và category
CREATE INDEX IF NOT EXISTS idx_allowances_code ON public.allowances(code);
CREATE INDEX IF NOT EXISTS idx_allowances_category ON public.allowances(category);

-- 2. BẢNG PHỤ CẤP CỦA TỪNG NHÂN VIÊN THEO HỢP ĐỒNG (employee_allowances)
CREATE TABLE IF NOT EXISTS public.employee_allowances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id TEXT NOT NULL,                          -- ID hoặc mã nhân sự (NV001...)
    allowance_id UUID REFERENCES public.allowances(id) ON DELETE CASCADE,
    allowance_code TEXT NOT NULL,
    amount NUMERIC(15, 0) DEFAULT 0 NOT NULL,           -- Số tiền phụ cấp thỏa thuận (VNĐ/tháng)
    effective_from DATE DEFAULT CURRENT_DATE,           -- Ngày bắt đầu áp dụng
    effective_to DATE,                                  -- Ngày hết hiệu lực (NULL nếu vô thời hạn)
    note TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE (employee_id, allowance_code)
);

CREATE INDEX IF NOT EXISTS idx_employee_allowances_emp ON public.employee_allowances(employee_id);

-- 3. SEED DỮ LIỆU 9 LOẠI PHỤ CẤP CHUẨN LUẬT THUẾ VIỆT NAM (2026)
INSERT INTO public.allowances (code, name, category, tax_free_limit, is_tax_exempt, is_insurance_subject, legal_basis, description)
VALUES
    -- NHÓM 1: CÁC PHỤ CẤP MIỄN THUẾ TNCN (CÓ ĐIỀU KIỆN / HẠN MỨC)
    ('MEAL', 'Tiền ăn trưa / Ăn giữa ca', 'tax_exempt', 730000, true, false, 
     'Khoản 4 Điều 22 Thông tư 26/2015/TT-BTC', 
     'Miễn tối đa 730.000 đ/tháng nếu chi tiền mặt. Phần dôi dư tự động cộng vào thu nhập tính thuế.'),
    
    ('UNIFORM', 'Phụ cấp Trang phục', 'tax_exempt', 416667, true, false, 
     'Tiết đ.4 Điểm đ Khoản 2 Điều 2 TT 111/2013/TT-BTC', 
     'Miễn tối đa 5.000.000 đ/người/năm (~416.667 đ/tháng) nếu chi tiền mặt. Miễn toàn bộ nếu may bằng hiện vật.'),
    
    ('PHONE', 'Phụ cấp Điện thoại / Liên lạc', 'tax_exempt', 0, true, false, 
     'Tiết đ.4 Điểm đ Khoản 2 Điều 2 TT 111/2013/TT-BTC', 
     'Miễn toàn bộ theo mức khoán chi thực tế phục vụ công việc ghi trong quy chế tài chính công ty.'),
    
    ('TRANSPORT', 'Tiền Xăng xe / Đi lại (Công tác phí)', 'tax_exempt', 0, true, false, 
     'Tiết đ.4 Điểm đ Khoản 2 Điều 2 TT 111/2013/TT-BTC', 
     'Miễn theo mức khoán công tác phục vụ hoạt động sản xuất kinh doanh có hóa đơn/quy chế.'),
    
    ('HOUSING', 'Hỗ trợ Nhà ở (Thuê nhà hộ)', 'tax_exempt', 0, false, false, 
     'Điểm đ.1 Khoản 2 Điều 2 TT 111/2013/TT-BTC', 
     'Tính vào thu nhập chịu thuế theo số thực tế chi nhưng không vượt quá 15% tổng thu nhập chịu thuế khác.'),

    -- NHÓM 2: PHỤ CẤP THEO HIỆU SUẤT & PHÚC LỢI (PHẢI CHỊU THUẾ TNCN)
    ('ATTENDANCE', 'Phụ cấp Chuyên cần', 'taxable', 0, false, false, 
     'Khoản 2 Điều 2 Thông tư 111/2013/TT-BTC', 
     'Thưởng đi làm đủ công, đúng giờ. Chịu thuế TNCN 100%, không trích nộp BHXH.'),
    
    ('RESPONSIBILITY', 'Phụ cấp Trách nhiệm / Chức vụ', 'taxable', 0, false, true, 
     'Điểm b Khoản 1 Điều 30 Thông tư 59/2015/TT-BLĐTBXH', 
     'Dành cho Quản lý, Trưởng phòng. Chịu thuế TNCN và TÍNH VÀO LƯƠNG TRÍCH ĐÓNG BHXH.'),
    
    ('SENIORITY', 'Phụ cấp Thâm niên / Kỹ năng', 'taxable', 0, false, true, 
     'Điểm b Khoản 1 Điều 30 Thông tư 59/2015/TT-BLĐTBXH', 
     'Thưởng tay nghề, chứng chỉ hoặc thời gian cống hiến. Chịu thuế TNCN và TÍNH VÀO LƯƠNG ĐÓNG BHXH.'),
    
    ('CHILD_CARE', 'Hỗ trợ Nuôi con nhỏ / Giữ trẻ', 'taxable', 0, false, false, 
     'Khoản 2 Điều 2 Thông tư 111/2013/TT-BTC', 
     'Hỗ trợ nhân viên có con dưới 6 tuổi. Chịu thuế TNCN, không trích nộp BHXH.')
ON CONFLICT (code) DO UPDATE 
SET 
    name = EXCLUDED.name,
    category = EXCLUDED.category,
    tax_free_limit = EXCLUDED.tax_free_limit,
    is_tax_exempt = EXCLUDED.is_tax_exempt,
    is_insurance_subject = EXCLUDED.is_insurance_subject,
    legal_basis = EXCLUDED.legal_basis,
    description = EXCLUDED.description,
    updated_at = timezone('utc'::text, now());
