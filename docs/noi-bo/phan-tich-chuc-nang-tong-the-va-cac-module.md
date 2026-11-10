# TÀI LIỆU NỘI BỘ: PHÂN TÍCH CHỨC NĂNG TỔNG THỂ DỰ ÁN VÀ CÁC MODULE NGHIỆP VỤ
**Hệ thống**: VietTaxHelper & ERP Enterprise  
**Phiên bản**: 2.0.0 (Tương thích Microsoft SQL Server 2019 & Luật Thuế/BHXH 2026)  
**Ngày cập nhật**: 20/10/2026  
**Thư mục lưu trữ**: `docs/noi-bo/phan-tich-chuc-nang-tong-the-va-cac-module.md`

---

## MỤC LỤC
1. [Tổng quan Kiến trúc & Nền tảng Kỹ thuật](#1-tổng-quan-kiến-trúc--nền-tảng-kỹ-thuật)
2. [Cơ sở Dữ liệu Microsoft SQL Server 2019](#2-cơ-sở-dữ-liệu-microsoft-sql-server-2019)
3. [Phân tích Chi tiết Từng Module Nghiệp vụ](#3-phân-tích-chi-tiết-từng-module-nghiệp-vụ)
   - [3.1. Module Bảng lương (Payroll Module)](#31-module-bảng-lương-payroll-module)
   - [3.2. Module Chấm công (Smart Attendance Module)](#32-module-chấm-công-smart-attendance-module)
   - [3.3. Module Tạm ứng lương EWA (Earned Wage Access)](#33-module-tạm-ứng-lương-ewa-earned-wage-access)
   - [3.4. Module Tài khoản & Nhân sự Admin (HRM & RBAC)](#34-module-tài-khoản--nhân-sự-admin-hrm--rbac)
   - [3.5. Module Công cụ thuế (Tax Tools Module)](#35-module-công-cụ-thuế-tax-tools-module)
   - [3.6. Module Thông báo (Notification Module)](#36-module-thông-báo-notification-module)
4. [Sơ đồ Luồng Dữ liệu Liên kết giữa các Module](#4-sơ-đồ-luồng-dữ-liệu-liên-kết-giữa-các-module)
5. [Ma trận Phân quyền Truy cập (RBAC Matrix)](#5-ma-trận-phân-quyền-truy-cập-rbac-matrix)

---

## 1. TỔNG QUAN KIẾN TRÚC & NỀN TẢNG KỸ THUẬT

**VietTaxHelper & ERP Enterprise** là giải pháp chuyển đổi số toàn diện tích hợp giữa **Quản trị Nhân sự - Chấm công thông minh (HRM & Smart Attendance)** và **Tính toán Thuế TNCN - Tiền lương Doanh nghiệp (Payroll & Tax Engine)** theo chuẩn Luật Lao động, Luật BHXH và Luật Thuế Việt Nam (hỗ trợ song song cả luật hiện hành và dự thảo sửa đổi 2026).

```
                      ┌───────────────────────────────────────────────┐
                      │    VietTaxHelper & ERP Enterprise Web/App     │
                      └───────────────────────┬───────────────────────┘
                                              │
                    ┌─────────────────────────┴─────────────────────────┐
                    ▼                                                   ▼
       ┌────────────────────────┐                          ┌────────────────────────┐
       │ Mobile-First Nhân viên │                          │   Desktop ERP Portal   │
       │ (Bottom Navigation Bar)│                          │  (Quản trị, Kế toán)   │
       └────────────┬───────────┘                          └────────────┬───────────┘
                    │                                                   │
                    └─────────────────────────┬─────────────────────────┘
                                              ▼
 ┌─────────────────────────────────────────────────────────────────────────────────────────────┐
 │                           HỆ THỐNG CÁC MODULE NGHIỆP VỤ CỐT LÕI                            │
 ├───────────────────┬───────────────────┬───────────────────┬───────────────────┬─────────────┤
 │  1. BẢNG LƯƠNG   │   2. CHẤM CÔNG    │ 3. TẠM ỨNG (EWA)  │ 4. TÀI KHOẢN & NS │ 5. CÔNG CỤ  │
 │  (Payroll Engine) │(Smart Attendance) │(Earned Wage Acc.) │(HRM & RBAC Admin) │    THUẾ     │
 └───────────────────┴───────────────────┴───────────────────┴───────────────────┴─────────────┘
                                              │
                                              ▼
 ┌─────────────────────────────────────────────────────────────────────────────────────────────┐
 │                    CSDL QUAN HỆ MICROSOFT SQL SERVER 2019 (Viettaxhelper)                   │
 │ 11 Bảng tiếng Việt: nhan_vien | phong_ban | cham_cong | nghi_phep | nhat_ky_quet_the        │
 │                    bang_luong | nguoi_phu_thuoc | du_an | phan_hoi | nguoi_dung | lien_he   │
 └─────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Các nguyên tắc kỹ thuật cốt lõi:
1. **Frontend & Backend**: Next.js 16 (Turbopack), React 19, TypeScript Strict (tuân thủ nghiêm ngặt chính sách Zero `any`), Tailwind CSS v4.
2. **Cơ sở dữ liệu**: Microsoft SQL Server 2019 Local (`Viettaxhelper`) kết nối trực tiếp qua Connection Pool Singleton (`src/lib/ket-noi-sqlserver.ts`).
3. **Tính toán Tài chính chính xác**: Bắt buộc 100% phép toán tiền lương, phụ cấp, bảo hiểm và thuế TNCN sử dụng thư viện `decimal.js`, tuyệt đối không dùng số thực dấu phẩy động JavaScript nguyên bản (`+`, `-`, `*`, `/`).
4. **Phân tách trải nghiệm người dùng (UX)**:
   - **Giao diện Nhân viên (`role: EMPLOYEE`)**: Ưu tiên điện thoại di động (Mobile-First) với Bottom Navigation Bar cố định ở cạnh dưới, touch targets tối thiểu 44x44px.
   - **Giao diện Quản trị / Kế toán (`ADMIN / ACCOUNTANT`)**: Bố cục Desktop ERP chuyên nghiệp, cây cơ cấu phòng ban, bảng dữ liệu biểu mẫu cuộn mượt mà, KPI thẻ quỹ lương trực quan.
5. **Bảo mật phân quyền (RBAC)**: Bảo vệ kiểm tra quyền từ Server-side, chống lỗ hổng BOLA/IDOR (Broken Object Level Authorization), nhân viên chỉ truy cập được bảng lương, hồ sơ và phiếu tạm ứng của chính mình.

---

## 2. CƠ SỞ DỮ LIỆU MICROSOFT SQL SERVER 2019

Toàn bộ dữ liệu của hệ thống được lưu trữ trong Database `Viettaxhelper` với 11 bảng được chuẩn hóa tên sang **tiếng Việt không dấu**:

| Tên bảng (SQL Server) | Chức năng nghiệp vụ | Các trường chính |
| :--- | :--- | :--- |
| **`nhan_vien`** | Danh sách nhân viên, thông tin HĐLĐ, chức vụ, lương thỏa thuận, STK ngân hàng | `id`, `employee_code`, `full_name`, `username`, `password`, `email`, `phone`, `role`, `department`, `position`, `base_salary`, `bank_name`, `bank_account_number`, `permissions`, `status` |
| **`phong_ban`** | Cơ cấu phòng ban và sơ đồ tổ chức | `id`, `code`, `name`, `description`, `head_employee_id`, `created_at` |
| **`cham_cong`** | Bản ghi công tháng tổng hợp từ dữ liệu quẹt thẻ | `id`, `employee_id`, `date`, `check_in_time`, `check_out_time`, `work_day`, `ovt_hours`, `late_minutes`, `early_minutes`, `status` |
| **`nhat_ky_quet_the`** | Nhật ký quẹt thẻ thô (Raw punch logs) từ máy chấm công & Kiosk QR | `id`, `employee_id`, `date`, `time`, `punch_type`, `kiosk_id`, `raw_payload`, `created_at` |
| **`nghi_phep`** | Đơn xin nghỉ phép của nhân viên | `id`, `employee_id`, `from_date`, `to_date`, `duration_days`, `leave_type`, `is_paid_leave`, `reason`, `status`, `approved_by` |
| **`bang_luong`** | Lịch sử bảng lương chi tiết và kết quả tính thuế TNCN | `id`, `user_id`, `calculation_direction`, `gross_salary`, `net_salary`, `insurance_amount`, `tax_amount`, `dependents`, `region`, `period`, `note`, `created_at` |
| **`nguoi_phu_thuoc`** | Danh sách người phụ thuộc đăng ký giảm trừ gia cảnh | `id`, `employee_id`, `full_name`, `relationship`, `id_card`, `birth_date`, `tax_code`, `status` |
| **`du_an`** | Danh sách dự án công ty tham gia phân bổ nhân lực | `id`, `code`, `name`, `department_id`, `status`, `budget` |
| **`phan_hoi`** | Ý kiến phản hồi, khiếu nại công hoặc lương từ nhân viên | `id`, `employee_id`, `category`, `title`, `content`, `status`, `created_at` |
| **`nguoi_dung`** | Tài khoản định danh người dùng hệ thống | `id`, `email`, `role`, `full_name`, `created_at` |
| **`lien_he`** | Thông tin danh bạ đối tác và liên hệ doanh nghiệp | `id`, `name`, `company`, `email`, `phone`, `message`, `created_at` |

---

## 3. PHÂN TÍCH CHI TIẾT TỪNG MODULE NGHIỆP VỤ

### 3.1. MODULE BẢNG LƯƠNG (PAYROLL MODULE)

Module Bảng lương là trung tâm xử lý tài chính của doanh nghiệp, thực thi công thức tính lương Gross sang Net và Net sang Gross tự động dựa trên ngày công chấm công và các khoản trích nộp bắt buộc.

```
       [Bảng chấm công tháng]                [Đơn tạm ứng EWA đã duyệt]
       (Ngày công, OT thường/nghỉ/lễ)         (Khấu trừ kỳ 1 hoặc kỳ 2)
                 │                                      │
                 ▼                                      ▼
┌───────────────────────────────────────────────────────────────────────────┐
│              ĐỘNG CƠ TÍNH LƯƠNG & THUẾ TNCN (Decimal.js)                  │
│                                                                           │
│ 1. Lương Gross = Lương ngày công + Phụ cấp chịu/miễn thuế + Lương OT      │
│ 2. Bảo hiểm NLĐ (10.5%) = BHXH (8%) + BHYT (1.5%) + BHTN (1%) [Có áp trần]│
│ 3. Thu nhập tính thuế = Thu nhập chịu thuế - Bảo hiểm NLĐ - Giảm trừ gia cảnh│
│ 4. Thuế TNCN = Áp biểu luỹ tiến từng phần 7 bậc (hoặc 5 bậc đề xuất)       │
│ 5. Lương NET = Gross - Bảo hiểm NLĐ - Thuế TNCN                           │
│ 6. THỰC LĨNH = Lương NET - Khấu trừ Tạm ứng EWA                           │
└─────────────────────────────────────┬─────────────────────────────────────┘
                                      ▼
                        [Lưu SQL Server: bang_luong]
                        [Gửi Email Phiếu Lương / Xuất Excel]
```

#### Các thành phần và thuật toán chính:
1. **Tạo bảng lương tự động từ dữ liệu chấm công (`/api/bang-luong/tao-tu-cham-cong`)**:
   - Quét dữ liệu từ bảng SQL Server `cham_cong` trong tháng cần chốt.
   - Tính toán đơn giá lương giờ chuẩn: `hourlyRate = baseSalary / (standardWorkDays * 8)`.
   - **Bóc tách Overtime (OT) theo quy định thuế TNCN**:
     * **OT Ngày thường (150%)**: 100% tính vào thu nhập chịu thuế, 50% chênh lệch được miễn thuế TNCN.
     * **OT Cuối tuần (200%)**: 100% tính vào thu nhập chịu thuế, 100% chênh lệch được miễn thuế TNCN.
     * **OT Ngày lễ, Tết (300%)**: 100% tính vào thu nhập chịu thuế, 200% chênh lệch được miễn thuế TNCN.
2. **Khấu trừ bảo hiểm xã hội bắt buộc theo trần pháp lý**:
   - Mức trần đóng BHXH & BHYT (20 lần lương cơ sở): Hiện hành 2.340.000đ × 20 = **46.800.000đ**; Dự kiến H2_2026: 2.530.000đ × 20 = **50.600.000đ**.
   - Mức trần đóng BHTN (20 lần lương tối thiểu vùng): Vùng I: 5.310.000đ × 20 = **106.200.000đ**; Vùng II: 94.600.000đ; Vùng III: 82.800.000đ; Vùng IV: 74.000.000đ.
   - Tỷ lệ người lao động đóng: 8% BHXH + 1.5% BHYT + 1% BHTN = **10.5%**.
   - Tỷ lệ người sử dụng lao động đóng: 17.5% BHXH + 3% BHYT + 1% BHTN + 0.5% BHTNLĐ = **22%**.
3. **Tích hợp tự động khấu trừ tạm ứng lương (EWA)**:
   - Tự động đối soát bảng tạm ứng lương trong tháng mang trạng thái `approved` hoặc `disbursed`.
   - Hỗ trợ khấu trừ 100% trong tháng hoặc chia đôi 50% trong 2 tháng liên tiếp.
4. **Chi trả, xuất báo cáo & gửi email phiếu lương**:
   - Lưu trữ toàn bộ kết quả vào bảng SQL Server `bang_luong`.
   - Xuất bảng thanh toán lương chuẩn kế toán định dạng Excel thông qua `exceljs`.
   - Phát hành phiếu lương điện tử định dạng HTML gửi về hòm thư của từng nhân viên qua `dich-vu-email.ts`.

---

### 3.2. MODULE CHẤM CÔNG (SMART ATTENDANCE MODULE)

Module Chấm công cung cấp giải pháp ghi nhận thời gian làm việc đa phương thức, tự động phân ca và chống gian lận điểm danh.

```
       [Kiosk màn hình công ty]                  [Điện thoại Nhân viên]
      (Tạo Dynamic QR mỗi 5 giây)               (Camera quét QR qua PWA/Web)
                 │                                         │
                 │   HMAC-SHA256 Token (TTL 10s)           │
                 └───────────────────┬─────────────────────┘
                                     ▼
                     ┌───────────────────────────────┐
                     │ API Xác thực & Chống Replay   │
                     │  (/api/cham-cong/quet-qr)     │
                     └───────────────┬───────────────┘
                                     ▼
                     ┌───────────────────────────────┐
                     │ Bóc tách ca làm (ShiftEngine) │
                     │ Tính đi muộn / về sớm / OT     │
                     └───────────────┬───────────────┘
                                     ▼
               [SQL Server: nhat_ky_quet_the & cham_cong]
```

#### Các thành phần và thuật toán chính:
1. **Điểm danh qua Dynamic QR Kiosk bảo mật cao (`dich-vu-cham-cong-qr.ts`)**:
   - Kiosk tại công ty liên tục tạo mã QR mới sau mỗi **5 giây** (`QR_REFRESH_INTERVAL_MS = 5000`).
   - Token mã hóa chứa: `kioskId`, `timestamp`, `nonce` ngẫu nhiên và chữ ký mật mã `HMAC-SHA256`.
   - **Chống chấm công hộ tuyệt đối**: Thời hạn sống token tối đa **10 giây** (`QR_EXPIRY_MS = 10000`), vô hiệu hóa hoàn toàn hành vi chụp màn hình mã QR gửi cho người khác chấm công hộ (Replay Attack).
2. **Bộ nhận diện ca làm việc thông minh (`dich-vu-phan-ca-lam-viec.ts`)**:
   - Tương thích chuẩn hệ thống Wise Eye / TAS-ERP.
   - Tự động nhận diện ca hành chính, ca sáng, ca chiều, ca đêm, ca gãy dựa trên lượt quẹt đầu và cuối trong ngày.
   - Dung sai giờ giấc: Hỗ trợ cấu hình số phút cho phép đi muộn / về sớm (`allowLateMinutes`, `allowEarlyMinutes`).
   - Tự động ghi nhận giờ làm thêm giờ ngoài ca làm việc chuẩn (`otStartTimeAfterShift`).
3. **Quản lý Nghỉ phép & Điều chỉnh công**:
   - Đơn xin nghỉ phép (`/don-xin-nghi`): Tự động phân loại nghỉ phép năm có lương (`is_paid_leave = true`) để bảo lưu ngày công tính lương.
   - Đơn giải trình / bổ sung công (`AttendanceAdjustmentRequest`): Xử lý các trường hợp quên quẹt thẻ hoặc đi công tác ngoại tỉnh.
4. **Bảng điều khiển ERP Chấm công**:
   - Cây cơ cấu nhân sự trực quan (`cay-nhan-vien-cham-cong.tsx`) hỗ trợ lọc theo phòng ban, lọc nhanh trạng thái có mặt, đi muộn, vắng mặt.
   - Bảng ma trận chấm công cả tháng với mã màu chuẩn mực: Xanh lá (Đủ công), Vàng/Cam (Đi muộn/Về sớm), Đỏ (Vắng không phép), Tím (Tăng ca OT).

---

### 3.3. MODULE TẠM ỨNG LƯƠNG (EARNED WAGE ACCESS - EWA)

Module Tạm ứng lương EWA là tính năng phúc lợi số hiện đại, cho phép nhân viên tiếp cận sớm thu nhập đã kiếm được tương ứng với ngày công thực tế đã làm mà không phải đợi đến ngày trả lương định kỳ.

```
       [Nhân viên tạo yêu cầu]
         (Dựa trên số công đã tích lũy)
                   │
                   ▼
       [Hệ thống kiểm tra Hạn mức EWA]
         (Tối đa 70% số tiền lương đã tích lũy: max_advance_limit)
                   │
                   ▼
       [Trưởng phòng / Kế toán duyệt Đơn]
         (Trạng thái: PENDING -> APPROVED)
                   │
                   ▼
       [Kế toán bấm Giải ngân (Disburse)]
         ├── Tạo Mã giao dịch định danh: EWA-YYYYMMDD-NVxxx
         ├── Gửi Email xác nhận kèm thông tin STK Ngân hàng
         └── Tự động lập lịch trừ vào Bảng lương tháng (1 kỳ hoặc 2 kỳ)
```

#### Các thành phần và thuật toán chính:
1. **Kiểm soát hạn mức tạm ứng an toàn**:
   - Tính lương tích lũy theo thời gian thực: `accrued_salary = (baseSalary / 26) * actualWorkDays`.
   - Giới hạn trần tạm ứng tối đa **70%** lương tích lũy (`max_advance_limit = accrued_salary * 0.7`) nhằm bảo vệ an toàn tài chính cho nhân viên.
2. **Quy trình luân chuyển trạng thái chặt chẽ**:
   - `pending` (Chờ duyệt) $\rightarrow$ `approved` (Đã duyệt) $\rightarrow$ `disbursed` (Đã giải ngân) $\rightarrow$ `rejected` (Từ chối).
   - Mọi thao tác đổi trạng thái đều được lưu vết chi tiết trong nhật ký kiểm toán (`audit_logs`) gồm người duyệt, thời gian và ghi chú.
3. **Mã giao dịch tài chính chuẩn hóa**:
   - Mỗi lệnh giải ngân phát sinh một mã giao dịch duy nhất (ví dụ: `EWA-20261004-NV004`).
4. **Gửi Email thông báo giải ngân tự động**:
   - Khi trạng thái chuyển sang `disbursed`, hệ thống gửi email HTML thông báo trực tiếp đến nhân viên: Số tiền giải ngân, phí giao dịch (công ty đài thọ), thông tin số tài khoản ngân hàng nhận tiền.
5. **Cơ chế hoàn ứng linh hoạt (Recovery Period)**:
   - Nhân viên lựa chọn: Khấu trừ 100% trong kỳ lương tháng này (`current_month`) hoặc chia đều khấu trừ trong 2 kỳ lương liên tiếp (`two_months`).

---

### 3.4. MODULE TÀI KHOẢN & NHÂN SỰ ADMIN (HRM & RBAC)

Module Quản trị Nhân sự quản lý toàn diện hồ sơ người lao động, cơ cấu tổ chức phòng ban và phân quyền truy cập hệ thống.

```
                         [SUPER_ADMIN / ADMIN]
                                   │
       ┌───────────────────────────┴───────────────────────────┐
       ▼                                                       ▼
[Cơ cấu Phòng ban: phong_ban]                        [Hồ sơ Nhân sự: nhan_vien]
- Mã phòng (KT-TECH, KT-FIN...)                     - Thông tin cá nhân & CCCD
- Tên phòng, Mô tả chức năng                        - Lương cơ bản theo HĐLĐ
- Bổ nhiệm Trưởng phòng (Head)                      - Tỷ lệ phụ cấp & Trách nhiệm
- Điều chuyển nhân sự giữa các phòng                - Thông tin STK Ngân hàng nhận lương
                                                    - Vai trò & Quyền hạn (RBAC)
```

#### Các thành phần và chức năng chính:
1. **Tách biệt tài khoản Super Admin kỹ thuật và Nhân viên lao động**:
   - Tài khoản `SUPER_ADMIN` chỉ phục vụ cấu hình hệ thống, quản lý tài khoản và bảo mật, tự động được loại trừ khỏi danh sách lao động, bảng chấm công và bảng thanh toán lương.
2. **Quản trị hồ sơ nhân sự (`nhan_vien`)**:
   - Thông tin cá nhân, chức danh, phòng ban trực thuộc, số điện thoại, email, CCCD.
   - Mức lương hợp đồng thỏa thuận (`base_salary`), số người phụ thuộc đăng ký giảm trừ.
   - Thông tin tài khoản ngân hàng phục vụ chi trả lương và tạm ứng EWA.
   - Trạng thái công tác: `active` (Đang làm việc), `inactive` (Đã nghỉ việc), `locked` (Khóa tài khoản).
3. **Quản trị cơ cấu tổ chức & phòng ban (`phong_ban`)**:
   - Thiết lập mã phòng, tên phòng, mô tả chức năng, phân bổ nhân sự và chỉ định Trưởng phòng (`head_employee_id`).
   - Hỗ trợ điều chuyển nhân sự giữa các phòng ban mà không làm đứt đoạn dữ liệu chấm công và bảng lương lịch sử.
4. **Hệ thống phân quyền truy cập Server-Side RBAC**:
   - `SUPER_ADMIN`: Quản trị toàn hệ thống, cấu hình cơ sở dữ liệu.
   - `ADMIN`: Quản lý hồ sơ nhân viên, phê duyệt chấm công, duyệt đơn tạm ứng EWA.
   - `ACCOUNTANT`: Chốt kỳ công, xuất bảng lương kế toán, thực hiện giải ngân tạm ứng EWA.
   - `DEPARTMENT_HEAD`: Xem bảng công và duyệt nghỉ phép cho nhân viên thuộc phòng mình quản lý.
   - `EMPLOYEE`: Chấm công QR, xem phiếu lương cá nhân, gửi đơn xin nghỉ, yêu cầu tạm ứng lương.

---

### 3.5. MODULE CÔNG CỤ THUẾ (TAX TOOLS MODULE)

Module Công cụ thuế cung cấp các thuật toán tính toán, phân tích và tối ưu hóa nghĩa vụ thuế Thu nhập cá nhân cho người lao động và doanh nghiệp theo chuẩn luật Việt Nam.

```
┌───────────────────────────────────────────────────────────────────────────┐
│                           CÔNG CỤ THUẾ CHUYÊN SÂU                         │
├─────────────────────────────┬─────────────────────────────────────────────┤
│   Tính Thuế Thu Nhập Cá Nhân│ So sánh Song Song 2 Khung Chính Sách Thuế:   │
│   (Gross ⇄ Net 2 chiều)     │ • Hiện hành (NQ 954): 11tr / 4.4tr (7 bậc)  │
│                             │ • Đề xuất 2026: 15.5tr / 6.2tr (5 bậc)      │
├─────────────────────────────┼─────────────────────────────────────────────┤
│   Tối Ưu Hóa Chi Phí Thuế   │ Khuyến nghị cơ cấu phụ cấp miễn thuế:       │
│   (dong-co-toi-uu-thue.ts)  │ • Ăn trưa, Điện thoại, Trang phục, Xăng xe │
│                             │ • Tiết kiệm thuế cho NLĐ & chi phí cho DN   │
├─────────────────────────────┼─────────────────────────────────────────────┤
│   Thuế Vãng Lai 10%         │ Khấu trừ thuế với hợp đồng dịch vụ / CTV    │
│   (/thue-vang-lai)          │ từ 2.000.000đ trở lên theo Thông tư 111     │
├─────────────────────────────┼─────────────────────────────────────────────┤
│   Tra Cứu Văn Bản Luật      │ Thư viện luật thuế, Luật BHXH 2024, hướng   │
│   (/thong-tin-luat-thue)    │ dẫn đăng ký Người phụ thuộc & Quyết toán    │
└─────────────────────────────┴─────────────────────────────────────────────┘
```

#### Các thành phần và thuật toán chính:
1. **Quy đổi Gross $\leftrightarrow$ Net 2 chiều (`/tinh-thue-tncn`)**:
   - **Gross sang Net**: Bóc tách chính xác BHXH (8%), BHYT (1.5%), BHTN (1%), các khoản giảm trừ bản thân & người phụ thuộc, sau đó áp biểu thuế lũy tiến từng phần.
   - **Net sang Gross**: Thuật toán quy đổi ngược từ số tiền thực lĩnh về mức lương gộp hợp đồng.
2. **So sánh song song 2 khung chính sách thuế**:
   - **Chính sách hiện hành (Nghị quyết 954/2020/UBTVQH14)**: Giảm trừ bản thân 11 triệu/tháng, người phụ thuộc 4.4 triệu/tháng; Biểu thuế luỹ tiến 7 bậc (5%, 10%, 15%, 20%, 25%, 30%, 35%).
   - **Dự thảo cải cách Luật Thuế TNCN (Dự kiến áp dụng 2026)**: Giảm trừ bản thân 15.5 triệu/tháng, người phụ thuộc 6.2 triệu/tháng; Biểu thuế rút gọn 5 bậc (5%, 10%, 20%, 30%, 35%).
3. **Động cơ Tối ưu hóa Thuế (`dong-co-toi-uu-thue.ts`)**:
   - Đưa ra khuyến nghị cơ cấu gói thu nhập thông qua các khoản phụ cấp không chịu thuế hợp lệ theo quy định: Tiền ăn giữa ca (tối đa 730k/tháng), tiền trang phục (5tr/năm), tiền điện thoại, xăng xe, làm thêm giờ ban đêm.
4. **Tính thuế Thu nhập vãng lai (`/thue-vang-lai`)**:
   - Tự động tính khấu trừ thuế 10% đối với hợp đồng dịch vụ, lao động thời vụ có mức chi trả từ 2.000.000đ/lần trở lên theo Thông tư 111/2013/TT-BTC.
   - Hướng dẫn điều kiện áp dụng Bản cam kết thu nhập mẫu 08/CK-TNCN.

---

### 3.6. MODULE THÔNG BÁO (NOTIFICATION MODULE)

Module Thông báo đóng vai trò bảng tin truyền thông nội bộ chính thức của doanh nghiệp, giúp truyền tải thông điệp quản trị đến toàn thể nhân viên một cách kịp thời và tập trung.

```
       [Admin / Ban Giám Đốc đăng Thông báo]
         (Tiêu đề, Nội dung, Danh mục, Mức độ ưu tiên, Phòng ban đích)
                         │
                         ▼
       [Lưu trữ tập trung: company-data.json / SQL Server]
                         │
         ┌───────────────┴───────────────┐
         ▼                               ▼
[Desktop ERP Portal: /thong-bao]  [Mobile PWA App Nhân viên]
- Ghim tin khẩn lên đầu trang    - Hiển thị Badge thông báo mới
- Lọc theo danh mục Sự kiện/Chính- Thông báo lịch nghỉ, teambuilding,
  sách/Khẩn cấp                    thay đổi giờ làm việc
```

#### Các thành phần và chức năng chính:
1. **Phân loại danh mục thông báo (`category`)**:
   - `EVENT`: Thông báo sự kiện công ty, sinh nhật, du lịch, Team Building thường niên.
   - `IMPORTANT`: Thông báo khẩn cấp, bảo trì hệ thống máy chủ, nghỉ đột xuất.
   - `POLICY`: Thông báo quy chế nhân sự, thang bảng lương, điều chỉnh mức đóng BHXH.
   - `GENERAL`: Thông báo hành chính thông thường.
2. **Phân cấp mức độ ưu tiên (`priority`)**:
   - `URGENT` (Khẩn cấp - hiển thị viền đỏ và badge báo động cao nhất), `HIGH` (Quan trọng), `NORMAL` (Thông thường).
3. **Tính năng Ghim tin quan trọng (`is_pinned`)**:
   - Ghim các thông báo trọng tâm lên vị trí đầu tiên của bảng tin.
4. **Định hướng phòng ban đích (`target_department`)**:
   - Gửi thông báo cho toàn thể công ty (`ALL`) hoặc chỉ định riêng cho từng phòng ban cụ thể (ví dụ: chỉ gửi cho `Phòng Kỹ Thuật` hoặc `Phòng Kế Toán`).
5. **Đồng bộ đa nền tảng**:
   - Hiển thị song song trên Desktop ERP Portal và Tab Thông báo trên thanh điều hướng chân trang (Bottom Navigation) của ứng dụng di động.

---

## 4. SƠ ĐỒ LUỒNG DỮ LIỆU LIÊN KẾT GIỮA CÁC MODULE

```mermaid
flowchart TD
    subgraph MODULE_NHAN_SU["4. MODULE NHÂN SỰ & QUẢN TRỊ"]
        NV["nhan_vien (Hồ sơ NV, Lương cơ bản, STK)"]
        PB["phong_ban (Cơ cấu tổ chức)"]
        NV -->|Thuộc về| PB
    end

    subgraph MODULE_CHAM_CONG["2. MODULE CHẤM CÔNG"]
        QR["Quét QR Kiosk Dynamic (HMAC-SHA256)"]
        LOGS["nhat_ky_quet_the (Raw Punch Logs)"]
        SHIFT["Động cơ phân ca & OT (Shift Resolver)"]
        CC["cham_cong (Ngày công, Phép, Giờ OT)"]
        LEAVE["nghi_phep (Đơn nghỉ phép)"]
        
        QR --> LOGS
        LOGS --> SHIFT
        LEAVE --> SHIFT
        SHIFT --> CC
    end

    subgraph MODULE_EWA["3. MODULE TẠM ỨNG LƯƠNG (EWA)"]
        EWA_REQ["Yêu cầu tạm ứng lương"]
        EWA_LIMIT["Kiểm tra hạn mức: 70% công tích lũy"]
        EWA_APPROVE["Duyệt & Giải ngân (Disbursed)"]
        EMAIL["Gửi Email thông báo & Mã GD"]
        
        CC -->|Công thực tế tích lũy| EWA_LIMIT
        EWA_REQ --> EWA_LIMIT
        EWA_LIMIT --> EWA_APPROVE
        EWA_APPROVE --> EMAIL
    end

    subgraph MODULE_THUE_LUONG["1 & 5. MODULE BẢNG LƯƠNG & THUẾ TNCN"]
        TAX_ENG["Động cơ tính thuế TNCN (7 bậc / 5 bậc)"]
        INS_ENG["Tính bảo hiểm bắt buộc (Có áp trần)"]
        PAYROLL["bang_luong (Gross - BH - Thuế - EWA = Thực lĩnh)"]
        EXCEL["Xuất Excel Kế toán & Phiếu lương điện tử"]
        
        CC -->|Dữ liệu ngày công & OT| PAYROLL
        NV -->|Lương cơ bản & Người phụ thuộc| PAYROLL
        TAX_ENG --> PAYROLL
        INS_ENG --> PAYROLL
        EWA_APPROVE -->|Khấu trừ tạm ứng| PAYROLL
        PAYROLL --> EXCEL
    end

    subgraph MODULE_THONG_BAO["6. MODULE THÔNG BÁO"]
        ANN["Bảng tin nội bộ (Ghim tin, Cảnh báo khẩn, Mobile Tab)"]
    end

    NV -.->|Thông báo chính sách & Lương| ANN
```

---

## 5. MA TRẬN PHÂN QUYỀN TRUY CẬP (RBAC MATRIX)

| Chức năng nghiệp vụ | `SUPER_ADMIN` | `ADMIN` | `ACCOUNTANT` | `DEPARTMENT_HEAD` | `EMPLOYEE` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Quản trị người dùng & Cấu hình CSDL** | Toàn quyền | Không | Không | Không | Không |
| **Thêm, sửa, xóa Hồ sơ Nhân viên** | Có | Có | Xem danh sách | Xem phòng mình | Xem của mình |
| **Quản lý Cơ cấu Phòng ban** | Có | Có | Xem | Xem | Xem |
| **Chấm công QR (Điểm danh cá nhân)** | Không | Không | Không | Có | Có |
| **Quản lý Kiosk Chấm công QR** | Có | Có | Không | Không | Không |
| **Xem Bảng chấm công toàn công ty** | Có | Có | Có | Phòng mình | Cá nhân |
| **Phê duyệt Đơn nghỉ phép & Bổ sung công** | Có | Có | Không | Phòng mình | Chỉ tạo đơn |
| **Tạo yêu cầu Tạm ứng lương (EWA)** | Không | Không | Không | Có | Có |
| **Phê duyệt Đơn Tạm ứng lương** | Có | Có | Có | Phòng mình | Không |
| **Thực hiện Giải ngân Tạm ứng EWA** | Có | Có | Có | Không | Không |
| **Tạo Bảng lương tự động từ Chấm công** | Có | Có | Có | Không | Không |
| **Xem Phiếu lương cá nhân** | Không | Không | Không | Có | Có |
| **Xuất Excel Bảng lương Kế toán** | Có | Có | Có | Không | Không |
| **Đăng Thông báo Nội bộ công ty** | Có | Có | Có | Phòng mình | Chỉ đọc |

---
*Tài liệu được khởi tạo và lưu trữ tự động trong hệ thống quản lý tri thức nội bộ của dự án VietTaxHelper & ERP Enterprise.*
