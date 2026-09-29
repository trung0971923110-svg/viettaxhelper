-- ==============================================================================
-- Migration: Cài đặt thông tin cá nhân & Nhận thông báo người dùng (User Profile & Notifications)
-- Ngày tạo: 2026-09-29
-- ==============================================================================

-- 1. Bổ sung các trường thông tin tài khoản ngân hàng & nhận thông báo vào bảng public.users
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS phone_number TEXT,
  ADD COLUMN IF NOT EXISTS bank_name TEXT,
  ADD COLUMN IF NOT EXISTS bank_account_number TEXT,
  ADD COLUMN IF NOT EXISTS bank_account_name TEXT,
  ADD COLUMN IF NOT EXISTS email_notifications BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS sms_notifications BOOLEAN DEFAULT FALSE;

-- Đồng bộ dữ liệu phone sẵn có sang phone_number
UPDATE public.users 
SET phone_number = phone 
WHERE phone_number IS NULL AND phone IS NOT NULL;

-- 2. Bổ sung các trường tương ứng vào bảng public.company_employees
ALTER TABLE public.company_employees
  ADD COLUMN IF NOT EXISTS phone_number TEXT,
  ADD COLUMN IF NOT EXISTS bank_name TEXT,
  ADD COLUMN IF NOT EXISTS bank_account_number TEXT,
  ADD COLUMN IF NOT EXISTS bank_account_name TEXT,
  ADD COLUMN IF NOT EXISTS email_notifications BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS sms_notifications BOOLEAN DEFAULT FALSE;

UPDATE public.company_employees 
SET phone_number = phone 
WHERE phone_number IS NULL AND phone IS NOT NULL;

-- 3. Tạo chính sách RLS cho phép người dùng tự xem và tự sửa thông tin cá nhân của chính mình
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'users' AND policyname = 'users_select_own_profile'
  ) THEN
    CREATE POLICY "users_select_own_profile" ON public.users
      FOR SELECT
      TO authenticated
      USING (auth.uid() = id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'users' AND policyname = 'users_update_own_profile'
  ) THEN
    CREATE POLICY "users_update_own_profile" ON public.users
      FOR UPDATE
      TO authenticated
      USING (auth.uid() = id)
      WITH CHECK (auth.uid() = id);
  END IF;
END $$;
