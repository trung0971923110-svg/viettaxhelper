# Từ điển Dữ liệu (Data Dictionary)

Bảng từ điển dữ liệu chi tiết cho các thực thể trong cơ sở dữ liệu VietTaxHelper.

## 1. Bảng `users` (Người dùng)

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY | Khóa chính, định danh duy nhất của người dùng (từ Supabase Auth) |
| `email` | VARCHAR(255) | UNIQUE, NOT NULL | Địa chỉ email đăng nhập của người dùng |
| `display_name` | VARCHAR(255) | NULL | Tên hiển thị đầy đủ của người dùng |
| `avatar_url` | TEXT | NULL | Đường dẫn URL đến ảnh đại diện |
| `created_at` | TIMESTAMP | DEFAULT NOW() | Thời điểm tạo tài khoản |

## 2. Bảng `salary_profiles` (Hồ sơ lương mặc định)

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY | Khóa chính |
| `user_id` | UUID | FOREIGN KEY (users.id) | Người dùng sở hữu cấu hình này |
| `base_salary` | DECIMAL(15,2)| DEFAULT 0 | Mức lương cơ bản (mức lương thỏa thuận) |
| `region` | VARCHAR(10) | NOT NULL | Vùng lương tối thiểu (Vùng I, II, III, IV) |
| `num_dependents` | INT | DEFAULT 0 | Số lượng người phụ thuộc mặc định |
| `updated_at` | TIMESTAMP | DEFAULT NOW() | Lần cập nhật cuối cùng |

## 3. Bảng `income_records` (Nhật ký thu nhập)

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY | Khóa chính |
| `user_id` | UUID | FOREIGN KEY (users.id) | Người dùng sở hữu bản ghi |
| `month` | INT | CHECK (1-12) | Tháng của kỳ lương |
| `year` | INT | NOT NULL | Năm của kỳ lương |
| `base_salary` | DECIMAL(15,2)| DEFAULT 0 | Lương cơ bản nhận được trong tháng |
| `bonus` | DECIMAL(15,2)| DEFAULT 0 | Các khoản thưởng (thuộc diện chịu thuế) |
| `ot_taxable` | DECIMAL(15,2)| DEFAULT 0 | Tiền làm thêm giờ (phần tính bằng lương ngày thường - chịu thuế) |
| `ot_exempt` | DECIMAL(15,2)| DEFAULT 0 | Tiền làm thêm giờ (phần phụ trội - miễn thuế) |
| `other_income` | DECIMAL(15,2)| DEFAULT 0 | Các khoản phụ cấp, thu nhập khác |

## 4. Bảng `tax_calculations` (Kết quả tính thuế)

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY | Khóa chính |
| `user_id` | UUID | FOREIGN KEY (users.id) | Người dùng thực hiện tính toán |
| `income_record_id`| UUID | FOREIGN KEY(income_records.id)| Liên kết với bản ghi thu nhập nếu có |
| `gross` | DECIMAL(15,2)| NOT NULL | Tổng thu nhập Gross |
| `insurance_total` | DECIMAL(15,2)| NOT NULL | Tổng tiền đóng các loại bảo hiểm bắt buộc |
| `tax_amount` | DECIMAL(15,2)| NOT NULL | Tiền thuế TNCN phải nộp |
| `net` | DECIMAL(15,2)| NOT NULL | Số tiền Net nhận được |
| `calculated_at` | TIMESTAMP | DEFAULT NOW() | Thời điểm thực hiện tính toán |

## 5. Bảng `ewa_records` (Lịch sử ứng lương EWA)

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY | Khóa chính |
| `user_id` | UUID | FOREIGN KEY (users.id) | Người dùng yêu cầu tạm ứng |
| `month` | INT | CHECK (1-12) | Tháng yêu cầu ứng |
| `year` | INT | NOT NULL | Năm yêu cầu ứng |
| `advance_amount` | DECIMAL(15,2)| NOT NULL | Số tiền xin tạm ứng |
| `workdays_worked` | DECIMAL(5,2) | NOT NULL | Số công đã hoàn thành tại thời điểm ứng |
| `total_workdays` | DECIMAL(5,2) | NOT NULL | Tổng số công tiêu chuẩn của tháng |
| `status` | VARCHAR(50) | DEFAULT 'pending' | Trạng thái: pending, approved, disbursed |
| `created_at` | TIMESTAMP | DEFAULT NOW() | Ngày tạo yêu cầu |

## 6. Bảng `dependents` (Danh sách Người phụ thuộc)

| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY | Khóa chính |
| `user_id` | UUID | FOREIGN KEY (users.id) | Người dùng đăng ký NPT |
| `name` | VARCHAR(255) | NOT NULL | Họ và tên người phụ thuộc |
| `relationship` | VARCHAR(100) | NOT NULL | Mối quan hệ (Con, Cha Mẹ, Vợ/Chồng) |
| `tax_code` | VARCHAR(50) | NULL | Mã số thuế của người phụ thuộc |
| `registered_date` | DATE | NOT NULL | Ngày bắt đầu được tính giảm trừ thuế |
