# TÀI LIỆU CHI TIẾT: MODULE THÔNG BÁO (NOTIFICATION & ANNOUNCEMENT MODULE)
**Hệ thống**: VietTaxHelper & ERP Enterprise  
**Thư mục lưu trữ**: `docs/noi-bo/module-thong-bao.md`  
**Phiên bản**: 2.0.0  
**Ngày cập nhật**: 20/10/2026  

---

## 1. GIỚI THIỆU & MỤC TIÊU NGHIỆP VỤ

Module Thông báo & Bảng tin nội bộ (Notification & Announcement Module) là kênh truyền thông chính thức và tập trung giữa Ban Giám Đốc, Phòng Nhân sự và toàn thể cán bộ nhân viên trong doanh nghiệp. Module này bảo đảm thông tin về chính sách thuế mới, chế độ phúc lợi, lịch nghỉ lễ, kế hoạch teambuilding và các thông báo khẩn cấp được truyền đạt tức thì và chính xác đến đúng đối tượng thụ hưởng.

### Mục tiêu cốt lõi:
- **Tập trung hóa luồng thông tin nội bộ**: Thay thế các nhóm chat rời rạc bằng một bảng tin công ty có phân loại, tìm kiếm và lưu trữ lịch sử rõ ràng.
- **Phân loại & Định tuyến thông minh**: Cho phép phát thông báo rộng rãi cho toàn thể công ty (`ALL`) hoặc phát riêng cho từng phòng ban cụ thể (ví dụ: chỉ Phòng Kỹ Thuật hoặc chỉ Phòng Kế Toán).
- **Cảnh báo khẩn cấp & Ghim tin trọng tâm**: Nổi bật các sự kiện quan trọng bằng huy hiệu màu sắc và tính năng ghim lên đầu trang (`is_pinned`).
- **Tích hợp sâu trên ứng dụng di động**: Nhân viên nhận thông báo ngay trên thanh điều hướng chân trang (Bottom Navigation Bar) của ứng dụng Mobile PWA.

---

## 2. KIẾN TRÚC MÃ NGUỒN & CÁC THÀNH PHẦN LIÊN QUAN

### 2.1. File mã nguồn xử lý & API:
- **Dịch vụ Quản lý Thông báo**: [`src/lib/dich-vu/dich-vu-thong-bao.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/dich-vu/dich-vu-thong-bao.ts)
- **API Lấy danh sách & Đăng thông báo**: [`src/app/api/thong-bao/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/thong-bao/route.ts)
- **API Tin tức pháp luật thuế từ bên ngoài**: [`src/app/api/tin-tuc-thue/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/tin-tuc-thue/route.ts) và [`src/lib/dich-vu/dich-vu-tin-tuc-google.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/dich-vu/dich-vu-tin-tuc-google.ts)

### 2.2. Giao diện người dùng (UI):
- **Trang Bảng tin Thông báo Công ty**: [`src/app/thong-bao/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/thong-bao/page.tsx)
- **Trang Thông báo Hệ thống**: [`src/app/announcements/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/announcements/page.tsx)
- **Thanh điều hướng chân trang trên di động**: [`src/components/di-dong/thanh-dieu-huong-duoi.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/components/di-dong/thanh-dieu-huong-duoi.tsx) (chứa Tab "Thông báo" có badge đếm tin mới)

---

## 3. CẤU TRÚC DỮ LIỆU BẢN GHI THÔNG BÁO

Một bản tin nội bộ (`CompanyAnnouncement`) được định nghĩa với đầy đủ thuộc tính phân loại và định tuyến:

```typescript
export interface CompanyAnnouncement {
  id: string;                     // Mã thông báo duy nhất (ví dụ: ann-001)
  title: string;                  // Tiêu đề thông báo
  category: "EVENT" | "IMPORTANT" | "POLICY" | "GENERAL"; // Phân loại danh mục
  content: string;                // Nội dung chi tiết (hỗ trợ Markdown)
  priority: "URGENT" | "HIGH" | "NORMAL"; // Mức độ khẩn cấp
  author: string;                 // Người đăng (Ban Giám Đốc, Phòng Nhân sự...)
  author_role: string;            // Vai trò người đăng (SUPER_ADMIN, ADMIN...)
  target_department?: string;     // Phòng ban đích: "ALL" hoặc tên phòng ban
  created_at: string;             // Thời gian đăng tin (ISO 8601)
  updated_at: string;             // Thời gian chỉnh sửa gần nhất
  is_pinned?: boolean;            // Cờ ghim lên đầu bảng tin (true / false)
}
```

---

## 4. HỆ THỐNG PHÂN LOẠI & MỨC ĐỘ ƯU TIÊN

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                     HỆ THỐNG PHÂN LOẠI THÔNG BÁO                            │
├───────────────────┬───────────────────┬───────────────────┬─────────────────┤
│  1. EVENT (Sự kiện)│ 2. IMPORTANT (Khẩn)│ 3. POLICY (Quy chế)│4. GENERAL (Chung)│
│  - Du lịch hè      │ - Nâng cấp máy chủ│ - Thang bảng lương│- Lịch làm việc  │
│  - Team Building   │ - Nghỉ đột xuất   │ - Điều chỉnh BHXH │- Chúc mừng      │
│  - Gala Dinner     │ - Cảnh báo an ninh│ - Quy chế OT      │- Hành chính     │
└───────────────────┴───────────────────┴───────────────────┴─────────────────┘
```

### 4.1. Bốn nhóm danh mục nội dung (`category`):
1. **`EVENT` (Sự kiện doanh nghiệp)**:
   - Các hoạt động văn hóa, du lịch, sinh nhật, giải thể thao, Gala Team Building.
   - Hiển thị biểu tượng pháo hoa và tông màu ấm cúng, gắn kết.
2. **`IMPORTANT` (Thông báo quan trọng / Khẩn cấp)**:
   - Cảnh báo bảo trì hạ tầng mạng, sự cố máy chủ, lịch làm việc đột xuất hoặc các yêu cầu cần toàn bộ nhân sự phản hồi ngay.
   - Hiển thị viền vàng/đỏ và biểu tượng tia sét cảnh báo.
3. **`POLICY` (Chính sách & Pháp lý)**:
   - Ban hành quy chế làm việc mới, chính sách tăng lương, điều chỉnh biểu thuế TNCN hoặc chính sách tạm ứng lương EWA mới.
   - Hiển thị biểu tượng tài liệu pháp lý và nhãn màu tím chuyên nghiệp.
4. **`GENERAL` (Thông báo hành chính chung)**:
   - Thông báo về việc tiếp đoàn khách, văn phòng phẩm, nhắc nhở chấm công, vệ sinh chung.

### 4.2. Ba cấp độ ưu tiên (`priority`):
- **`URGENT` (Khẩn cấp)**: Tự động gắn nhãn viền đỏ nhấp nháy, xếp ưu tiên cao nhất, hiển thị popup cảnh báo khi nhân viên mở ứng dụng.
- **`HIGH` (Quan trọng)**: Gắn nhãn viền cam/vàng, ưu tiên xếp trước các tin bình thường.
- **`NORMAL` (Bình thường)**: Xếp theo thứ tự thời gian đăng tin mới nhất.

---

## 5. CÁC TÍNH NĂNG VẬN HÀNH CỐT LÕI

### 5.1. Cơ chế Ghim tin quan trọng lên đầu trang (`is_pinned`):
- Bất kể thời điểm đăng tin là khi nào, các bài viết có cờ `is_pinned: true` sẽ luôn được thuật toán sắp xếp đưa lên trên cùng của danh sách bảng tin:
  ```typescript
  // Thuật toán sắp xếp ưu tiên ghim trước, sau đó xếp theo thời gian mới nhất
  const sortedList = announcements.sort((a, b) => {
    if (a.is_pinned && !b.is_pinned) return -1;
    if (!a.is_pinned && b.is_pinned) return 1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
  ```

### 5.2. Định tuyến theo phòng ban đích (`target_department`):
- Khi Ban Giám Đốc đăng tin, có thể chọn đối tượng nhận:
  - Chọn **"Tất cả công ty (ALL)"**: Toàn bộ nhân viên ở mọi phòng ban đều xem được.
  - Chọn một phòng ban cụ thể (ví dụ: `Phòng Kỹ Thuật`): Hệ thống tự động lọc theo trường `department` của nhân viên đăng nhập. Nhân viên phòng khác sẽ không bị làm phiền bởi những thông báo chuyên môn không liên quan.

### 5.3. Trải nghiệm người dùng trên Mobile PWA:
- Nhân viên luôn nắm bắt được các thông tin mới nhất qua biểu tượng quả chuông trên Bottom Navigation Bar kèm huy hiệu chấm đỏ (Badge) thông báo số lượng tin tức mới chưa đọc.
- Bấm vào thông báo sẽ mở chi tiết dạng thẻ trực quan (Card Modal) với đầy đủ nội dung, hình ảnh và tệp đính kèm nếu có.

---

## 6. PHÂN QUYỀN ĐĂNG TIN & QUẢN TRỊ

- **Quyền đăng thông báo mới (POST `/api/thong-bao`)**:
  - Chỉ dành riêng cho các tài khoản có vai trò: `SUPER_ADMIN`, `ADMIN` hoặc `DEPARTMENT_HEAD` (chỉ đăng cho phòng mình).
  - Có thể chọn mức độ ưu tiên, danh mục, ghim tin và phòng ban đích.
- **Quyền chỉnh sửa / Xóa thông báo (PUT / DELETE `/api/thong-bao`)**:
  - Chỉ tài khoản tác giả (`author`) hoặc Quản trị viên tối cao mới có quyền gỡ bỏ hoặc chỉnh sửa nội dung bài viết.
- **Quyền đọc thông báo (GET `/api/thong-bao`)**:
  - Mọi cán bộ nhân viên có tài khoản hợp lệ đều được quyền truy cập xem bảng tin công ty.
