# TÀI LIỆU CHI TIẾT: MODULE TÀI KHOẢN & NHÂN SỰ ADMIN (HRM & RBAC MODULE)
**Hệ thống**: VietTaxHelper & ERP Enterprise  
**Thư mục lưu trữ**: `docs/noi-bo/module-tai-khoan-nhan-su.md`  
**Phiên bản**: 2.0.0  
**Ngày cập nhật**: 20/10/2026  

---

## 1. GIỚI THIỆU & MỤC TIÊU NGHIỆP VỤ

Module Tài khoản & Nhân sự (Admin & HRM Module) là nền tảng quản trị cơ cấu tổ chức, hồ sơ người lao động và hệ thống bảo mật phân quyền đa cấp của toàn bộ giải pháp VietTaxHelper & ERP Enterprise. Module này quản lý từ vòng đời nhân sự (tuyển dụng, bổ nhiệm, điều chuyển phòng ban, nghỉ việc) đến việc thiết lập các tham số tài chính làm căn cứ tính lương và thuế.

### Mục tiêu cốt lõi:
- **Tập trung hóa dữ liệu nhân sự**: Quản lý toàn bộ thông tin định danh, hợp đồng lao động, mức lương thỏa thuận, thông tin thuế, bảo hiểm và tài khoản ngân hàng nhận lương tại một nơi duy nhất trên Microsoft SQL Server 2019.
- **Tách biệt rạch ròi vai trò Quản trị và Lao động**: Tài khoản Quản trị viên tối cao (`SUPER_ADMIN`) chỉ dùng để phân quyền và quản trị hệ thống, tự động được loại trừ khỏi danh sách nhân viên chấm công và bảng chi trả lương.
- **Bảo mật phân quyền máy chủ nghiêm ngặt (Server-side RBAC)**: Chống mọi hành vi leo quyền (Privilege Escalation) hoặc đọc trộm hồ sơ đồng nghiệp (BOLA/IDOR).

---

## 2. KIẾN TRÚC MÃ NGUỒN & CÁC THÀNH PHẦN LIÊN QUAN

### 2.1. File mã nguồn xử lý & API:
- **Dịch vụ Quản trị Nhân viên & Hồ sơ**: [`src/lib/dich-vu/dich-vu-nhan-vien.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/dich-vu/dich-vu-nhan-vien.ts)
- **Hệ thống Kiểm tra Phân quyền RBAC**: [`src/lib/xac-thuc/phan-quyen.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/xac-thuc/phan-quyen.ts)
- **API Quản lý Nhân sự**: [`src/app/api/nhan-vien/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/nhan-vien/route.ts) và [`src/app/api/nhan-vien/[id]/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/nhan-vien/%5Bid%5D/route.ts)
- **API Quản lý Phòng ban**: [`src/app/api/phong-ban/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/phong-ban/route.ts)
- **API Quản trị Người dùng & Vai trò**: [`src/app/api/quan-tri/nguoi-dung/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/quan-tri/nguoi-dung/route.ts) và [`src/app/api/quan-tri/nguoi-dung/[id]/vai-tro/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/quan-tri/nguoi-dung/%5Bid%5D/vai-tro/route.ts)

### 2.2. Giao diện người dùng (UI):
- **Trang Quản lý Nhân sự tổng hợp**: [`src/app/quan-ly-nhan-su/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/quan-ly-nhan-su/page.tsx)
- **Trang Quản trị Danh sách Nhân viên**: [`src/app/quan-tri/nhan-vien/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/quan-tri/nhan-vien/page.tsx)
- **Trang Quản trị Cơ cấu Tổ chức**: [`src/app/quan-tri/to-chuc/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/quan-tri/to-chuc/page.tsx)
- **Trang Quản trị Tài khoản Người dùng**: [`src/app/quan-tri/nguoi-dung/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/quan-tri/nguoi-dung/page.tsx)

---

## 3. CẤU TRÚC DỮ LIỆU CSDL SQL SERVER 2019

Module quản trị sử dụng 3 bảng dữ liệu trung tâm:

```sql
-- 1. Bảng nhân viên lao động (nhan_vien)
CREATE TABLE nhan_vien (
    id NVARCHAR(50) PRIMARY KEY,
    employee_code NVARCHAR(20) UNIQUE NOT NULL, -- NV001, NV004, KT001...
    full_name NVARCHAR(100) NOT NULL,
    username NVARCHAR(50) UNIQUE NOT NULL,
    password NVARCHAR(100) NOT NULL,
    email NVARCHAR(100) NULL,
    phone NVARCHAR(20) NULL,
    role NVARCHAR(20) DEFAULT 'EMPLOYEE', -- EMPLOYEE, DEPARTMENT_HEAD, ACCOUNTANT, ADMIN, SUPER_ADMIN
    department NVARCHAR(100) DEFAULT N'Chưa phân bổ',
    position NVARCHAR(100) NULL,
    base_salary DECIMAL(18, 2) DEFAULT 0,
    bank_name NVARCHAR(100) NULL,
    bank_account_number NVARCHAR(50) NULL,
    bank_account_name NVARCHAR(100) NULL,
    id_card NVARCHAR(20) NULL, -- CCCD / Định danh cá nhân
    permissions NVARCHAR(MAX) NULL, -- JSON mảng quyền: ["cham_cong", "xem_luong"]
    status NVARCHAR(20) DEFAULT 'active', -- active, inactive, locked
    created_at DATETIME DEFAULT GETDATE(),
    updated_at DATETIME DEFAULT GETDATE()
);

-- 2. Bảng cơ cấu phòng ban (phong_ban)
CREATE TABLE phong_ban (
    id NVARCHAR(50) PRIMARY KEY,
    code NVARCHAR(20) UNIQUE NOT NULL, -- KT-TECH, KT-FIN, HC-HR...
    name NVARCHAR(100) NOT NULL,
    description NVARCHAR(255) NULL,
    head_employee_id NVARCHAR(50) NULL, -- ID trưởng phòng
    created_at DATETIME DEFAULT GETDATE()
);

-- 3. Bảng tài khoản định danh người dùng (nguoi_dung)
CREATE TABLE nguoi_dung (
    id NVARCHAR(50) PRIMARY KEY,
    email NVARCHAR(100) UNIQUE NOT NULL,
    role NVARCHAR(20) DEFAULT 'EMPLOYEE',
    full_name NVARCHAR(100) NULL,
    created_at DATETIME DEFAULT GETDATE()
);
```

---

## 4. NGUYÊN TẮC BẢO MẬT & PHÂN TÁCH VAI TRÒ (RBAC)

### 4.1. Ma trận 5 vai trò người dùng:
1. **`SUPER_ADMIN` (Quản trị viên Tối cao)**:
   - Toàn quyền hệ thống, thiết lập kết nối CSDL, quản trị tài khoản quản trị.
   - **Đặc thù nghiệp vụ**: Tự động được loại trừ khỏi danh sách nhân viên chấm công, danh sách tính lương và danh sách tạm ứng EWA.
2. **`ADMIN` (Ban Giám Đốc / Quản trị Nhân sự)**:
   - Toàn quyền xem và quản lý hồ sơ nhân viên công ty, thêm/sửa/xóa nhân sự và phòng ban.
   - Phê duyệt bảng chấm công toàn công ty, phê duyệt đơn nghỉ phép và đơn tạm ứng lương EWA.
3. **`ACCOUNTANT` (Kế toán Trưởng / Kế toán Tiền lương)**:
   - Truy cập module Bảng lương, thực hiện tạo bảng lương tự động từ dữ liệu chấm công.
   - Xuất bảng kê lương Excel cho ngân hàng và cơ quan thuế.
   - Thực hiện lệnh giải ngân chi trả đơn tạm ứng lương EWA.
4. **`DEPARTMENT_HEAD` (Trưởng phòng Ban)**:
   - Xem bảng chấm công và tiến độ đi làm của nhân viên thuộc phòng mình quản lý.
   - Duyệt đơn xin nghỉ phép và xác nhận giải trình công cho nhân viên trong phòng ban.
5. **`EMPLOYEE` (Nhân viên Lao động)**:
   - Chấm công qua quét QR Kiosk, xem lịch sử vào/ra cá nhân.
   - Xem và tải về **Phiếu lương cá nhân** của chính mình.
   - Tạo đơn xin nghỉ phép và yêu cầu tạm ứng lương EWA.

### 4.2. Cơ chế phòng thủ chống leo quyền & rò rỉ dữ liệu (Anti-IDOR / BOLA):
- **Xác thực phiên làm việc Server-Side**:
  - Dữ liệu phiên được mã hóa trong cookie bảo mật `company_session`. Mọi API route (`/api/*`) đều trích xuất và xác minh vai trò tại server, không tin cậy vào client-side state.
- **Phân tách dữ liệu cá nhân chặt chẽ**:
  - Tại API [`/api/nhan-vien`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/nhan-vien/route.ts): Nếu tài khoản đăng nhập không phải `ADMIN` hoặc `SUPER_ADMIN`, hệ thống tự động lọc danh sách chỉ trả về duy nhất 1 bản ghi của chính người đó:
    ```typescript
    if (!isAdmin && user) {
      targetList = nonAdminEmployees.filter(
        (emp) => emp.id === user.id || emp.employee_code === user.employee_code || emp.username === user.username
      );
    }
    ```
  - Bất kỳ nỗ lực truy cập vào URL dạng `/api/nhan-vien/id-cua-dong-nghiep` sẽ lập tức bị phản hồi `403 Forbidden`.

---

## 5. QUY TRÌNH QUẢN TRỊ CƠ CẤU PHÒNG BAN & ĐIỀU CHUYỂN NHÂN SỰ

```
[Ban Giám Đốc tạo Phòng Ban] ──> [Bổ nhiệm Trưởng phòng (Head)]
              │
              ▼
[Thêm Nhân viên vào Phòng ban]
              │
              ├──> Khi điều chuyển: Cập nhật trường department trên nhan_vien
              └──> Lịch sử chấm công cũ và bảng lương cũ vẫn được bảo lưu vẹn toàn
```

1. **Khởi tạo cơ cấu tổ chức (`phong_ban`)**:
   - Khởi tạo các phòng ban chuẩn: `KT-TECH` (Phòng Kỹ Thuật), `KT-FIN` (Phòng Kế Toán - Tài Chính), `HC-HR` (Phòng Hành Chính - Nhân Sự), `KD-SALE` (Phòng Kinh Doanh).
   - Chỉ định một nhân viên làm Trưởng phòng (`head_employee_id`). Khi đó, nhân viên này tự động nhận thêm quyền duyệt đơn nghỉ phép của các thành viên trong phòng.
2. **Quy trình luân chuyển nhân sự giữa các phòng**:
   - Khi nhân viên chuyển từ Phòng Kỹ Thuật sang Phòng Kinh Doanh, hệ thống cập nhật trường `department` trong bảng `nhan_vien`.
   - Các bản ghi công tháng trước đó trong bảng `cham_cong` vẫn giữ nguyên tên phòng ban cũ tại thời điểm đó, bảo đảm tính toàn vẹn của lịch sử chi phí phòng ban.
3. **Quy trình khóa tài khoản khi nhân sự nghỉ việc (`status: inactive / locked`)**:
   - Khi nhân viên nghỉ việc, Admin chuyển trạng thái sang `inactive`.
   - Tài khoản ngay lập tức bị vô hiệu hóa đăng nhập, không thể quẹt QR chấm công hay tạo đơn tạm ứng EWA mới.
   - Toàn bộ dữ liệu lương, công và bảo hiểm trong quá khứ vẫn được lưu trữ vĩnh viễn trên SQL Server phục vụ công tác thanh kiểm tra thuế sau này.
