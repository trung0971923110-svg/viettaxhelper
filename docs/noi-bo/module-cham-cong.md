# TÀI LIỆU CHI TIẾT: MODULE CHẤM CÔNG (SMART ATTENDANCE MODULE)
**Hệ thống**: VietTaxHelper & ERP Enterprise  
**Thư mục lưu trữ**: `docs/noi-bo/module-cham-cong.md`  
**Phiên bản**: 2.0.0  
**Ngày cập nhật**: 20/10/2026  

---

## 1. GIỚI THIỆU & MỤC TIÊU NGHIỆP VỤ

Module Chấm công thông minh (Smart Attendance) là mắt xích đầu vào cốt lõi trong chuỗi vận hành nhân sự và tiền lương. Hệ thống cung cấp giải pháp ghi nhận thời gian làm việc đa phương thức: từ việc đồng bộ nhật ký máy quẹt thẻ vân tay/thẻ từ truyền thống cho đến **Kiosk quét mã QR Động (Dynamic QR Code)** có chữ ký mật mã chống gian lận.

### Mục tiêu cốt lõi:
- **Chống gian lận tuyệt đối**: Vô hiệu hóa triệt để hành vi chụp ảnh mã QR gửi người khác chấm công hộ bằng cơ chế xoay mã 5 giây và TTL 10 giây có chữ ký HMAC-SHA256.
- **Tự động hóa nhận diện ca làm việc**: Tương thích chuẩn hệ thống Wise Eye và TAS-ERP, tự động phân tích lượt quẹt thẻ để gán đúng ca hành chính, ca kíp, tính phút đi muộn, về sớm và làm thêm giờ (OT).
- **Liên thông dữ liệu tức thì**: Cung cấp dữ liệu công thực tế tích lũy cho Module Tạm ứng lương EWA và Module Bảng lương mà không cần bước tổng hợp thủ công qua Excel.

---

## 2. KIẾN TRÚC MÃ NGUỒN & CÁC THÀNH PHẦN LIÊN QUAN

### 2.1. Dịch vụ xử lý nghiệp vụ & API:
- **Dịch vụ Chấm công QR Kiosk**: [`src/lib/dich-vu/dich-vu-cham-cong-qr.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/dich-vu/dich-vu-cham-cong-qr.ts)
- **Dịch vụ Đồng bộ & Tổng hợp công**: [`src/lib/dich-vu/dich-vu-dong-bo-cham-cong.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/dich-vu/dich-vu-dong-bo-cham-cong.ts)
- **Động cơ phân ca thông minh (Shift Engine)**: [`src/lib/dich-vu/dich-vu-phan-ca-lam-viec.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/dich-vu/dich-vu-phan-ca-lam-viec.ts)
- **API Quét mã QR**: [`src/app/api/cham-cong/quet-qr/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/cham-cong/quet-qr/route.ts)
- **API Tạo mã xác thực QR cho Kiosk**: [`src/app/api/cham-cong/ma-xac-thuc-qr/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/cham-cong/ma-xac-thuc-qr/route.ts)
- **API Nhật ký chấm công & Quẹt thẻ**: [`src/app/api/cham-cong/nhat-ky-cham-cong/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/cham-cong/nhat-ky-cham-cong/route.ts)
- **API Đơn nghỉ phép**: [`src/app/api/cham-cong/don-nghi-phep/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/cham-cong/don-nghi-phep/route.ts)
- **API Giải trình điều chỉnh công**: [`src/app/api/cham-cong/dieu-chinh/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/cham-cong/dieu-chinh/route.ts)

### 2.2. Giao diện người dùng (UI):
- **Trang Chấm công tổng hợp**: [`src/app/cham-cong/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/cham-cong/page.tsx)
- **Trang Quản lý Chấm công vắng / Nghỉ phép**: [`src/app/cham-cong-vang/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/cham-cong-vang/page.tsx)
- **Trang Đơn xin nghỉ**: [`src/app/don-xin-nghi/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/don-xin-nghi/page.tsx)
- **Màn hình Kiosk điểm quét QR**: [`src/app/quan-tri/diem-quet-qr/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/quan-tri/diem-quet-qr/page.tsx)
- **Component Cây nhân viên chấm công**: [`src/components/cham-cong/cay-nhan-vien-cham-cong.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/components/cham-cong/cay-nhan-vien-cham-cong.tsx)
- **Hộp thoại quét mã QR Camera**: [`src/components/cham-cong/hop-thoai-quet-qr.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/components/cham-cong/hop-thoai-quet-qr.tsx)

---

## 3. CẤU TRÚC DỮ LIỆU CSDL SQL SERVER 2019

Module Chấm công sử dụng 3 bảng dữ liệu quan hệ chặt chẽ trong database `Viettaxhelper`:

```sql
-- 1. Bảng lưu vết quẹt thẻ thô (Raw Punch Logs)
CREATE TABLE nhat_ky_quet_the (
    id NVARCHAR(50) PRIMARY KEY,
    employee_id NVARCHAR(50) NOT NULL,
    date NVARCHAR(10) NOT NULL, -- YYYY-MM-DD
    time NVARCHAR(8) NOT NULL,  -- HH:mm:ss
    punch_type NVARCHAR(20) DEFAULT 'IN_OUT', -- CHECK_IN / CHECK_OUT / IN_OUT
    kiosk_id NVARCHAR(50) NULL,
    raw_payload NVARCHAR(MAX) NULL,
    created_at DATETIME DEFAULT GETDATE()
);

-- 2. Bảng tổng hợp công ngày của nhân viên
CREATE TABLE cham_cong (
    id NVARCHAR(50) PRIMARY KEY,
    employee_id NVARCHAR(50) NOT NULL,
    date NVARCHAR(10) NOT NULL, -- YYYY-MM-DD
    check_in_time NVARCHAR(8) NULL,
    check_out_time NVARCHAR(8) NULL,
    work_day DECIMAL(5, 2) DEFAULT 0, -- 1.0 (đủ công), 0.5 (nửa công), 0 (vắng)
    ovt_hours DECIMAL(5, 2) DEFAULT 0,
    late_minutes INT DEFAULT 0,
    early_minutes INT DEFAULT 0,
    status NVARCHAR(20) DEFAULT 'present', -- present / late / absent / holiday
    note NVARCHAR(255) NULL,
    created_at DATETIME DEFAULT GETDATE(),
    updated_at DATETIME DEFAULT GETDATE(),
    CONSTRAINT UQ_cham_cong UNIQUE (employee_id, date)
);

-- 3. Bảng quản lý đơn xin nghỉ phép
CREATE TABLE nghi_phep (
    id NVARCHAR(50) PRIMARY KEY,
    employee_id NVARCHAR(50) NOT NULL,
    from_date NVARCHAR(10) NOT NULL,
    to_date NVARCHAR(10) NOT NULL,
    duration_days DECIMAL(5, 2) DEFAULT 1.0,
    leave_type NVARCHAR(50) NOT NULL, -- annual_leave, sick_leave, unpaid_leave...
    is_paid_leave BIT DEFAULT 1,       -- 1: hưởng lương, 0: không hưởng lương
    reason NVARCHAR(500) NOT NULL,
    status NVARCHAR(20) DEFAULT 'pending', -- pending / approved / rejected
    approved_by NVARCHAR(100) NULL,
    reviewed_at DATETIME NULL,
    created_at DATETIME DEFAULT GETDATE()
);
```

---

## 4. THUẬT TOÁN ĐIỂM DANH DYNAMIC QR TOKEN (CHỐNG GIAN LẬN)

```
[Màn hình Kiosk Lễ tân]                     [Điện thoại Nhân viên]
Tạo Token mới mỗi 5 giây                    Mở camera quét mã QR
         │                                            │
         │  kioskId:timestamp:nonce:signature         │
         └───────────────────────┬────────────────────┘
                                 ▼
                 ┌───────────────────────────────┐
                 │ API /api/cham-cong/quet-qr    │
                 ├───────────────────────────────┤
                 │ 1. Tách chuỗi giải mã token   │
                 │ 2. Tái tạo chữ ký HMAC-SHA256 │
                 │ 3. Kiểm tra độ lệch thời gian │
                 │    |now - timestamp| <= 10s   │
                 │ 4. Kiểm tra Nonce chống trùng │
                 └───────────────┬───────────────┘
                                 ▼
                     HỢP LỆ? ──> Ghi nhận vào
                                 nhat_ky_quet_the & cham_cong
```

### Chi tiết các bước bảo mật:
1. **Tạo mã trên Kiosk (`generateDynamicQrToken`)**:
   - `timestamp = Date.now()`
   - `nonce = crypto.randomBytes(4).toString("hex")` (ngẫu nhiên 8 ký tự hex).
   - `payloadStr = "${kioskId}:${timestamp}:${nonce}"`
   - `signature = HMAC_SHA256(payloadStr, QR_SECRET).substring(0, 16)`
   - Mã hoàn chỉnh được mã hóa base64 đưa vào mã QR hiển thị trên màn hình Kiosk.
2. **Chu kỳ xoay mã 5 giây (`QR_REFRESH_INTERVAL_MS = 5000`)**:
   - Ngay cả khi nhân viên cố tình chụp ảnh mã QR bằng một điện thoại khác để gửi qua tin nhắn cho bạn bè ở nhà, hình ảnh sẽ lập tức hết hạn trước khi kịp mở ra để quét.
3. **Thời hạn kiểm tra 10 giây (`QR_EXPIRY_MS = 10000`)**:
   - Đảm bảo bù trừ độ trễ đường truyền mạng di động (3G/4G/Wi-Fi) và thời gian xử lý hình ảnh camera máy khách mà vẫn bảo đảm tính tươi mới của mã điểm danh.

---

## 5. THUẬT TOÁN PHÂN CA LÀM VIỆC THÔNG MINH (SMART SHIFT RESOLVER)

Hệ thống tích hợp thuật toán phân ca tương thích với các máy quét chấm công phổ biến tại Việt Nam (Wise Eye, Ronald Jack, ZKTeco).

### 5.1. Ca làm việc tiêu chuẩn:
- **Ca Hành chính (HC)**: 08:00:00 $\rightarrow$ 17:00:00 (Nghỉ trưa 12:00:00 $\rightarrow$ 13:00:00).
- **Ca Sáng (S)**: 06:00:00 $\rightarrow$ 14:00:00.
- **Ca Chiều (C)**: 14:00:00 $\rightarrow$ 22:00:00.
- **Ca Đêm (D)**: 22:00:00 $\rightarrow$ 06:00:00 (vắt qua ngày hôm sau).

### 5.2. Nguyên lý nhận diện ca tự động:
1. **Lượt quẹt đầu tiên trong ngày**: Được gán làm mốc **Check-In**.
2. **Lượt quẹt cuối cùng trong ngày**: Được gán làm mốc **Check-Out**.
3. **Tính toán độ trễ (Late/Early)**:
   - Nếu `check_in_time > ca.startTime + allowLateMinutes`: Ghi nhận số phút đi muộn `late_minutes`.
   - Nếu `check_out_time < ca.endTime - allowEarlyMinutes`: Ghi nhận số phút về sớm `early_minutes`.
4. **Tính hệ số ngày công (`work_day`)**:
   - Làm đủ từ 7.5 tiếng trở lên: $1.0\text{ công}$.
   - Làm từ 4 tiếng đến dưới 7.5 tiếng: $0.5\text{ công}$.
   - Dưới 4 tiếng: $0.0\text{ công}$ (trừ trường hợp có đơn giải trình hoặc đơn nghỉ phép nửa ngày được duyệt).
5. **Tính làm thêm giờ (OT)**:
   - Nếu `check_out_time > ca.endTime + otStartTimeAfterShift` (thường sau 30 phút kể từ khi hết ca): Hệ thống bắt đầu tính giờ OT lũy tiến cho nhân viên.

---

## 6. QUY TRÌNH QUẢN LÝ NGHỈ PHÉP & ĐIỀU CHỈNH CÔNG

### 6.1. Đơn xin nghỉ phép (`nghi_phep`):
- **Phân loại**:
  - `annual_leave`: Nghỉ phép năm (12 ngày/năm theo luật). Đơn được duyệt $\rightarrow$ `is_paid_leave = 1` $\rightarrow$ Vẫn được tính nguyên lương trong Bảng lương tháng.
  - `unpaid_leave`: Nghỉ không hưởng lương. Đơn được duyệt $\rightarrow$ `is_paid_leave = 0` $\rightarrow$ Không bị phạt chuyên cần nhưng bị trừ ngày công tính lương.
  - `sick_leave`, `maternity_leave`: Nghỉ ốm đau, thai sản do cơ quan BHXH chi trả trợ cấp.
- **Luồng duyệt**: Nhân viên tạo đơn $\rightarrow$ Trưởng phòng/Admin nhận thông báo $\rightarrow$ Phê duyệt $\rightarrow$ Tự động gán nhãn trên ma trận chấm công tháng.

### 6.2. Đơn giải trình bổ sung công (`AttendanceAdjustmentRequest`):
- Áp dụng khi nhân viên quên quẹt thẻ vào/ra, thiết bị Kiosk trục trặc hoặc đi công tác bên ngoài.
- Nhân viên cung cấp mốc giờ giải trình và lý do $\rightarrow$ Admin xác nhận $\rightarrow$ Hệ thống tự động tái tính toán lại ngày công của ngày đó.

---

## 7. GIAO DIỆN NGƯỜI DÙNG & TRẢI NGHIỆM ĐA NỀN TẢNG

- **Dành cho Nhân viên trên Điện thoại (Mobile PWA)**:
  - Nút bấm to **"Quét QR Chấm công"** nổi bật trên Bottom Navigation Bar.
  - Mở camera trực tiếp quét mã trên Kiosk, phản hồi rung và thông báo thành công tức thì (Check-In lúc 07:55 - Hợp lệ).
  - Lịch cá nhân hiển thị rõ các ngày đã chấm công thành công kèm số giờ làm việc.
- **Dành cho Quản trị & Kế toán trên Máy tính (Desktop ERP)**:
  - Cột trái: Cây cơ cấu phòng ban và danh sách nhân sự với chỉ số Online/Offline thời gian thực.
  - Cột phải: Bảng dữ liệu ma trận chấm công 31 ngày, các bộ lọc theo phòng, theo ca, theo tình trạng đi muộn/về sớm.
  - Nút bấm **"Chốt công tháng & Chuyển sang Tính lương"** liên thông một chạm sang Module Bảng lương.
