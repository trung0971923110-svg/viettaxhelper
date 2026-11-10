# TÀI LIỆU CHI TIẾT: MODULE TẠM ỨNG LƯƠNG (EARNED WAGE ACCESS - EWA)
**Hệ thống**: VietTaxHelper & ERP Enterprise  
**Thư mục lưu trữ**: `docs/noi-bo/module-tam-ung-luong-ewa.md`  
**Phiên bản**: 2.0.0  
**Ngày cập nhật**: 20/10/2026  

---

## 1. GIỚI THIỆU & MỤC TIÊU NGHIỆP VỤ

Module Tạm ứng lương linh hoạt **EWA (Earned Wage Access)** là giải pháp phúc lợi tài chính số tiên tiến cho người lao động. Thay vì phải chờ đợi đến ngày lĩnh lương cố định vào cuối tháng hoặc ngày 5-10 hàng tháng, nhân viên có quyền tiếp cận sớm một phần tiền lương đã tạo ra dựa trên **số ngày công thực tế đã làm việc và tích lũy trong tháng**.

### Mục tiêu cốt lõi:
- **Hỗ trợ khẩn cấp cho người lao động**: Giúp nhân viên chủ động chi trả các chi phí đột xuất (y tế, sinh hoạt, học phí gia đình) mà không cần phải đi vay lãi bên ngoài.
- **Kiểm soát rủi ro tài chính cho doanh nghiệp**: Áp dụng thuật toán khống chế trần hạn mức tự động tối đa **70%** tiền lương tích lũy, bảo đảm nhân viên không bao giờ bị âm lương khi nhận tiền kỳ cuối.
- **Minh bạch quy trình & Tự động đối soát**: Từng thao tác phê duyệt, giải ngân đều có mã giao dịch chuẩn ngân hàng (`EWA-YYYYMMDD-NVxxx`), gửi email xác nhận tức thì và tự động trích nộp trừ vào Bảng lương tháng.

---

## 2. KIẾN TRÚC MÃ NGUỒN & CÁC THÀNH PHẦN LIÊN QUAN

### 2.1. File mã nguồn xử lý & API:
- **API Danh sách & Tạo yêu cầu tạm ứng**: [`src/app/api/tam-ung/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/tam-ung/route.ts)
- **API Chi tiết, Duyệt & Giải ngân đơn EWA**: [`src/app/api/tam-ung/[id]/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/tam-ung/%5Bid%5D/route.ts)
- **Dịch vụ nghiệp vụ Tạm ứng**: [`src/lib/dich-vu/dich-vu-nhan-vien.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/dich-vu/dich-vu-nhan-vien.ts) (các hàm `getSalaryAdvances`, `createSalaryAdvance`, `updateSalaryAdvanceFull`)
- **Dịch vụ Email thông báo giải ngân**: [`src/lib/dich-vu/dich-vu-email.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/dich-vu/dich-vu-email.ts) (hàm `sendPaymentDisbursementEmail`, `generateTransactionCode`)

### 2.2. Giao diện người dùng (UI):
- **Trang Quản trị & Yêu cầu Tạm ứng**: [`src/app/tam-ung-luong/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/tam-ung-luong/page.tsx)
- **Hộp thoại yêu cầu tạm ứng trên ứng dụng di động**: Tích hợp trong Tab "Tạm ứng EWA" của Bottom Navigation Bar.

---

## 3. CẤU TRÚC DỮ LIỆU ĐƠN TẠM ỨNG (DATA MODEL)

Một bản ghi tạm ứng EWA (`SalaryAdvanceRequest`) bao gồm đầy đủ thông tin định danh, tài chính, kiểm toán và thanh toán:

```typescript
export interface SalaryAdvanceRequest {
  id: string;                     // Mã định danh đơn (ví dụ: ewa-004)
  employee_id: string;            // Khóa ngoại liên kết bảng nhan_vien
  employee_name: string;          // Họ tên nhân viên
  employee_code: string;          // Mã nhân sự (NV004, NV001...)
  department: string;             // Phòng ban
  month: string;                  // Kỳ lương tạm ứng (YYYY-MM)
  
  // Dữ liệu tính toán hạn mức tự động
  accrued_days: number;           // Số ngày công thực tế đã đi làm trong tháng
  accrued_salary: number;         // Lương tích lũy tương ứng số công đã làm
  max_advance_limit: number;      // Trần tối đa được ứng (70% accrued_salary)
  
  // Dữ liệu yêu cầu tài chính
  advance_amount: number;         // Số tiền nhân viên xin ứng
  approved_amount?: number;       // Số tiền được Quản lý/Kế toán phê duyệt
  reason: string;                 // Lý do tạm ứng (Viện phí, sinh hoạt phí...)
  
  // Trạng thái & Quy trình
  status: "pending" | "approved" | "disbursed" | "rejected";
  recovery_period?: "current_month" | "two_months"; // Kỳ hoàn ứng (1 tháng hay chia đôi 2 tháng)
  fee_amount?: number;            // Phí xử lý giao dịch (thường 0đ do DN tài trợ)
  fee_payer?: "company" | "employee";
  net_disbursed_amount?: number;  // Số tiền thực chuyển vào tài khoản nhân viên
  
  // Kiểm toán & Chứng từ
  audit_logs?: SalaryAdvanceAuditLog[];
  approved_by?: string;           // Người duyệt đơn
  reviewed_at?: string;           // Thời điểm duyệt đơn
  transaction_code?: string;      // Mã giao dịch ngân hàng (EWA-YYYYMMDD-NVxxx)
  created_at: string;
}
```

---

## 4. THUẬT TOÁN KIỂM SOÁT HẠN MỨC AN TOÀN

Để ngăn ngừa rủi ro nhân viên ứng quá nhiều tiền dẫn đến âm lương vào ngày chốt kỳ, hệ thống áp dụng công thức khống chế trần tự động:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                   CÔNG THỨC KIỂM TRA HẠN MỨC EWA TỰ ĐỘNG                    │
│                                                                             │
│  [1. Ngày công tích lũy]   ──>  Quét từ bảng cham_cong đến thời điểm hiện tại│
│                                                                             │
│  [2. Lương tích lũy]       ──>  accrued_salary = (baseSalary / 26) * workDays│
│                                                                             │
│  [3. Hạn mức trần tối đa]  ──>  max_advance_limit = accrued_salary * 70%    │
│                                                                             │
│  [4. Thẩm định số tiền xin] ──>  advance_amount <= max_advance_limit        │
└─────────────────────────────────────────────────────────────────────────────┘
```

1. **Tính ngày công tích lũy (`accrued_days`)**:
   Hệ thống truy vấn bảng `cham_cong` từ ngày 1 đầu tháng đến ngày hiện tại để xác định chính xác số công nhân viên đã làm.
2. **Tính lương tích lũy (`accrued_salary`)**:
   $$\text{accrued\_salary} = \left(\frac{\text{base\_salary}}{26}\right) \times \text{accrued\_days}$$
3. **Trần hạn mức tạm ứng tối đa (`max_advance_limit`)**:
   $$\text{max\_advance\_limit} = \text{accrued\_salary} \times 70\%$$
4. **Quy tắc chặn đầu vào (Validation)**:
   - Nếu `advance_amount > max_advance_limit`: Hệ thống cảnh báo đỏ và ngăn không cho tạo đơn, đồng thời gợi ý mức tiền tối đa được phép ứng.
   - Số tiền tạm ứng tối thiểu: 500.000 đ.

---

## 5. QUY TRÌNH DUYỆT & GIẢI NGÂN (STATE MACHINE)

Quy trình luân chuyển trạng thái của một đơn tạm ứng EWA diễn ra qua 4 bước khép kín:

```
  [1. PENDING] ──(Trưởng phòng/Admin duyệt)──> [2. APPROVED]
       │                                             │
       │                                             ▼
(Từ chối lý do)                         (Kế toán bấm Giải ngân)
       │                                             │
       ▼                                             ▼
  [4. REJECTED]                                [3. DISBURSED]
                                               ├── Sinh mã EWA-20261004-NVxxx
                                               ├── Gửi Email xác nhận
                                               └── Đưa vào khấu trừ Bảng lương
```

### Bước 1: Nhân viên gửi đơn (`PENDING`)
Nhân viên chọn số tiền muốn ứng, chọn hình thức hoàn ứng (trừ trong tháng này hoặc chia đều 2 tháng) và nêu rõ lý do. Đơn được đưa vào hàng đợi phê duyệt.

### Bước 2: Phê duyệt chuyên môn (`APPROVED`)
Trưởng phòng ban hoặc Admin kiểm tra sự phù hợp của yêu cầu, có thể điều chỉnh số tiền duyệt `approved_amount` nếu cần và ký duyệt điện tử.

### Bước 3: Giải ngân tiền mặt / chuyển khoản (`DISBURSED`)
Kế toán thực hiện lệnh chuyển khoản ngân hàng đến số tài khoản đã đăng ký của nhân viên:
- Hệ thống tự động tạo mã giao dịch tài chính: `generateTransactionCode("EWA", employee_code)` $\rightarrow$ Tạo mã dạng `EWA-20261004-NV004`.
- Tự động kích hoạt dịch vụ Email gửi thông báo giải ngân thành công kèm biên nhận điện tử cho nhân viên.

### Bước 4: Tự động đưa vào khấu trừ Bảng lương tháng
Khi tạo bảng lương tại Module Bảng lương (`/api/bang-luong/tao-tu-cham-cong`):
- Hệ thống tự động quét các đơn EWA có trạng thái `approved` hoặc `disbursed` trong tháng.
- Nếu `recovery_period === "two_months"`: Mỗi tháng chỉ khấu trừ **50%** số tiền tạm ứng.
- Nếu `recovery_period === "current_month"`: Khấu trừ toàn bộ **100%** số tiền tạm ứng vào mục `advanceAmount` trên bảng lương.

---

## 6. LỊCH SỬ KIỂM TOÁN (AUDIT LOGS) & BẢO MẬT BOLA

### 6.1. Nhật ký kiểm toán chi tiết (`audit_logs`):
Mỗi đơn tạm ứng lưu trữ toàn bộ lịch sử các lần can thiệp:
```json
[
  {
    "id": "log-001",
    "user_name": "Nguyễn Thành Trung",
    "role": "EMPLOYEE",
    "action": "TẠO ĐƠN",
    "new_value": "3.000.000 đ",
    "timestamp": "2026-10-03T09:15:00.000Z",
    "note": "Chi phí y tế phát sinh"
  },
  {
    "id": "log-002",
    "user_name": "Quản trị viên (Admin)",
    "role": "ADMIN",
    "action": "ĐỔI TRẠNG THÁI",
    "old_value": "PENDING",
    "new_value": "APPROVED",
    "timestamp": "2026-10-04T10:30:00.000Z",
    "note": "Phê duyệt đủ hạn mức theo đề xuất"
  }
]
```

### 6.2. Bảo mật chống lỗ hổng BOLA / IDOR:
- Tại API [`/api/tam-ung`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/tam-ung/route.ts) và [`/api/tam-ung/[id]`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/tam-ung/%5Bid%5D/route.ts):
  - Server giải mã `company_session` để định danh người dùng.
  - Nếu tài khoản có vai trò `EMPLOYEE`: Chỉ truy vấn các đơn có `employee_id === user.id` hoặc `employee_code === user.employee_code`. Tuyệt đối không thể đọc hay can thiệp vào đơn tạm ứng của nhân viên khác dù cố tình truyền sai ID trên URL.
  - Nhân viên chỉ được phép chỉnh sửa đơn khi đơn còn ở trạng thái `pending`. Một khi đã `approved` hoặc `disbursed`, chỉ Admin/Kế toán mới có quyền can thiệp.

---

## 7. VÍ DỤ KỊCH BẢN NGHIỆP VỤ THỰC TẾ

**Trường hợp nhân viên NV001 (Kỹ sư phần mềm)**:
- Lương thỏa thuận: 16.000.000 đ/tháng.
- Đến ngày 12 của tháng, nhân viên đã đi làm được 10 ngày công thực tế (`accrued_days = 10`).
- Lương tích lũy:
  $$\text{accrued\_salary} = \left(\frac{16.000.000}{26}\right) \times 10 = 6.153.846\text{ đ}$$
- Hạn mức tối đa được phép tạm ứng (70%):
  $$\text{max\_advance\_limit} = 6.153.846 \times 70\% = \mathbf{4.307.692\text{ đ}}$$
- Nhân viên gửi đơn xin tạm ứng: **2.500.000 đ** (Hợp lệ vì $\le 4.307.692\text{ đ}$).
- Lựa chọn hoàn ứng: Khấu trừ trong 2 kỳ lương liên tiếp (`two_months`).
- **Xử lý trên Bảng lương**:
  - Tháng này (Kỳ 1): Bảng lương tự động khấu trừ $2.500.000 / 2 = \mathbf{1.250.000\text{ đ}}$.
  - Tháng kế tiếp (Kỳ 2): Bảng lương tiếp tục tự động khấu trừ $\mathbf{1.250.000\text{ đ}}$ còn lại.
