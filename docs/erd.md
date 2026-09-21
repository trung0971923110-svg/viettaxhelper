# Biểu đồ Thực thể - Mối quan hệ (ERD)

Sơ đồ ERD thể hiện cấu trúc cơ sở dữ liệu trên Supabase cho ứng dụng VietTaxHelper.

```mermaid
erDiagram
    users ||--o{ salary_profiles : has
    users ||--o{ income_records : tracks
    users ||--o{ dependents : registers
    users ||--o{ ewa_records : requests
    
    income_records ||--o| tax_calculations : generates

    users {
        uuid id PK "Khóa chính"
        string email "Email đăng nhập"
        string display_name "Tên hiển thị"
        string avatar_url "Link ảnh đại diện"
        timestamp created_at "Ngày tạo"
    }

    salary_profiles {
        uuid id PK "Khóa chính"
        uuid user_id FK "Liên kết người dùng"
        decimal base_salary "Lương cơ bản"
        string region "Vùng lương tối thiểu (I, II, III, IV)"
        int num_dependents "Số NPT mặc định"
        timestamp updated_at "Ngày cập nhật"
    }

    income_records {
        uuid id PK "Khóa chính"
        uuid user_id FK "Liên kết người dùng"
        int month "Tháng"
        int year "Năm"
        decimal base_salary "Lương cơ bản thực tế"
        decimal bonus "Tiền thưởng chịu thuế"
        decimal ot_taxable "OT (phần chịu thuế)"
        decimal ot_exempt "OT (phần miễn thuế)"
        decimal other_income "Thu nhập khác"
    }

    tax_calculations {
        uuid id PK "Khóa chính"
        uuid user_id FK "Liên kết người dùng"
        uuid income_record_id FK "Liên kết thu nhập"
        decimal gross "Tổng Gross"
        decimal insurance_total "Tổng BHXH, YT, TN"
        decimal tax_amount "Thuế TNCN phải nộp"
        decimal net "Tổng Net nhận được"
        timestamp calculated_at "Ngày tính"
    }

    ewa_records {
        uuid id PK "Khóa chính"
        uuid user_id FK "Liên kết người dùng"
        int month "Tháng"
        int year "Năm"
        decimal advance_amount "Số tiền tạm ứng"
        int workdays_worked "Số ngày đã làm"
        int total_workdays "Tổng ngày công tháng"
        string status "Trạng thái (pending, approved, disbursed)"
        timestamp created_at "Ngày yêu cầu"
    }

    dependents {
        uuid id PK "Khóa chính"
        uuid user_id FK "Liên kết người dùng"
        string name "Họ tên NPT"
        string relationship "Mối quan hệ"
        string tax_code "Mã số thuế NPT"
        date registered_date "Ngày bắt đầu tính giảm trừ"
    }
```
