# VietTaxHelper & ERP Enterprise — Project Context

- **What it is:** Nền tảng quản lý Thuế TNCN, Tính lương doanh nghiệp và Chấm công thời gian thực (TAS-ERP 2026).
- **Who it's for:** Doanh nghiệp, phòng Kế toán - Nhân sự, Trưởng phòng và Nhân viên văn phòng/kỹ thuật tại Việt Nam.
- **Key differentiator:** Công cụ tính thuế & lương độ chính xác tuyệt đối (`decimal.js`), chấm công QR động chống gian lận & chống quét lặp kép, đồng bộ cơ sở dữ liệu thời gian thực (Local-First kết hợp Supabase).
- **Current stage:** Production Ready (Deploy trên Vercel tại `viettaxhelper.vercel.app` và hỗ trợ tên miền tùy chỉnh `viettaxhelper.website`).
- **Current goals:** Duy trì độ ổn định cao, bảo mật phân quyền RBAC chặt chẽ, tối ưu trải nghiệm chấm công Mobile-first mượt mà như app ngân hàng.

---

## 1. CÁC QUY TẮC CỐT LÕI BẮT BUỘC (ARCHITECTURAL INVARIANTS)

### 1.1. Tính toán Tài chính & Tiền lương: Bắt buộc dùng `decimal.js`
- **Nguyên tắc:** Tuyệt đối KHÔNG dùng toán tử số học nguyên bản của JavaScript (`+`, `-`, `*`, `/`) cho các trường tiền bạc, lương thưởng, bảo hiểm, thuế.
- **Phạm vi:** 
  - Lương Gross/Net, phụ cấp miễn/chịu thuế.
  - Làm thêm giờ (OT 150%, 200%, 300%) và phần OT miễn thuế.
  - Bảo hiểm bắt buộc VN: BHXH (8% NLĐ, 17.5% DN), BHYT (1.5% NLĐ, 3% DN), BHTN (1% NLĐ, 1% DN), BHTNLĐ (0.5% DN).
  - Thuế TNCN lũy tiến 7 bậc (giảm trừ bản thân 11tr, người phụ thuộc 4.4tr hoặc quy định mới theo engine).
  - Tạm ứng lương EWA (`advanceAmount`) và thực lĩnh (`finalTakeHome`).
- **Thực thi:** Tập trung tại `src/lib/tinh-thue/dong-co-quy-tac-thue.ts` với các phương thức `.plus()`, `.minus()`, `.times()`, `.dividedBy()`, `.round()`.

### 1.2. Chính sách Zero `any` TypeScript
- Cấm hoàn toàn kiểu `any` trong toàn bộ `src/**/*.ts*`.
- Dùng `unknown` kết hợp type guards, Zod schema validation, hoặc generics.
- Mọi trường dữ liệu từ DB (Supabase) phải có kiểu nullable tường minh (ví dụ: `string | null | undefined`).

### 1.3. Kiến trúc UI phân tách theo vai trò & Trang chủ Chấm công mặc định
- **Trang chủ mặc định (`/` -> `/cham-cong`):** Toàn bộ truy cập vào trang chủ (`/`) hoặc sau khi đăng nhập thành công đều được chuyển hướng trực tiếp vào Hệ thống Quản lý Chấm công (`/cham-cong`), loại bỏ hoàn toàn landing page tính lương cá nhân cũ để tập trung phục vụ vận hành doanh nghiệp.
- **Nhân viên (`EMPLOYEE`):** Mobile-First ưu tiên tuyệt đối, Bottom Navigation Bar cố định 4 tab (Chấm công, Bảng lương, Tạm ứng, Thông báo), ẩn sidebar, touch target tối thiểu 44x44px.
- **Quản trị (`ADMIN / ACCOUNTANT / MANAGER`):** Desktop Dashboard, cây cơ cấu nhân sự `AttendanceEmployeeTree`, bảng biểu cuộn mượt mà.

### 1.4. Quy tắc Sửa đổi Giao diện & Mã nguồn Nghiêm ngặt (`antigravityrules`)
- **Scope Constraint:** Chỉ sửa đúng component, khối giao diện hoặc phần tử logic được yêu cầu cụ thể. Cấm tự ý tái cấu trúc hoặc sửa lan sang code xung quanh.
- **Design System Preservation:** Giữ nguyên 100% typography, màu sắc, responsive classes và phong cách thiết kế hiện tại.
- **Minimal Diff:** Chỉnh sửa tối thiểu số dòng code cần thiết, xác nhận chính xác phần tử đích trước khi can thiệp.

### 1.5. Trải nghiệm Tab 7 Chấm Công Vắng: Slide-Over Drawer Chuẩn SaaS
- **Mở rộng 100% không gian:** Danh sách duyệt chấm công vắng mở rộng chiếm trọn chiều ngang (`w-full`), loại bỏ form cố định 35% gây bóp nghẹt hiển thị.
- **Drawer trượt bên phải:** Form đăng ký / điều chỉnh vắng trượt mượt mà từ bên phải qua (`translate-x-full` -> `translate-x-0` 300ms) khi Admin/Nhân viên bấm vào đơn, bấm icon bút sửa, hoặc bấm nút `+ Đăng ký vắng / Tạo đơn xin nghỉ`.
- **Thoát an toàn đa kênh:** Hỗ trợ đóng drawer qua nút 'X', nút 'Đóng', click ra ngoài backdrop mờ, phím `Escape`, hoặc tự động đóng khi phê duyệt / lưu thành công.

### 1.6. Kiến trúc Full Màn Hình 100% Cho Màn Hình 22" Đến 32"
- **Loại bỏ giới hạn cứng `max-w-7xl` / `max-w-[1680px]`:** Cấu hình `<main>`, `Header`, `Footer` và toàn bộ các trang nghiệp vụ lớn (`/cham-cong`, `/bang-luong-hang-loat`, `/tam-ung-luong`, `/quan-ly-nhan-su`) dạng fluid `w-full`, mở rộng 100% chiều ngang hiển thị trên các màn hình Full HD (1920px), 2K QHD (2560px), Ultrawide (3440px) và 4K UHD (3840px).
- **Breakpoints chuẩn hóa `@theme` Tailwind v4:** Bổ sung `--breakpoint-3xl: 1920px;` (22"-24" FHD) và `--breakpoint-4xl: 2560px;` (27"-32" 2K/4K).
- **Tối ưu chiều cao bảng biểu (`max-h-[740px] 3xl:max-h-[860px]`):** Tận dụng tối đa không gian trục dọc của màn hình 27"-32" để hiển thị 25-35 dòng công mà không cần phân trang hay cuộn quá nhiều.

### 1.7. Chuẩn hóa Hiển thị Khấu trừ & Triệt tiêu Số 0 Âm (`formatDeductionVND`)
- **Tâm lý học hành vi & Chuẩn kế toán:** Số 0 là giá trị trung tính, tuyệt đối không được mang dấu âm (`-0 đ`). Việc hiển thị `-0 đ` tạo ấn tượng hệ thống lỗi làm tròn hoặc code gắn cứng dấu trừ.
- **Quy tắc hiển thị:**
  - Nếu số tiền `<= 0` (hoặc `-0` trong JavaScript float): Hiển thị trung tính `0 đ`.
  - Nếu số tiền `> 0`: Hiển thị kèm dấu trừ `-[Số tiền] đ` (ví dụ: `-1.260.000 đ`).
- **Thực thi đồng bộ:** Bắt buộc sử dụng hàm tiện ích `formatDeductionVND(amount)` từ `@/lib/tien-ich/dinh-dang-tien-te` cho toàn bộ các mục giảm trừ, bảo hiểm NLĐ đóng, thuế TNCN phải nộp, và tạm ứng lương EWA across all screens (`/bang-luong-hang-loat`, `/tinh-thue-tncn`, `/tro-ly-ai`, `RealtimeSalaryHistory`).

---

## 2. HỆ THỐNG ĐIỂM DANH & QUÉT MÃ QR THÔNG MINH

### 2.1. Triple-Engine Scanner (60 FPS Native Camera, Chuẩn Zalo/WeChat)
- **Tầng phần cứng:** Gọi camera qua `navigator.mediaDevices.getUserMedia` với cấu hình linh hoạt (fallback từ HD sang standard), `facingMode: { ideal: "environment" }`, bật tự động lấy nét liên tục (`continuous autofocus`).
- **Tầng hiển thị video:** Bắt buộc có các thuộc tính `playsInline`, `autoPlay`, `muted`, `disablePictureInPicture` và chờ `readyState >= 2` / `onloadeddata` để triệt tiêu 100% lỗi màn hình đen trên iOS Safari và Android Chrome.
- **Ổn định vòng đời Camera (Zero-Loop Ref Architecture):** Toàn bộ callback (`startCamera`, `stopCamera`, `handleTokenScanned`, `scanLoop`) và props động (`employees`, `currentUser`, `isOpen`) được tách rời qua `useRef` và `useCallback([], [])`. `useEffect` chỉ kích hoạt duy nhất theo `[isOpen]`, triệt tiêu hoàn toàn lỗi restart camera vô tận (vòng lặp 200ms khiến icon camera Android chớp tắt và modal bị treo).
- **Chu kỳ Đổi mã Siêu tốc 5 Giây (Anti-Proxy Photo Lock):**
  - Kiosk tự động sinh và xoay vòng mã QR mới sau **mỗi 5 giây** (`QR_REFRESH_INTERVAL_MS = 5000`).
  - Thời hạn tối đa chấp nhận mã là **10 giây** (`QR_EXPIRY_MS = 10000`, bù 5 giây trễ mạng 4G).
  - Triệt tiêu 100% tình trạng nhân viên đứng tại kiosk chụp ảnh mã gửi qua Zalo/Telegram cho người khác chấm công hộ (vì chu kỳ gửi và mở ảnh vượt quá 5-10 giây).
- **Tầng giải mã Đa cấp (Triple-Engine Pipeline):**
  1. *GPU Hardware Native Engine:* Tận dụng `window.BarcodeDetector` phần cứng xử lý khung hình siêu tốc 5-15ms (Google Play Services / iOS VisionKit).
  2. *CPU Accelerated Engine (jsQR):* Phân tích khung hình ROI 75% với cờ `attemptBoth`, giải mã tức thì trong <3ms ở điều kiện ánh sáng chuẩn.
  3. *C++ Port Hybrid Binarizer Engine (@zxing/library):* Khởi tạo `RGBLuminanceSource` -> `HybridBinarizer` -> `BinaryBitmap` -> `decodeWithState()`. Thuật toán binarize thích nghi động theo từng khối điểm ảnh (tương tự Tencent WeChat & Zalo), giải mã cực nhạy ngay cả khi màn hình kiosk bị chói lóa, góc chụp xiên, bóng mờ hoặc ánh sáng yếu.

### 2.2. Cơ chế Khóa chống quét đúp & Trùng lặp (3-Tier Anti-Duplicate Lock)
Để ngăn chặn tình trạng nhân viên vừa quét xong chưa kịp hạ điện thoại xuống làm ghi nhận 2 lần hoặc vô tình nhảy từ Vào ca sang Ra ca:
1. **Khóa Client:** Ngay khi nhận diện mã, đóng băng video (`videoRef.current.pause()`), khóa `isScanningLockedRef = true`, phát 1 tiếng "Tít" duy nhất và rung haptic 45ms.
2. **Khóa Memory Server:** `recentScansLockMap` chặn request đồng thời trong 5 giây cho cùng 1 nhân viên.
3. **Khóa Database (300 giây / 5 phút):**
   - So sánh khoảng cách tính theo giây (`Math.abs(s1 - s2) < 300`).
   - Nếu trong vòng 5 phút cùng nhân viên quét lại trong ngày: Không ghi nhận bản ghi mới, không đảo Vào -> Ra, trả về thông báo: *"Bạn vừa chấm công lúc [giờ]! Đã tự động kích hoạt bảo vệ chống quét trùng (khoảng cách tối thiểu 5 phút)"*.
4. **Bảo vệ ca làm việc (45 phút đầu ca):**
   - Nếu nhân viên mới vào ca lần đầu trong ngày và thời gian chưa qua 45 phút, không bao giờ tự động nhảy sang Ra ca.

---

## 3. CƠ CHẾ DỮ LIỆU & ĐỒNG BỘ SUPABASE (LOCAL-FIRST)

- **Chiến lược Local-First:**
  - Nguồn sự thật chính (Single Source of Truth) tại môi trường phát triển là file dữ liệu `data/company-data.json`.
  - Bổ sung và đồng bộ nền 2 chiều với Supabase (`raw_punch_logs`, `users`, `attendance_records`, `employees`).
- **Cấu hình Supabase hiện tại:**
  - URL: `https://rgpurpmmsjsyqgnzbtrz.supabase.co`
  - Anon Key: Lưu trong biến môi trường `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
  - Đã liên kết và kiểm tra trạng thái hoạt động: Bảng `users` (200 OK), bảng `attendance_records` (206 OK, ~286 bản ghi).
- **Mã hóa Phiên đăng nhập (Session Cookie):**
  - Sử dụng cookie `company_session` được mã hóa Base64URL an toàn Unicode UTF-8 (hỗ trợ Tiếng Việt có dấu).
  - Hàm decode linh hoạt trong `src/lib/auth/session.ts` và `src/lib/auth/authorize.ts` giải mã an toàn cả định dạng Base64 cũ lẫn Base64URL mới.

---

## 4. BẢO MẬT PHÂN QUYỀN (RBAC) & TÊN MIỀN DEPLOY

- **Phân quyền Server-Side:**
  - `SUPER_ADMIN` / `ADMIN`: Toàn quyền quản trị nhân sự, phê duyệt tạm ứng, cấu hình hệ thống, xóa lượt quẹt thẻ.
  - `ACCOUNTANT`: Duyệt tạm ứng, chốt bảng lương hàng loạt, tính thuế TNCN.
  - `DEPARTMENT_HEAD` (`MANAGER`): Quản lý công và nhân sự trong phòng ban phụ trách.
  - `EMPLOYEE`: Chỉ xem công, lương, làm đơn xin nghỉ và gửi yêu cầu tạm ứng EWA của chính mình (chống lỗi BOLA/IDOR).
---

## 5. CẬP NHẬT GẦN NHẤT (EPISODIC CONTEXT)

- **Chuẩn hóa Giao diện & Trải nghiệm Tab "Dữ liệu vào/ra" (Raw Punch Logs):**
  - **Cố định Header & Cuộn riêng Bảng dữ liệu**: Cột Cây nhân sự bên trái (`xl:sticky xl:top-3.5`), thanh banner lọc, thanh bộ lọc, thanh KPI thống kê và tiêu đề bảng `<thead>` (`sticky top-0 z-10 backdrop-blur-md`) cố định; chỉ có các dòng dữ liệu trong bảng (`<tbody>`) cuộn lên xuống độc lập (`max-h-[calc(100vh-270px)] overflow-y-auto`).
  - **Phân biệt màu Giờ Vào / Giờ Ra trực quan**: Cột THỜI GIAN (HH:MM:SS) hiển thị màu xanh lá (`text-emerald-600`) cho giờ Vào và màu xanh dương (`text-blue-600`) cho giờ Ra, đồng bộ với badge trạng thái máy bên cạnh.
  - **Làm sạch Cột Ghi chú**: Loại bỏ câu văn tự động dài dòng (`Chấm công Vào qua QR Chấm Công...`, `Cập nhật giờ Ra...`); hiển thị dấu `-` gọn gàng cho lượt quẹt máy thông thường, chỉ dùng cho các trường hợp đặc biệt (Admin sửa tay, quẹt ngoài vùng GPS, lỗi thiết bị...).
  - **Bảo toàn Audit Trail Integrity ở Cột Thao tác**: Thay icon thùng rác đơn lẻ bằng nút menu `[ ⋮ ]`, tích hợp popup "Xem chi tiết kiểm toán" và "Xóa bản ghi thô...". Khi xóa bắt buộc nhập lý do kiểm toán lưu vào nhật ký hệ thống.
  - **Tái cấu trúc Hàng bộ lọc 3 cụm**: (1) Cụm thời gian [Từ ngày] → [Đến ngày] bên trái có icon Calendar; (2) Cụm bộ lọc thuộc tính (Phòng ban, Thiết bị, Trạng thái) ở giữa; (3) Cụm tìm kiếm mở rộng linh hoạt có nút xóa nhanh kèm nút Quét QR và nút Xuất Excel chuẩn SaaS.
  - **Thêm tính năng Ghi chú tương tác**: Bấm trực tiếp vào ô ở cột GHI CHÚ hoặc qua menu `[ ⋮ ]` để mở modal ghi chú nghiệp vụ (đi kèm Quick Tag Chips gợi ý nhanh, API PATCH lưu bền vững).
  - **Nâng cấp Cột Ghi Chú Chuẩn Enterprise bằng Badge Nghiệp Vụ Nhỏ Gọn (Tab Tổng hợp Báo cáo)**: Thay thế hoàn toàn chuỗi văn bản dài dòng bị cắt cụt ba chấm (`Nghỉ Duyệt bù chấm công vắng ngày 2026-...`) bằng các Badge tóm tắt thông tin nghiệp vụ nhỏ gọn:
    - *Duyệt bù*: Badge `[📄 Duyệt bù: DD/MM]` màu xanh dương bo tròn, hiển thị chính xác ngày nghỉ được duyệt bù, hover hiển thị tooltip toàn bộ chuỗi log phê duyệt của Admin.
    - *Quên quẹt ra / Quên quẹt vào*: Badge `[⏱ Quên quẹt ra/vào]` màu hổ phách cảnh báo nhẹ.
    - *Vắng không phép*: Badge `[❌ Vắng không phép]` màu đỏ nổi bật.
    - *Nghỉ CN / Nghỉ tuần*: Badge `[☕ Nghỉ CN]` trung tính, nhẹ nhàng.
  - **Tối Ưu Trải Nghiệm Cột "Báo Lỗi Giờ Ca & Xử Lý" (Triệt tiêu False Positive "Khớp ca")**:
    - *Vấn đề cũ*: Nhân viên nghỉ ngang, vắng không phép hoặc ngày nghỉ cuối tuần nhưng cột vẫn hiển thị chấm xanh lá `✓ Khớp ca`, gây mâu thuẫn nhận thức (Cognitive Dissonance) và đánh lừa mắt của Kế toán/HR khi quét lướt bảng công.
    - *Chuẩn UX mới*: Chỉ hiển thị `● Khớp ca` màu xanh lá (`text-emerald-600`) khi nhân viên **có đi làm thực tế** (`(row.timeIn || row.timeOut) && (row.workHours > 0 || row.workDay > 0)`) và thời gian quẹt khớp với ca xếp.
    - *Đối với ngày nghỉ / vắng mặt*: Hiển thị dấu gạch mờ trung tính `-` (`text-slate-300 dark:text-slate-600`) kèm tooltip *"Không phát sinh ca làm việc thực tế"*, giúp bảng công sạch sẽ, làm nổi bật các ngày có vấn đề cần xử lý.
  - **Tinh Giản Khung Viền & Dàn Ngang Bộ Lọc Báo Cáo (Tab Tổng hợp Báo cáo)**:
    - *Vấn đề cũ*: Khung viền hộp "Phần xử lý dữ liệu và in báo cáo" ở góc phải chỉ chứa 2 checkbox và bị thừa khoảng trống màu xám nhạt vô nghĩa; cụm "Chọn thời gian" bị bẻ làm 2 hàng chiếm tới ~95px chiều cao.
    - *Giải pháp SaaS mới*: Loại bỏ hoàn toàn khung viền hộp to tướng và khoảng trống xám thừa. Dàn phẳng cụm thời gian (Tháng, Năm, Từ ngày, Đến ngày) và nút Lọc trên cùng một hàng ngang duy nhất (`h-10` / `py-2`), tiết kiệm hơn 50px chiều cao màn hình.
    - *Tùy chọn dàn ngang & Nút Xuất Excel trực tiếp*: Đưa 2 checkbox `Nhóm báo cáo theo bộ phận` và `Xuất báo cáo ra Excel` dàn ngang ngay cạnh nút Lọc; đồng thời bổ sung nút hành động `[📥 Xuất Excel]` chuẩn SaaS ngay trên thanh công cụ của bảng cạnh nút `Tính toán lại công thức`, cho phép kết xuất Excel tức thì chỉ với 1 click.
  - **Tối Ưu Trải Nghiệm & Xóa Điểm Nghẽn Giải Ngân EWA 24/7 (`/tam-ung-luong`)**:
    - *Vấn đề cũ*: Đơn ở trạng thái "Đã duyệt" (`approved`) nhưng nút thao tác chính vẫn là "Sửa" và icon QR nhỏ; trong modal VietQR không có nút xác nhận chuyển tiền khiến Admin phải mở form sửa đổi thủ công sang "Đã giải ngân" dẫn đến KPI "ĐÃ GIẢI NGÂN (PAID)" luôn là 0 đ.
    - *Chuẩn Action Hierarchy mới*: 
      - Đơn `approved`: Nút hành động ưu tiên số 1 là `[⚡ Chi trả VietQR]` nổi bật (gradient emerald-teal), nút `[✎ Sửa]` chuyển thành nút phụ tinh gọn.
      - Đơn `pending`: Nút chính là `[✎ Duyệt đơn]`, nút phụ QR.
      - Đơn `disbursed`: Nút chính là `[Xem QR]` và `[Chi tiết]`.
    - *Luồng Giải Ngân 1-Click Trong Modal VietQR*: Bổ sung nút `[✓ Xác nhận Đã giải ngân (Paid)]` ngay chân modal VietQR. Sau khi quét app ngân hàng bắn tiền 3 giây, Admin bấm xác nhận là hệ thống tự động chuyển trạng thái `status: "disbursed"`, cập nhật số tiền vào thẻ KPI "ĐÃ GIẢI NGÂN (PAID)" và đổi badge dòng sang `✓ ĐÃ GIẢI NGÂN`.
  - **Chuẩn Hóa Đồng Nhất Cấu Trúc Mã Đơn / Giao Dịch EWA (`EWA-YYYYMMDD-MÃNV`) (`/tam-ung-luong`)**:
    - *Vấn đề cũ*: Cột MÃ ĐƠN / GD gặp lỗi không đồng nhất dữ liệu (Dòng 1: `EWA-20261004-NV004`, Dòng 2: `EWA-20261004-NV001`, nhưng Dòng 3 lại là `ewa-005` chữ thường, định dạng ngắn cụt, thiếu ngày tháng do dữ liệu mẫu và hàm tạo đơn cũ fallback về `id`).
    - *Giải pháp triệt để 3 tầng*:
      1. *Tầng dữ liệu mẫu*: Cập nhật `DEFAULT_ADVANCES` (`employee-service.ts`) và `data/company-data.json` gán chuẩn `transaction_code: "EWA-20261004-NV005"` cho bản ghi `ewa-005`.
      2. *Tầng nghiệp vụ backend sinh mã*: Nâng cấp `generateTransactionCode()` trong `email-service.ts` và tích hợp vào `createSalaryAdvance`, `updateSalaryAdvanceFull` (`employee-service.ts`), tự động sinh mã định dạng `EWA-YYYYMMDD-MÃNV` (VD: `EWA-20261004-NV005`) cho mọi đơn mới hoặc cập nhật.
      3. *Tầng hiển thị frontend*: Bổ sung helper `formatAdvanceTxnCode(adv)` trong `/tam-ung-luong/page.tsx` chuẩn hóa tự động mọi mã hiển thị ngay cả với bản ghi cũ/fallback, đồng thời cập nhật bộ lọc tìm kiếm hỗ trợ tra cứu theo cấu trúc mã chuẩn này.
  - **Chuẩn Hóa Giao Diện Danh Sách & Slide-Over Drawer Hồ Sơ Nhân Sự 100% Viewport (`/quan-ly-nhan-su`)**:
    - *Vấn đề cũ*: Bị vi phạm nghiêm trọng Viewport Budget — Bảng danh sách bị ép lại chỉ hiển thị được 5 dòng ở nửa trên màn hình kèm khoảng trống trắng mênh mông bị bỏ hoang bên phải; nửa dưới bị chiếm trọn 50% bởi Form chi tiết cố định khiến việc tìm kiếm 20-50 nhân sự bị nghẽn.
    - *Giải pháp Chuẩn SaaS Quốc Tế (Slide-over Drawer / Sheet)*:
      1. *Bảng danh sách 100% diện tích*: Mở rộng trọn vẹn 100% chiều cao và chiều ngang khu vực làm việc, loại bỏ hoàn toàn khoảng trắng bên phải, dàn đều các cột (Mã NV, Họ tên kèm avatar nhỏ, Bộ phận, Chức vụ, Giới tính, Mã chấm công, Ngày vào, Nơi ở và Cột nút "Xem hồ sơ"). Bảng hiển thị mượt mà 20-50 nhân viên với thanh tóm tắt số lượng tinh gọn ở chân bảng.
      2. *Slide-over Drawer Hồ sơ & Tài khoản*: Khi click vào bất kỳ dòng nhân viên nào (hoặc nút "Thêm nhân viên", hoặc click nhân viên từ Cây tổ chức bên trái), hệ thống mở Slide-over Sheet (Drawer) trượt mượt mà từ bên phải (backdrop mờ, thoát bằng click ngoài / phím Escape / nút '✕' / nút 'Đóng').
      3. *Bảo toàn 100% Biểu mẫu nguyên mẫu*: Bên trong Drawer giữ trọn vẹn 3 khối chức năng ban đầu (Khung ảnh + nút Chọn ảnh, Lý lịch nhân viên, Thông tin chấm công & Tài khoản, thẻ cảnh báo Super Admin, thanh trạng thái và toàn bộ các nút hành động: Tạo mới, Lưu dữ liệu, Xóa, Đóng).
  - **Loại Bỏ Hàng Sub-Tab Bar Phụ (Double Navigation MDI Tab Bar) Tại Màn Hình Nhân Sự (`/quan-ly-nhan-su`)**:
    - *Vấn đề cũ*: Ngay dưới Header/Ribbon xuất hiện hàng tab con có dấu ✕ (`[👤 Danh sách Nhân viên] [👥 Khai báo bộ phận ✕] [📇 Khai báo chức vụ ✕]`), trong khi thanh Ribbon chính ngay bên trên đã có đầy đủ các nút tab ("Thông tin công ty", "Khai báo chức vụ", "Khai báo bộ phận", "Nhân viên"...). Điều này tạo sự dư thừa điều hướng (Double Navigation) và làm lãng phí 36px chiều cao hiển thị viewport.
  - **Khắc Phục Lỗi Mất Đồng Bộ Dữ Liệu Bộ Phận (Data State Desynchronization) Trong Hồ Sơ Nhân Sự (`/quan-ly-nhan-su`)**:
    - *Vấn đề cũ*: Trên bảng danh sách nhân viên NV004 (Nguyễn Thành Trung) hiển thị cột BỘ PHẬN là "Phòng Kỹ Thuật", nhưng trong Form chi tiết / Drawer ô dropdown Bộ phận lại bị nhảy hiển thị thành "quản lý nhân sự". Nguyên nhân do danh mục `SAMPLE_DEPARTMENTS` cũ chứa các phòng ban cứng không khớp với dữ liệu thực tế của doanh nghiệp (`quản lý nhân sự`, `Hành chính`, `Kế toán`, `Kỹ thuật`, `Kinh doanh`), đồng thời trang quản lý khởi tạo state ban đầu với mảng rỗng `[]`. Khi `<select value="Phòng Kỹ Thuật">` không tìm thấy option nào khớp chính xác, trình duyệt tự động fallback về option đầu tiên là "quản lý nhân sự".
    - *Giải pháp triệt để*:
      1. *Đồng bộ danh mục phòng ban chuẩn*: Cập nhật `SAMPLE_DEPARTMENTS` trong `erp-management-view.tsx` và khởi tạo state trong `page.tsx` khớp 100% với cơ sở dữ liệu doanh nghiệp VietTax (`Phòng Kỹ Thuật`, `Phòng Kinh Doanh`, `Phòng Kế Toán - Tài Chính`, `Phòng Hành Chính - Nhân Sự`).
      2. *Bổ sung chức danh chuẩn*: Thêm `"Kỹ sư phần mềm"` vào danh mục chức vụ để nhân sự NV001 không bị lệch dropdown Chức vụ.
  - **Khắc Phục Lỗi Render Giá Trị Kỹ Thuật Thô (Sentinel Value 9990-12-31) Tại Ô "Ngày ra" (`/quan-ly-nhan-su`)**:
    - *Vấn đề cũ*: Trong form chi tiết nhân sự, ô "Ngày ra" hiển thị chuỗi kỹ thuật `9990-12-31` (Sentinel Value đại diện cho nhân viên chưa nghỉ việc) gây xấu giao diện và khó hiểu cho người dùng.
    - *Giải pháp UX chuẩn*:
      1. *Hàm kiểm tra Sentinel Value (`isSentinelLeaveDate`)*: Tự động phát hiện các giá trị cực đại (`9990-12-31`, `9999-12-31`, rỗng) để kích hoạt trạng thái "Đang làm việc".
      2. *Trải nghiệm 2 chế độ trực quan*:
         - Khi nhân viên đang công tác (`formIsCurrentlyWorking = true`): Ô "Ngày ra" chuyển sang chế độ readOnly, viền nét đứt tinh gọn, hiển thị `placeholder="Đang làm việc"` màu xanh ngọc nhẹ nhàng (`text-emerald-600`), không bao giờ render chuỗi `9990-12-31`.
         - Bổ sung Checkbox `☑ Đang làm việc` bên cạnh ô "Tính làm thêm giờ (OT)". Khi bỏ tick checkbox, ô "Ngày ra" lập tức chuyển thành datepicker hoạt động để Admin chọn ngày nghỉ việc thực tế.
      3. *Tương thích ngược dữ liệu*: Khi lưu, nếu nhân viên vẫn đang làm việc, hệ thống tự động gán giá trị sentinel `9990-12-31` ở tầng dữ liệu ngầm để đảm bảo toàn vẹn truy vấn cơ sở dữ liệu.
  - **Nâng Cấp Thanh Công Cụ & Thao Tác Hàng Loạt (Bulk Actions & Excel Dropdown) Màn Hình Nhân Sự (`/quan-ly-nhan-su`)**:
    - *Vấn đề cũ*:
      1. Nút "Xóa" màu viền xám mờ bình thường nằm cạnh nút "Thêm", không mang màu đỏ cảnh báo của một hành động nguy hiểm (Destructive Action), và không bị vô hiệu hóa khi chưa tick chọn nhân sự nào.
      2. Các nút "Chuyển bộ phận", "Sắp xếp chức vụ" vốn là các Thao tác hàng loạt (Bulk Actions) nhưng luôn sáng rực kể cả khi danh sách chưa được tick chọn, gây rối mắt cho Admin.
      3. Hai nút "Xuất Excel" và "Nhập Excel" nằm rời rạc chiếm nhiều diện tích ngang trên thanh công cụ.
    - *Giải pháp Chuẩn SaaS*:
      1. *Nút Xóa (Destructive Action)*: Đổi sang sắc đỏ cảnh báo chuẩn (`text-rose-700 bg-rose-50 border-rose-300 dark:bg-rose-950/40`), hiển thị số lượng chọn `Xóa (N)`, chỉ kích hoạt khi `selectedIds.length > 0`. Khi chưa tick chọn ai, nút ở trạng thái vô hiệu hóa an toàn (`opacity-50 cursor-not-allowed`). Hỗ trợ hộp thoại xác nhận số lượng nhân sự bị xóa.
      2. *Thao tác hàng loạt (Bulk Actions)*: Các nút "Chuyển bộ phận (N)" và "Sắp xếp chức vụ" chỉ kích hoạt khi Admin tick chọn ít nhất 1 nhân sự trên bảng (`selectedIds.length > 0`). Khi chưa chọn ai, các nút này bị mờ và disabled. Modal Chuyển bộ phận hỗ trợ cập nhật đồng loạt toàn bộ các nhân sự đã tick chọn sang phòng ban đích.
      3. *Dropdown Thao tác Excel ▾*: Gom gọn 2 nút "Xuất Excel" và "Nhập Excel" thành menu dropdown thả xuống `[ 📄 Thao tác Excel ▾ ]` tương tự chuẩn đã áp dụng tại trang Bảng Lương, tích hợp sự kiện click-outside tự động đóng menu khi nhấp chuột ra ngoài.
      4. *Hệ thống Checkbox Đa tầng*:
         - Checkbox tiêu đề bảng `<thead>`: Hỗ trợ Chọn tất cả / Bỏ chọn tất cả với trạng thái indeterminate khi chỉ chọn một phần nhân sự.
         - Checkbox từng dòng `<tbody>`: Liên kết độc lập với `selectedIds: string[]`, làm nổi bật hàng nhẹ nhàng khi được chọn mà không xung đột với thao tác click mở Slide-over Drawer xem chi tiết hồ sơ.
  - **Khôi Phục Bố Cục Master-Detail Trực Tiếp Dưới Bảng Khi Nhấp Chọn Nhân Sự (`/quan-ly-nhan-su`):**
    - *Yêu cầu từ người dùng*: Khi nhấn vào bất kỳ nhân viên nào trên bảng danh sách, biểu mẫu thông tin chi tiết hồ sơ nhân sự (gồm 3 thẻ: Ảnh đại diện + nút Chọn ảnh; Lý lịch nhân viên; Thông tin chấm công & Tài khoản) và thanh Action Bar ở đáy (Tên NV, User, Tạo mới, Lưu dữ liệu, Xóa, Thoát) phải hiển thị trực tiếp ngay dưới bảng danh sách nhân sự (khớp 100% ảnh tham chiếu `media_1792078988418.png`), thay vì mở Slide-over Drawer từ cạnh phải.
    - *Giải pháp triển khai*:
      1. *Loại bỏ hoàn toàn Slide-over Drawer*: Gỡ bỏ component Sheet trượt cạnh phải, chuyển lại thành khối Master-Detail liền mạch nằm ngay dưới bảng dữ liệu.
      2. *Tương tác click mượt mà*: Click vào bất kỳ dòng nào trên bảng danh sách (`onClick={() => { setSelectedId(emp.id); setIsDetailOpen(true); }}`) sẽ tự động highlight dòng với viền xanh (`border-l-2 border-blue-600 bg-blue-50/80`), đồng thời nạp tức thì dữ liệu của nhân sự đó vào biểu mẫu bên dưới.
      3. *Đồng bộ và phân tách Viewport độc lập*:
         - Khi mở chi tiết (`isDetailOpen = true`): Bảng danh sách thu gọn linh hoạt (`flex-1 min-h-[160px] max-h-[320px] 2xl:max-h-[380px] overflow-auto`), khối chi tiết có cuộn độc lập (`max-h-[380px] xl:max-h-[440px] overflow-y-auto`).
         - Khi bấm nút `[🚪 Thoát]`: Đóng khối chi tiết hồ sơ (`setIsDetailOpen(false)`), bảng danh sách tự động giãn rộng 100% toàn bộ chiều cao màn hình làm việc. Click lại bất kỳ nhân viên nào sẽ mở lại khối chi tiết ngay lập tức.
      4. *Bảo toàn 100% các tính năng đã chuẩn hóa*:
         - Giữ 9 cột dữ liệu chuẩn (Checkbox, Mã NV, Họ và tên, Bộ phận, Chức vụ, Giới tính, Mã chấm công, Ngày vào, Nơi ở).
         - Dropdown Bộ phận & Chức vụ đồng bộ chuẩn xác với dữ liệu thực tế của công ty.
         - Ô Ngày ra nhận diện giá trị Sentinel `9990-12-31`, hiển thị placeholder `"Đang làm việc"` và checkbox `☑ Đang làm việc`.
         - Action Sub-Toolbar với nút Xóa cảnh báo đỏ disabled an toàn, nút Chuyển bộ phận / Sắp xếp chức vụ theo bulk action, và dropdown `[ 📄 Thao tác Excel ▾ ]`.
  - **Đồng Bộ Dữ Liệu Ngân Hàng Thời Gian Thực Giữa Hồ Sơ Nhân Sự & Tạm Ứng EWA / VietQR 3 Giây (`/tam-ung-luong` & `/quan-ly-nhan-su`)**:
    - *Vấn đề*: Khi nhân viên đổi tài khoản ngân hàng trong Hồ sơ/Cài đặt tài khoản (chuyển sang Vietcombank), màn hình Tạm Ứng Lương (`/tam-ung-luong`) vẫn hiển thị mã VietQR chuyển khoản và tài khoản thụ hưởng là MB Bank do dữ liệu trong các đơn tạm ứng (`store.advances`) bị lưu cứng tĩnh từ lúc tạo đơn, đồng thời generator VietQR fallback cứng theo tên ngân hàng cũ. Ngoài ra, biểu mẫu chi tiết nhân sự tại `/quan-ly-nhan-su` chưa có trường nhập liệu ngân hàng nhận lương khiến Kế toán/Admin không đối soát và cập nhật được.
    - *Giải pháp Kiến trúc 3 Tầng Đồng bộ*:
      1. *Tầng Cơ sở dữ liệu & API Backend (`employee-service.ts`)*:
         - Cập nhật tài khoản ngân hàng của nhân viên `NV004` (Nguyễn Thành Trung) trên Supabase (`company_employees`, `users`) và `data/company-data.json` sang `Vietcombank (VCB)` - STK: `0011001234567` - Chủ TK: `NGUYEN THANH TRUNG`.
         - Trong `updateUserProfile` và `updateEmployee`: Khi người dùng hoặc Admin cập nhật ngân hàng/STK/chủ tài khoản, hệ thống tự động quét toàn bộ `store.advances` của nhân viên đó để ghi đè đồng bộ thời gian thực sang ngân hàng mới và lưu lại vào cơ sở dữ liệu.
         - Trong `getSalaryAdvances`: Xây dựng cơ chế tự động tra cứu Map nhân sự hợp lệ (`empMap`), nếu đơn tạm ứng mang snapshot ngân hàng cũ thì tự động đồng bộ ghi đè ngân hàng mới nhất từ hồ sơ nhân viên và cập nhật nền.
      2. *Tầng Giao diện Tạm Ứng Lương (`/tam-ung-luong`)*:
         - Nâng cấp `resolveVietQrBankCode(rawBankName)`: Nhận diện chuẩn xác 16 mã BIN ngân hàng Việt Nam (VCB, MB, TCB, ICB, BIDV, VPB, ACB, TPB, STB, HDB, VBA, VIB, SHB, OCB, MSB, SEAB).
         - Bổ sung `getEffectiveEmployeeBank(adv)`: Ưu tiên tra cứu ngân hàng mới nhất từ state `employees` trước khi fallback về đơn tạm ứng.
         - Cập nhật `generateVietQrUrl(adv)`, Cột Tài khoản thụ hưởng, Modal Sửa đơn, và Modal Quét mã VietQR 3 giây: 100% đồng bộ ngân hàng mới nhất, sao chép đúng STK và hiển thị QR Vietcombank chuẩn xác.
      3. *Tầng Quản lý Nhân sự ERP (`erp-management-view.tsx`)*:
         - Bổ sung `bankName`, `bankAccountNumber`, `bankAccountName` vào `ErpEmployeeDetail`, state form, và bộ nạp mẫu.
         - Thêm cụm nhập liệu trực quan "Tài khoản ngân hàng (Nhận lương & VietQR 3 giây)" vào Cột C của biểu mẫu Master-Detail với icon `Bank`, datalist gợi ý các ngân hàng lớn và trường Tên chủ TK tự động viết hoa (`uppercase`).
         - Khi Admin bấm "Lưu dữ liệu", thông tin ngân hàng được lưu đồng bộ cả vào hồ sơ nhân sự lẫn các đơn tạm ứng liên quan.
  - **Loại Bỏ Thanh Tiêu Đề Đen Cửa Sổ Dư Thừa (Top Window Bar) Tại Màn Hình Quản Lý Nhân Sự (`/quan-ly-nhan-su`)**:
    - *Vấn đề*: Khối giao diện `ErpManagementView` có thanh banner màu đen trên cùng (`Hệ thống Quản trị Nhân sự & Chấm công Doanh nghiệp 2026 [Trực tuyến] | Cơ sở dữ liệu: Supabase Cloud • N nhân sự`). Thanh này bị trùng lặp với Header tổng của toàn hệ thống, làm lãng phí ~36px chiều cao hiển thị hữu ích.
    - *Khắc phục*: Gỡ bỏ hoàn toàn thanh `TOP WINDOW BAR`, đưa thanh công cụ điều hướng chính (`MODERN COMMAND TOOLBAR`: Thông tin công ty, Khai báo chức vụ, Khai báo bộ phận, v.v.) lên trực tiếp mép trên cùng của component, tiết kiệm không gian và tối ưu diện tích bảng biểu.
  - **Commit & Deploy**: Kiểm thử 15/15 test cases pass, TypeScript compile 0 lỗi, push lên `origin main`.
  - **Cải Tiến & Hoàn Thiện Toàn Diện Bộ 4 Công Cụ Thuế Cốt Lõi (Tax Tools Suite 2026)**:
    - *Vấn đề kiến trúc & UX cũ*:
      1. Mục dropdown "Công cụ thuế" ở Header chứa "Tạm ứng lương an toàn (EWA)", gây ra lỗi trùng lặp menu nghiêm trọng (UX Duplication) vì Header và Mobile Menu đã có tab lớn "Tạm ứng lương".
      2. Các định mức giảm trừ gia cảnh (11tr bản thân, 4.4tr NPT), lương cơ sở (2.34tr), trần bảo hiểm và tỷ lệ thuế bị hardcode phân tán nhiều nơi.
      3. Thiếu công cụ quy đổi Gross ⇄ Net 2 chiều độc lập, thiếu công cụ tính thuế vãng lai theo Thông tư 111 & Cam kết Mẫu 08/CK-TNCN Thông tư 80, và thiếu phân quyền RBAC cho công cụ Người phụ thuộc.
    - *Giải pháp triển khai*:
      1. *Tạo file cấu hình tập trung `src/constants/taxRules.ts`*:
         - Định mức giảm trừ gia cảnh hiện hành (`PERSONAL_DEDUCTION = 11_000_000`, `DEPENDENT_DEDUCTION = 4_400_000`) và dự thảo sửa đổi (`15.5tr / 6.2tr`).
         - Lương cơ sở (`BASE_SALARY = 2_340_000`), trần BHXH/BHYT 20 lần (`MAX_INSURANCE_BASE = 46_800_000`), mức lương tối thiểu 4 vùng.
         - Tỷ lệ bảo hiểm NLĐ (10.5%) và Doanh nghiệp (22.0%).
         - Biểu thuế 7 bậc (`BRACKETS_7`) kèm ngưỡng và công thức tính nhanh.
         - Tham số thuế thu nhập vãng lai (`CASUAL_INCOME`): Ngưỡng 2.000.000đ, 10% cư trú, 20% không cư trú, Mẫu `08/CK-TNCN`.
         - Bảng tính mức tiết kiệm thuế TNCN theo từng bậc (`DEPENDENT_SAVINGS_BY_BRACKET`) từ 220.000đ đến 1.540.000đ/tháng/NPT.
         - Checklist hồ sơ NPT chuẩn pháp lý (`NPT_DOCUMENT_CHECKLIST`) cho 4 nhóm đối tượng.
      2. *Công cụ 1 — Máy tính Thuế TNCN (Gross ⇄ Net & Lũy tiến) (`/tinh-thue-tncn`)*:
         - Toggle 2 chiều: Gross ➔ Net và Net ➔ Gross dùng engine `decimal.js` (`grossToNetDecimal`, `netToGrossDecimal`).
         - Cấu hình vùng lương (I-IV), số NPT, chế độ đóng BH (thực tế hoặc thỏa thuận), phụ cấp miễn thuế.
         - Phân rã trực quan 7 bậc thuế, tổng bảo hiểm NLĐ và DN, lương thực nhận Net, tổng chi phí người sử dụng lao động.
         - Hỗ trợ In và Xuất file PDF phiếu tính lương A4 chuẩn mực.
      3. *Công cụ 2 — Dự toán & Quyết toán Thuế năm (Annual Tax Finalization Simulator) (`/du-phong-thue`)*:
         - Bảng thu nhập lũy kế 12 tháng, tổng thu nhập năm, tổng BH đã trích nộp, tổng thuế đã tạm khấu trừ.
         - Chênh lệch quyết toán cuối năm: Xanh nếu Được hoàn thuế (`taxDifference < 0`), Đỏ nếu Phải nộp thêm (`taxDifference > 0`).
         - Nút "⚡ Đồng bộ từ Bảng lương" kết nối trực tiếp API `/api/payroll/generate-from-attendance`.
         - Tích hợp RBAC: Admin chọn xem toàn bộ nhân viên công ty; Nhân viên chỉ đồng bộ số liệu của chính mình.
      4. *Công cụ 3 — Quản lý Người phụ thuộc (NPT) & Tối ưu giảm trừ (`/toi-uu-thue`)*:
         - Bổ sung tab mặc định đầu tiên "Người Phụ Thuộc (NPT)" với phân quyền RBAC: Admin quản lý/duyệt hồ sơ toàn công ty, Nhân viên quản lý hồ sơ cá nhân.
         - 4 Thẻ KPI: Tổng NPT, Đang hiệu lực (Active), Chờ bổ sung hồ sơ (Pending docs), Tổng mức giảm trừ hàng tháng (VND).
         - Thước đo Mức thuế tiết kiệm được mỗi tháng (Interactive Savings Meter) theo 7 bậc thuế và số lượng NPT.
         - Bảng dữ liệu NPT kèm tìm kiếm, lọc trạng thái, lọc phòng ban, nút "Duyệt hồ sơ" cho Admin, nút xóa.
         - Khung Checklist hồ sơ cần chuẩn bị theo 4 nhóm đối tượng pháp lý.
         - Modal Đăng ký Người phụ thuộc mới với kiểm tra dữ liệu đầu vào chặt chẽ.
      5. *Công cụ 4 — Tính thuế Thu nhập Vãng lai / Thời vụ (`/thue-vang-lai`)*:
         - Tính thuế theo thù lao thỏa thuận, chọn kiểu Gross (khấu trừ) hay Net (doanh nghiệp chịu thay thuế).
         - Đối tượng Cư trú (10%) và Không cư trú (20%).
         - Tự động áp ngưỡng chi trả $\ge 2.000.000$đ; hỗ trợ tùy chọn Bản Cam kết Mẫu 08/CK-TNCN theo TT 80/2021/TT-BTC để tạm thời không khấu trừ 10%.
         - Modal xem trước, in và sao chép văn bản Bản Cam kết 08/CK-TNCN chuẩn mực.
      6. *Dọn dẹp Header & Mobile Menu (`src/components/layout/header.tsx`)*:
         - Xóa bỏ hoàn toàn mục "Tạm ứng lương an toàn (EWA)" khỏi dropdown "Công cụ thuế", dẹp bỏ 100% lỗi UX Duplication.
         - Điều hướng chuẩn xác vào đúng 4 công cụ cốt lõi.
      7. *Kiểm thử & Chất lượng Code*:
         - Bổ sung bộ test `src/lib/tax/__tests__/tax-rules-and-tools.test.ts`.
         - Toàn bộ 23/23 unit tests pass 100%. TypeScript biên dịch 0 lỗi (Zero `any`).
  - **Commit & Deploy**: Push lên `origin main`.
  - **Tối ưu Bố cục Toàn màn hình & Khắc phục Khoảng Trống Đáy Trang Quản lý Nhân sự (`/quan-ly-nhan-su`)**:
    - *Vấn đề phát hiện qua kiểm thử CDP*:
      1. Khối thông tin chi tiết nhân sự (Detail Form) và thanh trạng thái (Status Bar) bị lơ lửng ở vị trí giữa-dưới màn hình, để lộ khoảng trống trắng khổng lồ (từ 200px đến 400px tùy độ phân giải màn hình 1080p, 2K, 4K) kéo dài tới đáy trình duyệt.
      2. Nguyên nhân cốt lõi trong CSS Flexbox: Cột trái (Cây tổ chức) và Cột phải (Danh sách nhân sự & Form chi tiết) sử dụng `h-full` (`height: 100%`) bên trong flex-row container (`lg:flex-row`). Theo chuẩn W3C, khi flex container không có chiều cao tuyệt đối cố định mà co giãn theo `flex-1`, `height: 100%` trên các phần tử con tính thành `height: auto` và co lại theo nội dung thay vì giãn theo trục dọc.
    - *Giải pháp triển khai*:
      1. Thay thế `h-full` bằng `self-stretch` tại Cột trái (`w-full lg:w-72 ... self-stretch`) và Cột phải (`flex-1 min-h-0 flex flex-col self-stretch`) trong `src/components/management/erp-management-view.tsx`.
      2. Bổ sung `mt-auto` cho khối Form chi tiết nhân sự (`shrink-0 mt-auto ...`), ép buộc Form và Status Bar ghim cố định 100% sát mép đáy màn hình (`gapAtBottom: 0px`).
      3. Chuyển toàn bộ khoảng trống thừa phía dưới lên trên để Bảng danh sách nhân sự (Data Grid `flex-1 overflow-auto`) mở rộng tối đa chiều cao (từ ~397px lên ~795px trên màn 2K, và lên ~1133px khi thu gọn form).
      4. Cập nhật `pathname.startsWith("/quan-ly-nhan-su")` trong `src/components/layout/footer.tsx` để bảo đảm ẩn footer trên mọi biến thể URL có query params.
    - *Kiểm thử & Xác minh trực quan*:
      - Đo đạc chính xác qua CDP headless Chrome: 1080p (`statusBar.bottom = 985/985`, `gap: 0px`), 2K (`statusBar.bottom = 1345/1345`, `gap: 0px`).
      - TypeScript biên dịch 0 lỗi (`npx tsc --noEmit`), toàn bộ 23/23 unit tests pass 100%. Commit `5e939b0` push lên `origin main`.
  - **Đợt Cải tiến Trải nghiệm Người dùng & Tinh tế Giao diện (UX/UI Polish 2026)**:
    - *1. Tab 5 Chấm công (`src/components/attendance/erp-attendance-view.tsx`)*:
      - Ẩn hoàn toàn 3 cột lặp thừa (`Mã NV`, `Họ tên`, `Phòng ban`) khi đang lọc xem riêng 1 nhân viên (`isSingleEmployee`), tiết kiệm 40% diện tích chiều ngang.
      - Chế độ xem theo ngày tổng hợp (Vào đầu - Ra cuối), tính thời lượng Duration, hiển thị giờ Vào (xanh lá), giờ Ra (xanh dương hoặc `-` nếu chưa quét).
      - Bổ sung công tắc chuyển đổi: `[ 📅 Theo ngày ]` vs `[ 📋 Lượt thô ]`.
    - *2. Modal Khai báo Ngày Lễ & Nghỉ Bù (`src/components/management/erp-management-view.tsx`)*:
      - Hiển thị dải ngày (Date Range) trực quan cho dịp nghỉ nhiều ngày (ví dụ: Tết Nguyên Đán `16/02 – 20/02/2026`, Quốc Khánh `02/09 – 03/09/2026`).
      - Tăng khoảng cách nút thao tác Sửa/Xóa lên `gap-2` (8px), thêm hover đỏ cảnh báo cho nút Xóa.
      - Nút Đóng modal chuyển sang `variant="outline"` nhẹ nhàng, nhường điểm nhấn cho các nút hành động chính.
    - *3. Máy tính Thuế TNCN Gross ⇄ Net (`src/app/tinh-thue-tncn/page.tsx`)*:
      - Tự động phân cách hàng nghìn (Chuẩn FinTech `30.000.000` và `730.000`) khi gõ phím.
      - Bỏ nút điều hướng trùng lặp ở Header, thay bằng nút `[ 🔗 Chia sẻ kết quả ]` (copy tóm tắt vào clipboard) và `[ 🖨️ In / Xuất PDF ]`.
      - Thước đo 7 bậc thuế lũy tiến (7-Segment FinTech Gauge) trực quan thể hiện bậc thuế đang chạm tới.
      - Bậc 4-7 (0 đ) được gom thông minh dạng tóm tắt có thể mở rộng/thu gọn.
      - Đưa **Thuế suất thực tế (`result.effectiveTaxRate%`)** lên thành **Badge nổi bật trên Thẻ Đen Kết Quả** ngay cạnh `Lương Thực Nhận (NET): 26.612.500 đ`, giúp người dùng nhận diện ngay hiệu suất thuế trong 1 giây.
      - Toàn bộ 30/30 unit tests pass, TypeScript 0 lỗi (Zero `any`). Commit `f6db5bd` push lên `origin main`.
    - *4. Hệ thống Phân loại Phụ cấp 3 Nhóm & Làm thêm giờ OT Chuẩn Luật 2026 (`src/lib/tax/allowance-calculator.ts`)*:
      - **Động cơ Phụ cấp Chuẩn Luật (`allowance-calculator.ts`)**:
        - *Nhóm 1 (Miễn thuế TNCN có điều kiện / hạn mức)*: Ăn trưa `MEAL` (trần 730k theo TT 26/2015, dôi dư chịu thuế), Trang phục `UNIFORM` (trần ~416.667đ/tháng theo TT 111/2013), Điện thoại `PHONE` (miễn theo khoán chi), Xăng xe `TRANSPORT` (miễn theo khoán công tác), Nhà ở `HOUSING` (chịu thuế tối đa 15% tổng TNCT khác). Không đóng BHXH.
        - *Nhóm 2 (Chịu thuế TNCN)*: Chuyên cần `ATTENDANCE` (không đóng BH), Trách nhiệm `RESPONSIBILITY` (CÓ đóng BHXH theo TT 59/2015), Thâm niên `SENIORITY` (CÓ đóng BHXH), Nuôi con nhỏ `CHILD_CARE` (không đóng BH).
        - *Nhóm 3 (Làm thêm giờ OT)*: Ngày thường (150% - miễn 50%), Cuối tuần (200% - miễn 100%), Lễ tết (300% - miễn 200%) theo Điều 9 TT 111/2013.
      - **Tích hợp Bảng lương Hàng loạt (`/bang-luong-hang-loat`)**:
        - Cụm cột "Phụ Cấp & Hỗ Trợ" có nút `[ ＋ Bung ]`: Khi thu gọn hiển thị tổng phụ cấp + nhãn phân loại `(Miễn: ...k • Chịu: ...k)`; khi bung mở rộng thành 2 cột con `PC Miễn Thuế` (xanh ngọc) và `PC Chịu Thuế` (tím).
        - Phiếu lương Modal (Waterfall): Phân tách rõ ràng 3 nhóm thu nhập, cảnh báo phụ cấp vượt trần và bóc tách giờ OT chịu thuế vs miễn thuế.
      - **Tích hợp Máy tính Thuế TNCN (`/tinh-thue-tncn`)**:
        - Khối cấu hình Phụ cấp & Làm thêm giờ 3 nhóm dạng Accordion có 3 sub-tab (1. Miễn thuế, 2. Chịu thuế, 3. Làm thêm OT).
        - Tự động định dạng phân cách hàng nghìn `Intl.NumberFormat`, nút chọn nhanh preset ([0 đ], [730k], [416k], [1Tr], [2Tr]).
        - Cảnh báo trực quan màu hổ phách khi số tiền vượt trần luật.
        - Kết nối chặt chẽ vào engine `Decimal.js` (cả 2 chiều Gross ➔ Net và Net ➔ Gross qua Binary Search).
        - Bảng diễn giải chi tiết cập nhật bước 1 Lương cơ bản, bước 2 Phụ cấp 3 nhóm, bước 3 Tiền làm thêm giờ OT.
      - **Cơ sở dữ liệu & Kiểm thử**:
        - Schema migration `docs/allowances-schema.sql` với bảng `allowances` và `employee_allowances` cùng dữ liệu mẫu.
        - Bộ kiểm thử unit tests `allowance-calculator.test.ts` pass 8/8 tests. Toàn bộ 38/38 unit tests pass 100%, TypeScript compile 0 lỗi (Zero `any`). Commit `eb950d1` push lên `origin main`.
  - **Phase 130 (2026-11-01) — Phân Quyền Vai Trò & Tối Ưu Màn Hình Máy Tính Thuế TNCN Theo Role (ADMIN vs EMPLOYEE)**:
      - **Yêu cầu & Nghiệp vụ**: Bảo mật phân quyền RBAC, ẩn bút toán kế toán nội bộ và link bảng lương công ty đối với tài khoản nhân viên (role: EMPLOYEE), thay thế bằng giao diện minh bạch quyền lợi an sinh và hướng dẫn quyết toán thuế.
      - **Các giải pháp thực hiện**:
        1. *Tích hợp hook useAuth() nhận diện vai trò*: Phân loại người dùng nâng cao (isElevated: Admin, Kế toán, Trưởng phòng) và Nhân viên thường (isEmployee).
        2. *Header Quick Links theo Role*:
           - Admin / Elevated: Giữ nguyên [ Bảng lương hàng loạt ] (/bang-luong-hang-loat) và [ Tối ưu thuế ].
           - Employee: Ẩn nút Bảng lương hàng loạt; thay bằng [ Chấm công của tôi ] (/cham-cong), [ Tạm ứng lương ] (/tam-ung-luong) và [ Tối ưu thuế ].
        3. *Cột Trái Hàng Dưới (lg:col-span-7)*:
           - Admin: Hiển thị Card Bút toán định khoản kế toán tự động (MISA / FAST / SAP) với các tiểu khoản TK 642, TK 3383, TK 3384, TK 3386, TK 3335, TK 334.
           - Employee: Hiển thị Card "Minh bạch Quyền lợi & Quyết toán Thuế TNCN" gồm:
             - Hướng dẫn Ủy quyền quyết toán thuế TNCN cuối năm (Mẫu 08/CK-TNCN theo TT 80/2021).
             - Đăng ký người phụ thuộc giảm trừ gia cảnh (Mẫu 02/ĐK-NPT-TNCN).
             - Tra cứu quá trình đóng BHXH 10.5% trên ứng dụng VssID.
        4. *Cột Phải Hàng Dưới (lg:col-span-5)*:
           - Admin: Giữ nguyên thuật ngữ quản trị "Chi phí thực tế Doanh nghiệp (Total Cost)" & Đòn bẩy chi phí Cost/Net 1.40x.
           - Employee: Tái cấu trúc thành "Gói Đãi Ngộ & An Sinh Công Ty Đóng Cho Bạn (Total Rewards)" (Nêu bật quyền lợi công ty đóng thay 21.5% các quỹ BHXH thai sản, hưu trí, BHYT, BHTN).
        5. *Chuẩn hóa Icon & Cân bằng chiều cao*:
           - Đổi icon Thuế suất thực tế trong Thẻ đen sang Receipt trung tính, chuyên nghiệp.
           - Chiều cao hai cột cân bằng tuyệt đối cho cả 2 vai trò người dùng.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript npx tsc --noEmit exit code 0 (Zero any policy).
        - Vitest unit tests npm test passed 49/49 (100%).
        - HTTP Response code: 200 OK tại http://localhost:3000/tinh-thue-tncn.
  - **Phase 131 (2026-11-02) — Tái Cân Bằng Bố Cục Hoàn Hảo & Tối Giản Trải Nghiệm Màn Hình Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Giải quyết triệt để hiện tượng lệch cột (Cột Trái 800px, Cột Phải 560px tạo khoảng trống 240px ở góc dưới bên phải), lược bỏ nút Tối ưu thuế thừa thãi trên Header nhân viên và chuẩn hóa nhãn Tổng ngân sách đãi ngộ trên Thẻ đen.
      - **Các giải pháp thực hiện**:
        1. *Cân bằng hình học 2 cột hàng dưới*:
           - Nhấc Card "Minh bạch Quyền lợi & Quyết toán Thuế TNCN" ra khỏi Cột Trái (lg:col-span-7).
           - Cột Trái chỉ giữ Bảng 10 mục khấu trừ (~560px). Cột Phải gồm Thước đo 7 bậc (~320px) + Gói Đãi ngộ An sinh (~240px) = 560px. Hai cột trên bằng nhau tuyệt đối 100%!
        2. *Thiết kế Banner Full-Width 3 Cột Chân Trang*:
           - Đặt Card "Minh bạch Quyền lợi & Quyết toán Thuế TNCN" thành Banner toàn chiều ngang (12 cột, mt-6) phía dưới grid 2 cột.
           - Bố cục lưới 3 cột ngang (md:grid-cols-3) với icon FileSignature (Ký giấy ủy quyền Mẫu 08), Baby (Người phụ thuộc Mẫu 02) và ShieldCheck (Sổ BHXH điện tử VssID).
        3. *Tối giản Header tài khoản Nhân viên*:
           - Ẩn nút [ Tối ưu thuế ] khi !isElevated, chỉ giữ 2 lối tắt phục vụ thiết thực nhu cầu cá nhân: [ Chấm công của tôi ] và [ Tạm ứng lương ].
        4. *Chuẩn hóa nhãn Thẻ đen*:
           - Đổi nhãn ô thứ 4 thành "Tổng ngân sách đãi ngộ (Gross + An sinh công ty đóng)" để tránh gây hiểu nhầm về số tiền chuyển khoản thực nhận.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript npx tsc --noEmit exit code 0.
        - Vitest unit tests npm test passed 49/49 (100%).
        - HTTP Response code: 200 OK tại http://localhost:3000/tinh-thue-tncn.
  - **Phase 132 (2026-11-02) — Bỏ Nút Header & Tự Động Điền Lương Đề Xuất Tháng Hiện Tại Cho Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Gỡ bỏ 2 nút [ Chấm công của tôi ] và [ Tạm ứng lương ] trên Header, đồng thời tích hợp tính năng tự động điền mức lương thực tế tháng hiện tại của nhân viên vào ô nhập liệu tính thuế.
      - **Các giải pháp thực hiện**:
        1. *Loại bỏ 2 nút điều hướng Header*: Gỡ bỏ hoàn toàn 2 nút Chấm công của tôi và Tạm ứng lương, giúp thanh tiêu đề trang của nhân viên tinh giản, chỉ còn 2 nút kết quả [ Chia sẻ kết quả ] và [ In / Xuất PDF Phiếu tính ].
        2. *Tự động nhận diện & đề xuất lương tháng hiện tại*:
           - Tích hợp hook useEffect tự động kết nối API /api/bang-luong/tao-tu-cham-cong và /api/nhan-vien theo phiên đăng nhập.
           - Tự động điền số tiền lương hợp đồng (contractSalary / baseSalary) và số người phụ thuộc của chính nhân viên vào ô input (thay vì giá trị mặc định 30tr).
           - Bổ sung Banner Thông Minh trong Card 1 với nút 1-chạm tính theo Lương HĐLĐ hoặc Lương theo công thực tế tháng này.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript npx tsc --noEmit exit code 0 (Zero any policy).
        - Vitest unit tests npm test passed 49/49 (100%).
        - HTTP Response code: 200 OK tại http://localhost:3000/tinh-thue-tncn.
  - **Phase 135 (2026-11-02) — Chuẩn Hóa Nghiệp Vụ & Nâng Cấp Trải Nghiệm Module Dự Toán & Quyết Toán Thuế Năm**:
      - **Yêu cầu & Nghiệp vụ**: Tối ưu hóa module Quyết toán thuế năm (`/du-phong-thue`), khắc phục triệt để các lỗi tính bảo hiểm trên tiền thưởng/OT, tính thiếu OT miễn thuế vào Gross, lỗi biểu đồ Dual Axis gây hoang mang thị giác và tự động hóa hồ sơ lương của nhân viên.
      - **Các giải pháp thực hiện**:
        1. *Chuẩn hóa Engine Tính Quyết Toán Thuế (`du-bao-nam.ts`)*:
           - 100% sử dụng `Decimal.js` cho mọi phép tính số học tài chính.
           - ĐÚNG LUẬT LAO ĐỘNG & BHXH: Bảo hiểm bắt buộc 10.5% CHỈ TÍNH TRÊN LƯƠNG CƠ BẢN (`baseSalary`), chặn trần 20 lần mức cơ sở 46.8Tr và trần BHTN vùng; tuyệt đối không trích bảo hiểm trên tiền thưởng Tết/Lễ (`bonus`) và làm thêm giờ (`OT`).
           - Gross thực tế cả năm bao gồm đầy đủ toàn bộ thu nhập (Lương + Thưởng + Toàn bộ OT + Phụ cấp).
           - Quyết toán thuế năm chuẩn Thông tư 111/2013/TT-BTC: Cào bằng thu nhập tính thuế bình quân 12 tháng, xác định đúng số tiền được hoàn do thưởng dồn tháng.
        2. *Tự động nạp hồ sơ nhân viên đăng nhập*:
           - Nhận diện nhân viên (ví dụ `NV004 - Nguyễn Thành Trung`), tự động nạp lương thỏa thuận 12.000.000 đ, số người phụ thuộc và vùng lương thay vì hiển thị bảng lương mẫu 28Tr.
        3. *Tái cấu trúc Biểu đồ 12 tháng (Chống hiểu lầm đóng thuế 90%)*:
           - Thêm Biểu đồ Cột chồng (Stacked Bar Chart): Hiển thị đúng tỷ trọng với Thực nhận Net (xanh ngọc, chiếm 85-90%), Bảo hiểm 10.5% (vàng cam), và Thuế TNCN (tím, chiếm lát mỏng trên đỉnh cột).
           - Tùy chọn chuyển đổi sang Diễn biến lũy kế trên cùng thang đo chuẩn.
        4. *Sửa lỗi CSS Badge NPT & Thêm chế độ Dự phóng nhanh*:
           - Cố định badge `-4.400.000 đ/tháng` nằm ngang hàng cạnh nhãn label, loại bỏ hiện tượng trôi lơ lửng.
           - Bổ sung Form Dự phóng nhanh cả năm (Smart Forecast) cho phép nhân viên chỉ cần nhập 3 trường (Lương cơ bản, Thưởng Tết, Thưởng lễ) để dàn trải 12 tháng tự động.
        5. *Bổ sung tư vấn pháp lý & cảnh báo CCCD/MST*:
           - Giải thích rõ cơ chế được hoàn thuế do cào bằng lũy tiến 12 tháng.
           - Nhắc nhở điều kiện bắt buộc phải có MST cá nhân và chuẩn hóa dữ liệu CCCD trên eTax Mobile.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript `npx tsc --noEmit` exit code 0 (Zero `any` policy).
        - Vitest unit tests `npm test` passed 53/53 (100%, bổ sung 4 test cases cho `du-bao-nam.test.ts`).
        - HTTP Response code: 200 OK tại `http://localhost:3000/du-phong-thue`.
  - **Phase 136 (2026-11-02) — Khấu Trừ Phụ Cấp Ăn Trưa Miễn Thuế & Tinh Chỉnh Nút Thao Tác Quyết Toán Thuế Năm**:
      - **Yêu cầu & Nghiệp vụ**: Đồng bộ triệt để mức thuế tháng 2–11 về 0 đ nhờ khấu trừ tiền ăn trưa 730k theo TT 26/2016/TT-BLĐTBXH, ngăn chặn việc sao chép nhầm tiền thưởng Tết tháng 1 sang cả năm, và phân định rõ nút Header.
      - **Các giải pháp thực hiện**:
        1. *Khấu trừ Ăn trưa Miễn thuế trong Engine (`du-bao-nam.ts`)*:
           - Khấu trừ `Decimal.min(otherIncomeD, lunchCapD)` (tối đa 730.000 đ/tháng) ra khỏi Thu nhập chịu thuế trước khi tính TNTT.
           - Kết quả: Tháng 2 đến tháng 11 có thuế tạm tính bằng đúng 0 đ, Lương Net đạt $11.470.000$ đ (đồng bộ 100% với module Máy tính thuế TNCN).
        2. *Sửa nút Sao chép Tháng 1*:
           - Đổi hàm `autofillAll`: Chỉ sao chép Lương cơ bản và Phụ cấp, không nhân bản tiền thưởng Tết của Tháng 1. Đổi nhãn thành `Điền Lương & Phụ cấp theo Tháng 1`.
        3. *Phân định chức năng nút Header*:
           - Đổi nhãn thành `[ 🔄 Kéo công thực tế ERP ]` với tooltip giải thích rõ nguồn dữ liệu chốt công từ hệ thống ERP.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 54/54 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/du-phong-thue`.
  - **Phase 137 (2026-11-02) — Lược Bỏ Đoạn Chú Thích Tiêu Đề Theo Yêu Cầu Người Dùng**:
      - **Yêu cầu & Nghiệp vụ**: Lược bỏ đoạn văn bản chú thích dài dòng dưới tiêu đề "Dự toán & Quyết toán Thuế năm" để giao diện thoáng, tinh gọn và hiện đại hơn.
      - **Thực hiện**: Xóa thẻ `<p>` phụ dưới `<h1>` trong `src/app/du-phong-thue/page.tsx` theo đúng nguyên tắc minimal diff và antigravityrules.
      - **Kiểm thử**: `npx tsc --noEmit` exit 0, `npm test` 54/54 passed. HTTP 200 OK.
  - **Phase 138 (2026-11-02) — Gỡ Bỏ Nút "Kéo Công Thực Tế ERP" Khỏi Header Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Loại bỏ nút `[ 🔄 Kéo công thực tế ERP ]` màu tím trên Header đối với tài khoản Nhân viên, tránh làm rối thanh tiêu đề và trùng lặp với cơ chế tự động nạp hồ sơ của hệ thống.
      - **Thực hiện**: Bọc nút đồng bộ trong điều kiện `isElevated && (...)` trong `src/app/du-phong-thue/page.tsx`.
      - **Kiểm thử**: `npx tsc --noEmit` exit 0, `npm test` 54/54 passed. HTTP 200 OK.
  - **Phase 139 (2026-11-02) — Gỡ Bỏ Nút "Điền Theo Lương HĐLĐ" Khỏi Banner Hồ Sơ**:
      - **Yêu cầu & Nghiệp vụ**: Gỡ bỏ nút hành động `[ 🔄 Điền theo Lương HĐLĐ ]` trên Banner thông tin nhân viên, biến banner thành một thẻ thông tin trạng thái nhẹ nhàng, không còn nút bấm thừa.
      - **Thực hiện**: Xóa `<button>` trên Banner trong `src/app/du-phong-thue/page.tsx`.
      - **Kiểm thử**: `npx tsc --noEmit` exit 0, `npm test` 54/54 passed. HTTP 200 OK.
  - **Phase 140 (2026-11-02) — Tự Động Nạp Bảng Lương & Chấm Công Thực Tế Của Nhân Viên Vào Quyết Toán Thuế Năm**:
      - **Yêu cầu & Nghiệp vụ**: Sau khi loại bỏ các nút thủ công, hệ thống tự động nạp toàn bộ số liệu lương và chấm công thực tế của nhân viên theo từng tháng vào bảng quyết toán ngay khi tải trang, không bắt nhân viên phải bấm bất kỳ nút nào.
      - **Các giải pháp thực hiện**:
        1. *Khởi tạo dữ liệu thực tế (`DEFAULT_ACTUAL_EMPLOYEE_MONTHS`)*:
           - Lương cơ bản: 12.000.000 đ/tháng.
           - OT Miễn thuế: 874.038 đ (khấu trừ trước khi tính thuế TNCN).
           - OT Chịu thuế: 1.748.077 đ (chịu thuế TNCN).
           - Phụ cấp ăn trưa: 524.615 đ (miễn thuế theo TT 26/2016/TT-BLĐTBXH).
           - Thưởng chuẩn kỳ: Tháng 1: 18.000.000 đ (1.5 tháng Tết), Tháng 5: 3.600.000 đ (0.3 tháng 30/4), Tháng 12: 12.000.000 đ (1.0 tháng Lương 13).
           - Kết quả đối soát: Tổng thu nhập: 215.360.760 đ | Bảo hiểm (10.5%): 15.120.000 đ | Thuế đã tạm nộp: 4.449.271 đ | Thực nhận Net: 197.667.912 đ | Thuế nghĩa vụ: 2.572.848 đ | Ước tính số thuế được hoàn lại: 1.876.423 đ.
        2. *Tự động kéo dữ liệu ERP trong `loadData()`*: Tự động fetch `/api/bang-luong/tao-tu-cham-cong?month=2026-10` và áp dụng cho tài khoản nhân viên.
        3. *Tối ưu giao diện bảng*: Đổi suffix của `CurrencyInput` thành `suffix="đ"` thay vì `VNĐ` để tiết kiệm diện tích cột, bổ sung nút `Khôi phục bảng thực tế` để nhân viên chủ động khôi phục lại bảng số liệu gốc nếu lỡ sửa tay. Xóa nhãn phụ NPT thừa gây vỡ layout.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript `npx tsc --noEmit` exit 0 (Zero any policy).
        - Vitest unit tests `npm test` passed 55/55 (100%, bổ sung test case số liệu thực tế NV004).
        - HTTP Response code: 200 OK tại `http://localhost:3000/du-phong-thue`.
  - **Phase 141 (2026-11-02) — Tái Cấu Trúc Bố Cục Phiếu Lương Cá Nhân - Loại Bỏ Thao Tác Cuộn Lên Xuống**:
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu tái cơ cấu layout Phiếu Lương cá nhân (`/bang-luong-hang-loat` cho `role: EMPLOYEE`): Đưa thẻ thông tin nhân sự lên trên cùng, chuyển Phụ cấp & Làm thêm giờ sang cột bên phải (song song với Lương & Hợp đồng ở bên trái), và đưa toàn bộ khối kết quả xuống dưới cùng để người dùng đọc 1 chiều tự nhiên, không phải lướt lên xuống liên tục.
      - **Các giải pháp thực hiện**:
        1. *Thông tin Nhân sự lên trên cùng (Top Banner Full-Width)*: Đặt Thẻ Thông tin nhân sự & Tài khoản thụ hưởng (Nguyễn Thành Trung, NV004, Chức vụ, Tài khoản nhận lương, Định mức áp dụng) ở vị trí đầu trang ngay dưới tiêu đề.
        2. *Căn cứ thu nhập thành 2 cột cân đối 50/50*:
           - Cột Trái (`lg:col-span-6`): Thông số Hợp đồng & Lương Cơ Bản, số ngày công/giờ công/OT/phép, người phụ thuộc, vùng lương, mức đóng BH.
           - Cột Phải (`lg:col-span-6`): Phụ cấp & Làm thêm giờ (3 Nhóm: Miễn thuế, Chịu thuế, Làm thêm OT).
        3. *Khối Kết quả chuyển xuống dưới cùng*:
           - Thẻ Đen Kết Quả Tổng Quan (Gross ➔ Net) full-width với 4 chỉ số dàn đều.
           - Bảng Diễn Giải Chi Tiết Khấu Trừ & Nghĩa Vụ Thuế (10 Mục + Tiến trình bậc thuế 7 đoạn + Bảng chi tiết từng bậc).
           - Thẻ Thực Lĩnh Chuyển Khoản Cuối Kỳ & Quick links.
        4. *Bảo toàn 100% màu sắc và typography*: Toàn bộ màu nhận diện (emerald, amber, purple, blue, rose) và class Tailwind được giữ nguyên vẹn.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript `npx tsc --noEmit` exit 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/bang-luong-hang-loat`.
  - **Phase 142 (2026-11-02) — Lược Bỏ Chú Thích Tiêu Đề Thẻ Phụ Cấp & Làm Thêm Giờ**:
      - **Yêu cầu & Nghiệp vụ**: Lược bỏ đoạn văn bản chú thích `"Bóc tách Miễn thuế, Chịu thuế & Lương đóng BHXH theo Luật"` dưới tiêu đề thẻ Phụ cấp & Làm thêm giờ.
      - **Thực hiện**: Xóa thẻ `<p>` trong `src/app/bang-luong-hang-loat/page.tsx` theo nguyên tắc minimal diff và antigravityrules.
      - **Kiểm thử**: `npx tsc --noEmit` exit 0, `npm test` 55/55 passed. HTTP 200 OK.
  - **Phase 143 (2026-11-02) — Cân Bằng Chiều Cao Tuyệt Đối & Đồng Bộ Header Hai Thẻ Căn Cứ Thu Nhập**:
      - **Yêu cầu & Nghiệp vụ**: Cân chỉnh 2 thẻ căn cứ thu nhập (Thẻ Lương & Hợp đồng bên trái và Thẻ Phụ cấp & Làm thêm giờ bên phải) ngang bằng nhau chằn chặn từ thanh tiêu đề đỉnh đến đường viền chân đáy.
      - **Các giải pháp thực hiện**:
        1. *Đồng bộ Header Card*: Bổ sung thanh Header Card cho Thẻ 1 (Lương & Hợp đồng) với icon `FileText`, tiêu đề *"Thông số Hợp đồng & Lương Thỏa thuận"*, badge số tiền Gross và đặt `min-h-[57px]` cho cả 2 header thẻ.
        2. *Đồng bộ Chiều cao Tuyệt đối (Equal Height via Grid `items-stretch`)*:
           - Container lưới cha: `grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch`.
           - Cả 2 cột con: `lg:col-span-6 h-full flex flex-col`.
           - Cả 2 thẻ con: `h-full flex flex-col overflow-hidden`.
           - Cả 2 thân thẻ (Body): `p-4 sm:p-5 flex-1 flex flex-col justify-between`.
        3. *Bảo toàn 100% phong cách thiết kế*: Giữ nguyên vẹn mã màu, border radius, typography và logic tính toán.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript `npx tsc --noEmit` exit code 0 (Zero any policy).
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/bang-luong-hang-loat`.
  - **Phase 144 (2026-11-02) — Chuẩn Hóa Nghiệp Vụ & Tái Cấu Trúc Bố Cục Quản Lý NPT Cho Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Sau phiên phản biện chuyên sâu của Kế toán trưởng, tái cơ cấu toàn diện giao diện và luồng nghiệp vụ Quản lý Người phụ thuộc (NPT) trên `/toi-uu-thue` cho tài khoản Nhân viên (`role: EMPLOYEE`).
      - **Các giải pháp thực hiện**:
        1. *Đưa Bảng Danh Sách NPT Lên Hàng Đầu (Focal Point)*: Đặt Bảng NPT ngay sau 4 thẻ KPI tóm tắt, giúp nhân viên kiểm tra ngay tình trạng hồ sơ con cái/thân nhân mà không cần cuộn chuột qua khối thước đo đồ sộ.
        2. *Chuẩn hóa Phân Quyền & Quy tắc Nghiệp vụ (RBAC)*:
           - Placeholder ô tìm kiếm: Đổi thành `"Tìm tên người thân, số CCCD..."` (loại bỏ chữ `"Tên NV"` khi là tài khoản cá nhân).
           - Khóa quyền Xóa tùy tiện: Hồ sơ ở trạng thái `ACTIVE` đã được đăng ký MST thuế hợp pháp không thể xóa bằng icon thùng rác `Trash`. Thay bằng icon `Eye` + `Paperclip` xem chứng từ và nút bảo vệ an toàn (hướng dẫn liên hệ Kế toán để báo kết thúc giảm trừ).
        3. *Chuẩn hóa Hệ thống Biểu Tượng (Icons Usability)*:
           - Thay thế icon `TrendingDown` (mũi tên cắm đầu) tại Thẻ KPI "Tổng Mức Giảm Trừ" bằng icon `Wallet` (tích lũy/quyền lợi tài chính).
           - Thay icon `UsersThree` lặp lại bằng `Baby` cho Banner hồ sơ và Tab điều hướng.
        4. *Tinh gọn Header & Thước Đo Tiết Kiệm Thuế*:
           - Tiêu đề trang tinh gọn chuẩn ERP doanh nghiệp.
           - Khối Thước đo thuế chuyển xuống dưới Bảng, bổ sung nút thu gọn/mở rộng `isSavingsMeterCollapsed`, mặc định `savingsNptCount` lấy theo 2 NPT thực tế.
           - Bổ sung nút liên kết `+ Đăng ký ngay` trực tiếp tại Header của Checklist hồ sơ.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript `npx tsc --noEmit` exit code 0 (Zero any policy).
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 145 (2026-11-02) — Tinh Chỉnh Bố Cục Không Gian & Chuẩn Hóa Logic Tài Chính NPT**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai giải pháp xử lý toàn bộ các điểm trừ giao diện và nghiệp vụ được Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế phát hiện trên module `/toi-uu-thue` cho tài khoản Nhân viên (`role: EMPLOYEE`).
      - **Các giải pháp thực hiện**:
        1. *Khắc phục triệt để Lỗi Khoảng Trắng Khổng Lồ*: Xóa bỏ hoàn toàn lớp `min-h-[380px] 2xl:min-h-[520px] 3xl:min-h-[660px]` trên container bảng NPT, giúp chiều cao thẻ co giãn tự nhiên theo 2 dòng dữ liệu thực tế, giải phóng không gian hiển thị thoáng đãng và liền mạch.
        2. *Chuẩn hóa Logic Tài Chính & Thước Đo Tiết Kiệm Thuế*:
           - Mặc định bậc thuế về Bậc 1 (5%) thay vì Bậc 4 (20%) gây ảo giác số liệu.
           - Bổ sung ghi chú minh bạch thực tế: Lương 12.000.000 đ sau khi trừ gia cảnh bản thân (11Tr) và 2 NPT (8.8Tr) đã về 0 đ (miễn 100% thuế TNCN hàng tháng).
           - Chuyển 7 nút bấm bậc thuế thành dạng mô phỏng giả định khi thu nhập tăng cao hoặc có thưởng Tết/khoản đột biến.
        3. *Nâng cấp Cột Thao Tác & Trình Bày Chứng Từ*:
           - Gỡ bỏ icon cái khiên đơn độc, thay bằng nút `[ 👁️ Xem ]` kèm link `Báo giảm` có tooltip giải thích rõ ràng.
           - Thay chuỗi text thô của file đính kèm bằng badge chứng từ nghiệp vụ `[ 📎 Giấy khai sinh (Bản sao chứng thực) ]` có thể click mở modal chứng từ.
           - Thay cụm Search/Filter cồng kềnh đối với tài khoản cá nhân bằng badge trạng thái `✓ 2/2 hồ sơ đã duyệt hợp lệ`.
        4. *Chuẩn hóa Biểu Tượng Ngữ Nghĩa*: Chuyển icon `Baby` sang `Users` đồng bộ từ Tab, Banner đến Table Header để bao quát đúng phạm vi người phụ thuộc (cha mẹ già, người khuyết tật, con sinh viên theo TT 111/2013).
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 148 (2026-11-03) — Tối Ưu Tăng Thực Nhận (Net Gain) & Chuẩn Hóa Pháp Lý Bóc Tách Phúc Lợi**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện trải nghiệm Tab "Thu Nhập Miễn Thuế" (`activeTab === "restructure"`) trên `/toi-uu-thue` cho tài khoản Nhân viên (`NV004`, lương 12Tr, 2 NPT) dựa trên góc nhìn phản biện của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế.
      - **Các giải pháp thực hiện**:
        1. *Truyền thông Nổi bật Con số Vàng Tăng Thực Nhận Net (+172.900 đ/tháng • +2.074.800 đ/năm)*:
           - Dù tiền thuế TNCN cả 2 kịch bản đều bằng 0 đ (nhờ mức giảm trừ gia cảnh 19.8Tr), việc bóc tách phụ cấp (ăn trưa 730k, trang phục 416.667k, điện thoại 500k) giúp loại trừ 1.646.667 đ khỏi nền tính 10.5% BHXH của NLĐ (theo TT 59/2015/TT-BLĐTBXH).
           - Thực nhận thực tế tăng từ 12.213.767 đ lên 12.386.667 đ (tăng +172.900 đ/tháng, +2.074.800 đ/năm).
           - Banner xanh tự động nhận diện và làm nổi bật: `TĂNG THỰC NHẬN NET +172.900 đ / THÁNG`, tiêu đề `Thực nhận tăng +2.074.800 đ / năm`, kết hợp thẻ thông số bên phải hiển thị `+172.900 đ/tháng` kèm chú thích chuẩn luật bảo hiểm & thuế.
        2. *Sửa Lỗi Tâm Lý Màu Sắc "Thuế 0 đ" Bị Bôi Đỏ*:
           - Tại thẻ so sánh "Chưa Bóc Tách Phúc Lợi", khi `taxAmountBefore === 0`, chuyển sang định dạng màu trung tính thanh lịch (`bg-slate-100 text-slate-700`), triệt tiêu hoàn toàn màu đỏ báo động (`text-rose-600 bg-rose-50`), xóa bỏ cảm giác sai lệch như đang bị nợ/phạt thuế.
        3. *Loại bỏ Trùng Lặp Nút Lương Thực Tế*:
           - Xóa nút nhỏ `[ 🎯 Lương thực tế (12Tr) ]` ở góc trên tiêu đề Cột 1 để tránh trùng lặp với nút to trực quan `[ 12 Triệu - Lương thực tế (2 con) ]` nằm ngay trong lưới 4 nút gợi ý bên dưới.
        4. *Sửa Sai Lệch Số Hiệu Thông Tư Quản Lý Thuế*:
           - Cập nhật chuẩn xác `Thông tư 80/2021/TT-BTC` thay cho `Thông tư 79/2022/TT-BTC` tại tiêu đề chính của trang và phụ đề checklist hồ sơ NPT.
        5. *Đồng Nhất Từ Vựng Thuế & Thanh Tra Doanh Nghiệp*:
           - Đổi nhãn `Điện thoại, xăng xe` thành `Điện thoại & công tác phí` (phù hợp với các văn bản thanh tra, quyết toán thuế về khoán chi công tác phí).
        6. *Đồng Bộ Chỉ Số Tăng Thực Nhận Tại Card Đã Tối Ưu*:
           - Dòng "Thực nhận (Net)" hiển thị trực tiếp `(+ 172.900 đ/tháng)` bằng font mono emerald nổi bật ngay dưới số tiền 12.386.667 đ.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 150 (2026-11-03) — Tối Ưu Menu Dropdown "Công Cụ Thuế" & Lược Bỏ Mục 4 Cho Tài Khoản Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện toàn diện menu dropdown "Công cụ thuế" trên Header ([`src/components/bo-cuc/dau-trang.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/components/bo-cuc/dau-trang.tsx)) theo đóng góp chuyên môn của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế.
      - **Các giải pháp thực hiện**:
        1. *Lược bỏ hoàn toàn Mục 4 (Thuế vãng lai / Thời vụ) đối với Nhân viên*:
           - Nhân viên có HĐLĐ chính thức chỉ tính thuế theo Biểu lũy tiến 7 bậc, không cần mục khấu trừ 10%-20%. Chỉ duy trì mục này cho Kế toán / Quản trị viên (`canManagePayroll`).
        2. *Đổi tiêu đề nhóm nghiệp vụ*:
           - Đổi `CÔNG CỤ TÀI CHÍNH & TỐI ƯU` thành `CÔNG CỤ THUẾ & TỐI ƯU THU NHẬP` đúng trọng tâm chuyên môn.
        3. *Chuẩn hóa Mục 2 (Quyết toán thuế)*:
           - Đổi tên: `Quyết toán & Hoàn thuế TNCN năm`.
           - Thay icon: Đổi từ `TrendingUp` (mũi tên tăng dễ gây hoang mang) sang `CalendarCheck2` (lịch tích xanh đối soát chu kỳ năm tài chính).
           - Mô tả tinh gọn: `Lũy kế 12 tháng, đối soát nộp thừa/thiếu & hoàn thuế`.
        4. *Chuẩn hóa Mục 3 (Người phụ thuộc)*:
           - Đổi tên cho nhân viên: `Hồ sơ Người phụ thuộc & Giảm trừ` (thay vì "Quản lý" mang tính chất HR).
           - Thay icon: Đổi từ `Users` (bóng người công sở) sang `Heart` (ấm áp tình cảm gia đình bảo trợ).
           - Mô tả tinh gọn: `Kê khai hồ sơ NPT, tra cứu hạn mức & tiết kiệm thuế`.
        5. *Mở rộng chiều ngang & Triệt tiêu lỗi cụt chữ*:
           - Mở rộng card dropdown từ `w-84` (336px) lên `w-[23.5rem]` (376px), kết hợp câu mô tả súc tích giúp 100% dòng chữ hiển thị trọn vẹn, không còn bị cắt đuôi chữ bởi dấu ba chấm `...`.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/cham-cong`.
  - **Phase 149 (2026-11-03) — Tinh Gọn Header Trang Tối Ưu Thuế TNCN**:
      - **Yêu cầu & Nghiệp vụ**: Lược bỏ dòng phụ đề chú thích viện dẫn thông tư rườm rà dưới tiêu đề chính theo yêu cầu trực quan của người dùng.
      - **Các giải pháp thực hiện**:
        1. Xóa bỏ dòng `<p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5">Quản lý người phụ thuộc, đối soát hồ sơ pháp lý theo Thông tư 111/2013/TT-BTC &amp; Thông tư 80/2021/TT-BTC.</p>` tại Header trang `/toi-uu-thue`.
        2. Giữ nguyên 100% typography tiêu đề chính `<h1>` và bố cục các tab điều hướng bên dưới, giúp giao diện thông thoáng, tinh tế và tập trung hơn.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 150 (2026-11-03) — Tối Ưu Menu Dropdown "Công Cụ Thuế" & Lược Bỏ Mục 4 Cho Tài Khoản Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện toàn diện menu dropdown "Công cụ thuế" trên Header ([`src/components/bo-cuc/dau-trang.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/components/bo-cuc/dau-trang.tsx)) theo đóng góp chuyên môn của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế.
      - **Các giải pháp thực hiện**:
        1. *Lược bỏ hoàn toàn Mục 4 (Thuế vãng lai / Thời vụ) đối với Nhân viên*:
           - Nhân viên có HĐLĐ chính thức chỉ tính thuế theo Biểu lũy tiến 7 bậc, không cần mục khấu trừ 10%-20%. Chỉ duy trì mục này cho Kế toán / Quản trị viên (`canManagePayroll`).
        2. *Đổi tiêu đề nhóm nghiệp vụ*:
           - Đổi `CÔNG CỤ TÀI CHÍNH & TỐI ƯU` thành `CÔNG CỤ THUẾ & TỐI ƯU THU NHẬP` đúng trọng tâm chuyên môn.
        3. *Chuẩn hóa Mục 2 (Quyết toán thuế)*:
           - Đổi tên: `Quyết toán & Hoàn thuế TNCN năm`.
           - Thay icon: Đổi từ `TrendingUp` (mũi tên tăng dễ gây hoang mang) sang `CalendarCheck2` (lịch tích xanh đối soát chu kỳ năm tài chính).
           - Mô tả tinh gọn: `Lũy kế 12 tháng, đối soát nộp thừa/thiếu & hoàn thuế`.
        4. *Chuẩn hóa Mục 3 (Người phụ thuộc)*:
           - Đổi tên cho nhân viên: `Hồ sơ Người phụ thuộc & Giảm trừ` (thay vì "Quản lý" mang tính chất HR).
           - Thay icon: Đổi từ `Users` (bóng người công sở) sang `Heart` (ấm áp tình cảm gia đình bảo trợ).
           - Mô tả tinh gọn: `Kê khai hồ sơ NPT, tra cứu hạn mức & tiết kiệm thuế`.
        5. *Mở rộng chiều ngang & Triệt tiêu lỗi cụt chữ*:
           - Mở rộng card dropdown từ `w-84` (336px) lên `w-[23.5rem]` (376px), kết hợp câu mô tả súc tích giúp 100% dòng chữ hiển thị trọn vẹn, không còn bị cắt đuôi chữ bởi dấu ba chấm `...`.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/cham-cong`.
  - **Phase 147 (2026-11-03) — Cá Nhân Hóa Dữ Liệu & Chuẩn Hóa Pháp Lý Tab Thu Nhập Miễn Thuế**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai giải pháp xử lý toàn bộ các điểm bất cập trên Tab "Thu Nhập Miễn Thuế" (`activeTab === "restructure"`) của trang `/toi-uu-thue` cho tài khoản Nhân viên (`role: EMPLOYEE`).
      - **Các giải pháp thực hiện**:
        1. *Cá nhân hóa Dữ liệu thực tế cho Nhân viên*:
           - Khởi tạo mặc định `resInput` theo hồ sơ thực tế của `NV004` (Lương 12.000.000 đ, Vùng I, 2 NPT).
           - Bổ sung nút bấm nhanh `[ 🎯 Lương thực tế (12Tr) ]` tại Cột 1 và hàng nút Preset, giúp nhân viên chuyển đổi linh hoạt giữa dữ liệu thật và các kịch bản mô phỏng tương lai (`20M`, `35M`, `50M`).
        2. *Xử lý Thông minh Trạng thái Thuế = 0 đ*:
           - Khi số tiền tiết kiệm = 0 đ (do lương 12Tr trừ 19.8Tr gia cảnh thì thuế đã = 0 đ), Banner xanh chuyển sang trạng thái **"Hiệu quả bảo hộ thuế 100%"** khẳng định nhân viên đang được miễn thuế hoàn toàn và giải thích rõ cơ chế phát huy hiệu quả khi tăng lương hoặc nhận thưởng Tết.
        3. *Chuẩn hóa Thuật ngữ & Biểu tượng Pháp lý*:
           - Đổi tiêu đề Cột 2 từ `2. Phụ Cấp Phổ Biến (Miễn Thuế TNCN)` $\rightarrow$ `2. Phúc Lợi, Phụ Cấp & Thu Nhập Miễn Thuế` (chuẩn hóa theo Điều 90, 98 BLLĐ 2019 và TT 111/2013).
           - Thay icon Cột 2 từ `ShieldCheck` (khiên bảo mật) $\rightarrow$ `Gift` (hộp quà phúc lợi).
        4. *Cảnh báo Rủi ro Thuế đối với Xăng xe / Điện thoại*:
           - Thêm ghi chú nghiệp vụ: Cần quy định trong Quy chế công tác phí để được miễn thuế TNCN hợp lệ, phòng ngừa rủi ro bị cơ quan thuế bóc tách truy thu.
        5. *Đổi nhãn Nút In cho Role Nhân viên*:
           - Đổi `[ In Tờ Trình (A4) ]` $\rightarrow$ `[ In Bản Đề Xuất Lương ]` đối với `role: EMPLOYEE`.
        6. *Phân nhóm Chuẩn mực Bảng Chi tiết Thu nhập Loại trừ*:
           - Tách bạch 2 nhóm: (1) Phụ cấp & thu nhập miễn thuế TNCN và (2) Các khoản giảm trừ nâng cao hợp pháp.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 148 (2026-11-03) — Tối Ưu Tăng Thực Nhận (Net Gain) & Chuẩn Hóa Pháp Lý Bóc Tách Phúc Lợi**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện trải nghiệm Tab "Thu Nhập Miễn Thuế" (`activeTab === "restructure"`) trên `/toi-uu-thue` cho tài khoản Nhân viên (`NV004`, lương 12Tr, 2 NPT) dựa trên góc nhìn phản biện của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế.
      - **Các giải pháp thực hiện**:
        1. *Truyền thông Nổi bật Con số Vàng Tăng Thực Nhận Net (+172.900 đ/tháng • +2.074.800 đ/năm)*:
           - Dù tiền thuế TNCN cả 2 kịch bản đều bằng 0 đ (nhờ mức giảm trừ gia cảnh 19.8Tr), việc bóc tách phụ cấp (ăn trưa 730k, trang phục 416.667k, điện thoại 500k) giúp loại trừ 1.646.667 đ khỏi nền tính 10.5% BHXH của NLĐ (theo TT 59/2015/TT-BLĐTBXH).
           - Thực nhận thực tế tăng từ 12.213.767 đ lên 12.386.667 đ (tăng +172.900 đ/tháng, +2.074.800 đ/năm).
           - Banner xanh tự động nhận diện và làm nổi bật: `TĂNG THỰC NHẬN NET +172.900 đ / THÁNG`, tiêu đề `Thực nhận tăng +2.074.800 đ / năm`, kết hợp thẻ thông số bên phải hiển thị `+172.900 đ/tháng` kèm chú thích chuẩn luật bảo hiểm & thuế.
        2. *Sửa Lỗi Tâm Lý Màu Sắc "Thuế 0 đ" Bị Bôi Đỏ*:
           - Tại thẻ so sánh "Chưa Bóc Tách Phúc Lợi", khi `taxAmountBefore === 0`, chuyển sang định dạng màu trung tính thanh lịch (`bg-slate-100 text-slate-700`), triệt tiêu hoàn toàn màu đỏ báo động (`text-rose-600 bg-rose-50`), xóa bỏ cảm giác sai lệch như đang bị nợ/phạt thuế.
        3. *Loại bỏ Trùng Lặp Nút Lương Thực Tế*:
           - Xóa nút nhỏ `[ 🎯 Lương thực tế (12Tr) ]` ở góc trên tiêu đề Cột 1 để tránh trùng lặp với nút to trực quan `[ 12 Triệu - Lương thực tế (2 con) ]` nằm ngay trong lưới 4 nút gợi ý bên dưới.
        4. *Sửa Sai Lệch Số Hiệu Thông Tư Quản Lý Thuế*:
           - Cập nhật chuẩn xác `Thông tư 80/2021/TT-BTC` thay cho `Thông tư 79/2022/TT-BTC` tại tiêu đề chính của trang và phụ đề checklist hồ sơ NPT.
        5. *Đồng Nhất Từ Vựng Thuế & Thanh Tra Doanh Nghiệp*:
           - Đổi nhãn `Điện thoại, xăng xe` thành `Điện thoại & công tác phí` (phù hợp với các văn bản thanh tra, quyết toán thuế về khoán chi công tác phí).
        6. *Đồng Bộ Chỉ Số Tăng Thực Nhận Tại Card Đã Tối Ưu*:
           - Dòng "Thực nhận (Net)" hiển thị trực tiếp `(+ 172.900 đ/tháng)` bằng font mono emerald nổi bật ngay dưới số tiền 12.386.667 đ.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 150 (2026-11-03) — Tối Ưu Menu Dropdown "Công Cụ Thuế" & Lược Bỏ Mục 4 Cho Tài Khoản Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện toàn diện menu dropdown "Công cụ thuế" trên Header ([`src/components/bo-cuc/dau-trang.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/components/bo-cuc/dau-trang.tsx)) theo đóng góp chuyên môn của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế.
      - **Các giải pháp thực hiện**:
        1. *Lược bỏ hoàn toàn Mục 4 (Thuế vãng lai / Thời vụ) đối với Nhân viên*:
           - Nhân viên có HĐLĐ chính thức chỉ tính thuế theo Biểu lũy tiến 7 bậc, không cần mục khấu trừ 10%-20%. Chỉ duy trì mục này cho Kế toán / Quản trị viên (`canManagePayroll`).
        2. *Đổi tiêu đề nhóm nghiệp vụ*:
           - Đổi `CÔNG CỤ TÀI CHÍNH & TỐI ƯU` thành `CÔNG CỤ THUẾ & TỐI ƯU THU NHẬP` đúng trọng tâm chuyên môn.
        3. *Chuẩn hóa Mục 2 (Quyết toán thuế)*:
           - Đổi tên: `Quyết toán & Hoàn thuế TNCN năm`.
           - Thay icon: Đổi từ `TrendingUp` (mũi tên tăng dễ gây hoang mang) sang `CalendarCheck2` (lịch tích xanh đối soát chu kỳ năm tài chính).
           - Mô tả tinh gọn: `Lũy kế 12 tháng, đối soát nộp thừa/thiếu & hoàn thuế`.
        4. *Chuẩn hóa Mục 3 (Người phụ thuộc)*:
           - Đổi tên cho nhân viên: `Hồ sơ Người phụ thuộc & Giảm trừ` (thay vì "Quản lý" mang tính chất HR).
           - Thay icon: Đổi từ `Users` (bóng người công sở) sang `Heart` (ấm áp tình cảm gia đình bảo trợ).
           - Mô tả tinh gọn: `Kê khai hồ sơ NPT, tra cứu hạn mức & tiết kiệm thuế`.
        5. *Mở rộng chiều ngang & Triệt tiêu lỗi cụt chữ*:
           - Mở rộng card dropdown từ `w-84` (336px) lên `w-[23.5rem]` (376px), kết hợp câu mô tả súc tích giúp 100% dòng chữ hiển thị trọn vẹn, không còn bị cắt đuôi chữ bởi dấu ba chấm `...`.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/cham-cong`.
  - **Phase 149 (2026-11-03) — Tinh Gọn Header Trang Tối Ưu Thuế TNCN**:
      - **Yêu cầu & Nghiệp vụ**: Lược bỏ dòng phụ đề chú thích viện dẫn thông tư rườm rà dưới tiêu đề chính theo yêu cầu trực quan của người dùng.
      - **Các giải pháp thực hiện**:
        1. Xóa bỏ dòng `<p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5">Quản lý người phụ thuộc, đối soát hồ sơ pháp lý theo Thông tư 111/2013/TT-BTC &amp; Thông tư 80/2021/TT-BTC.</p>` tại Header trang `/toi-uu-thue`.
        2. Giữ nguyên 100% typography tiêu đề chính `<h1>` và bố cục các tab điều hướng bên dưới, giúp giao diện thông thoáng, tinh tế và tập trung hơn.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 150 (2026-11-03) — Tối Ưu Menu Dropdown "Công Cụ Thuế" & Lược Bỏ Mục 4 Cho Tài Khoản Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện toàn diện menu dropdown "Công cụ thuế" trên Header ([`src/components/bo-cuc/dau-trang.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/components/bo-cuc/dau-trang.tsx)) theo đóng góp chuyên môn của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế.
      - **Các giải pháp thực hiện**:
        1. *Lược bỏ hoàn toàn Mục 4 (Thuế vãng lai / Thời vụ) đối với Nhân viên*:
           - Nhân viên có HĐLĐ chính thức chỉ tính thuế theo Biểu lũy tiến 7 bậc, không cần mục khấu trừ 10%-20%. Chỉ duy trì mục này cho Kế toán / Quản trị viên (`canManagePayroll`).
        2. *Đổi tiêu đề nhóm nghiệp vụ*:
           - Đổi `CÔNG CỤ TÀI CHÍNH & TỐI ƯU` thành `CÔNG CỤ THUẾ & TỐI ƯU THU NHẬP` đúng trọng tâm chuyên môn.
        3. *Chuẩn hóa Mục 2 (Quyết toán thuế)*:
           - Đổi tên: `Quyết toán & Hoàn thuế TNCN năm`.
           - Thay icon: Đổi từ `TrendingUp` (mũi tên tăng dễ gây hoang mang) sang `CalendarCheck2` (lịch tích xanh đối soát chu kỳ năm tài chính).
           - Mô tả tinh gọn: `Lũy kế 12 tháng, đối soát nộp thừa/thiếu & hoàn thuế`.
        4. *Chuẩn hóa Mục 3 (Người phụ thuộc)*:
           - Đổi tên cho nhân viên: `Hồ sơ Người phụ thuộc & Giảm trừ` (thay vì "Quản lý" mang tính chất HR).
           - Thay icon: Đổi từ `Users` (bóng người công sở) sang `Heart` (ấm áp tình cảm gia đình bảo trợ).
           - Mô tả tinh gọn: `Kê khai hồ sơ NPT, tra cứu hạn mức & tiết kiệm thuế`.
        5. *Mở rộng chiều ngang & Triệt tiêu lỗi cụt chữ*:
           - Mở rộng card dropdown từ `w-84` (336px) lên `w-[23.5rem]` (376px), kết hợp câu mô tả súc tích giúp 100% dòng chữ hiển thị trọn vẹn, không còn bị cắt đuôi chữ bởi dấu ba chấm `...`.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/cham-cong`.
  - **Phase 146 (2026-11-03) — Chuẩn Hóa Phân Quyền & Tối Ưu UX Modal Biểu Mẫu Pháp Lý**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện toàn diện modal "Thư Viện Biểu Mẫu & Hồ Sơ Pháp Lý" trên `/toi-uu-thue` cho tài khoản Nhân viên (`role: EMPLOYEE`).
      - **Các giải pháp thực hiện**:
        1. *Khóa chặt Phân quyền (RBAC) & Bảo vệ dữ liệu cá nhân theo NĐ 13/2023/NĐ-CP*: 
           - Ẩn hoàn toàn dropdown `<select>` chọn nhân sự toàn công ty đối với `role: EMPLOYEE`. Thay bằng badge cố định: `Hồ sơ của bạn: Nguyễn Thành Trung (NV004) • 2 NPT`. Dropdown chỉ mở cho `ADMIN` / `ACCOUNTANT`.
           - Trong modal xem trước văn bản (`previewingTemplate`), khóa toàn bộ nút chuyển đổi nhân viên (`<` và `>`) đối với tài khoản nhân viên.
        2. *Chuẩn hóa Hệ thống Biểu Tượng (Semantic Icons)*:
           - Header modal: Đổi `Briefcase` (cặp táp) $\rightarrow$ `FolderOpen` (thư viện hồ sơ).
           - Card Mẫu 08/CK-TNCN: Đổi `ShieldWarning` (khiên vàng cảnh báo phạt) $\rightarrow$ `ShieldCheck` (cam kết hợp pháp).
           - Card Mẫu 08/UQ-QTT-TNCN: Đổi `Signature` (dễ nhầm thành sóng nhịp tim) $\rightarrow$ `UserSwitch` (ủy thác nghĩa vụ quyết toán cho DN).
           - Thanh ngữ cảnh nhân sự: Đổi `MagicWand` $\rightarrow$ `Sparkles` trang nhã, chuyên nghiệp.
        3. *Tăng cường Tính Sư phạm & Nghiệp vụ Thuế*:
           - Mẫu 08/CK-TNCN: Thêm thông điệp giải thích: *"Theo TT 111/2013/TT-BTC, nhân sự có con dưới 18 tuổi được miễn lập bản cam kết này."* Nút tải không bị disable mà cho phép tải mẫu trắng tham khảo.
           - Mẫu 08/UQ-QTT-TNCN: Bổ sung ghi chú thời điểm: *"Chỉ ký nộp vào kỳ quyết toán thuế TNCN cuối năm (Tháng 3 hàng năm) nếu đủ điều kiện ủy quyền."*
           - Tab 2: Đổi tiêu đề thanh ngữ cảnh từ *"Trạm kiểm toán chứng từ NPT"* $\rightarrow$ *"Kiểm tra giấy tờ hồ sơ của bạn"*.
        4. *Tinh gọn Footer Modal*: Loại bỏ nút thừa `[ Đến Bảng Quản Trị NPT -> ]`, chỉ giữ lại nút `[ Đóng ]` dứt khoát.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 148 (2026-11-03) — Tối Ưu Tăng Thực Nhận (Net Gain) & Chuẩn Hóa Pháp Lý Bóc Tách Phúc Lợi**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện trải nghiệm Tab "Thu Nhập Miễn Thuế" (`activeTab === "restructure"`) trên `/toi-uu-thue` cho tài khoản Nhân viên (`NV004`, lương 12Tr, 2 NPT) dựa trên góc nhìn phản biện của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế.
      - **Các giải pháp thực hiện**:
        1. *Truyền thông Nổi bật Con số Vàng Tăng Thực Nhận Net (+172.900 đ/tháng • +2.074.800 đ/năm)*:
           - Dù tiền thuế TNCN cả 2 kịch bản đều bằng 0 đ (nhờ mức giảm trừ gia cảnh 19.8Tr), việc bóc tách phụ cấp (ăn trưa 730k, trang phục 416.667k, điện thoại 500k) giúp loại trừ 1.646.667 đ khỏi nền tính 10.5% BHXH của NLĐ (theo TT 59/2015/TT-BLĐTBXH).
           - Thực nhận thực tế tăng từ 12.213.767 đ lên 12.386.667 đ (tăng +172.900 đ/tháng, +2.074.800 đ/năm).
           - Banner xanh tự động nhận diện và làm nổi bật: `TĂNG THỰC NHẬN NET +172.900 đ / THÁNG`, tiêu đề `Thực nhận tăng +2.074.800 đ / năm`, kết hợp thẻ thông số bên phải hiển thị `+172.900 đ/tháng` kèm chú thích chuẩn luật bảo hiểm & thuế.
        2. *Sửa Lỗi Tâm Lý Màu Sắc "Thuế 0 đ" Bị Bôi Đỏ*:
           - Tại thẻ so sánh "Chưa Bóc Tách Phúc Lợi", khi `taxAmountBefore === 0`, chuyển sang định dạng màu trung tính thanh lịch (`bg-slate-100 text-slate-700`), triệt tiêu hoàn toàn màu đỏ báo động (`text-rose-600 bg-rose-50`), xóa bỏ cảm giác sai lệch như đang bị nợ/phạt thuế.
        3. *Loại bỏ Trùng Lặp Nút Lương Thực Tế*:
           - Xóa nút nhỏ `[ 🎯 Lương thực tế (12Tr) ]` ở góc trên tiêu đề Cột 1 để tránh trùng lặp với nút to trực quan `[ 12 Triệu - Lương thực tế (2 con) ]` nằm ngay trong lưới 4 nút gợi ý bên dưới.
        4. *Sửa Sai Lệch Số Hiệu Thông Tư Quản Lý Thuế*:
           - Cập nhật chuẩn xác `Thông tư 80/2021/TT-BTC` thay cho `Thông tư 79/2022/TT-BTC` tại tiêu đề chính của trang và phụ đề checklist hồ sơ NPT.
        5. *Đồng Nhất Từ Vựng Thuế & Thanh Tra Doanh Nghiệp*:
           - Đổi nhãn `Điện thoại, xăng xe` thành `Điện thoại & công tác phí` (phù hợp với các văn bản thanh tra, quyết toán thuế về khoán chi công tác phí).
        6. *Đồng Bộ Chỉ Số Tăng Thực Nhận Tại Card Đã Tối Ưu*:
           - Dòng "Thực nhận (Net)" hiển thị trực tiếp `(+ 172.900 đ/tháng)` bằng font mono emerald nổi bật ngay dưới số tiền 12.386.667 đ.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 150 (2026-11-03) — Tối Ưu Menu Dropdown "Công Cụ Thuế" & Lược Bỏ Mục 4 Cho Tài Khoản Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện toàn diện menu dropdown "Công cụ thuế" trên Header ([`src/components/bo-cuc/dau-trang.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/components/bo-cuc/dau-trang.tsx)) theo đóng góp chuyên môn của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế.
      - **Các giải pháp thực hiện**:
        1. *Lược bỏ hoàn toàn Mục 4 (Thuế vãng lai / Thời vụ) đối với Nhân viên*:
           - Nhân viên có HĐLĐ chính thức chỉ tính thuế theo Biểu lũy tiến 7 bậc, không cần mục khấu trừ 10%-20%. Chỉ duy trì mục này cho Kế toán / Quản trị viên (`canManagePayroll`).
        2. *Đổi tiêu đề nhóm nghiệp vụ*:
           - Đổi `CÔNG CỤ TÀI CHÍNH & TỐI ƯU` thành `CÔNG CỤ THUẾ & TỐI ƯU THU NHẬP` đúng trọng tâm chuyên môn.
        3. *Chuẩn hóa Mục 2 (Quyết toán thuế)*:
           - Đổi tên: `Quyết toán & Hoàn thuế TNCN năm`.
           - Thay icon: Đổi từ `TrendingUp` (mũi tên tăng dễ gây hoang mang) sang `CalendarCheck2` (lịch tích xanh đối soát chu kỳ năm tài chính).
           - Mô tả tinh gọn: `Lũy kế 12 tháng, đối soát nộp thừa/thiếu & hoàn thuế`.
        4. *Chuẩn hóa Mục 3 (Người phụ thuộc)*:
           - Đổi tên cho nhân viên: `Hồ sơ Người phụ thuộc & Giảm trừ` (thay vì "Quản lý" mang tính chất HR).
           - Thay icon: Đổi từ `Users` (bóng người công sở) sang `Heart` (ấm áp tình cảm gia đình bảo trợ).
           - Mô tả tinh gọn: `Kê khai hồ sơ NPT, tra cứu hạn mức & tiết kiệm thuế`.
        5. *Mở rộng chiều ngang & Triệt tiêu lỗi cụt chữ*:
           - Mở rộng card dropdown từ `w-84` (336px) lên `w-[23.5rem]` (376px), kết hợp câu mô tả súc tích giúp 100% dòng chữ hiển thị trọn vẹn, không còn bị cắt đuôi chữ bởi dấu ba chấm `...`.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/cham-cong`.
  - **Phase 149 (2026-11-03) — Tinh Gọn Header Trang Tối Ưu Thuế TNCN**:
      - **Yêu cầu & Nghiệp vụ**: Lược bỏ dòng phụ đề chú thích viện dẫn thông tư rườm rà dưới tiêu đề chính theo yêu cầu trực quan của người dùng.
      - **Các giải pháp thực hiện**:
        1. Xóa bỏ dòng `<p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5">Quản lý người phụ thuộc, đối soát hồ sơ pháp lý theo Thông tư 111/2013/TT-BTC &amp; Thông tư 80/2021/TT-BTC.</p>` tại Header trang `/toi-uu-thue`.
        2. Giữ nguyên 100% typography tiêu đề chính `<h1>` và bố cục các tab điều hướng bên dưới, giúp giao diện thông thoáng, tinh tế và tập trung hơn.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 150 (2026-11-03) — Tối Ưu Menu Dropdown "Công Cụ Thuế" & Lược Bỏ Mục 4 Cho Tài Khoản Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện toàn diện menu dropdown "Công cụ thuế" trên Header ([`src/components/bo-cuc/dau-trang.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/components/bo-cuc/dau-trang.tsx)) theo đóng góp chuyên môn của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế.
      - **Các giải pháp thực hiện**:
        1. *Lược bỏ hoàn toàn Mục 4 (Thuế vãng lai / Thời vụ) đối với Nhân viên*:
           - Nhân viên có HĐLĐ chính thức chỉ tính thuế theo Biểu lũy tiến 7 bậc, không cần mục khấu trừ 10%-20%. Chỉ duy trì mục này cho Kế toán / Quản trị viên (`canManagePayroll`).
        2. *Đổi tiêu đề nhóm nghiệp vụ*:
           - Đổi `CÔNG CỤ TÀI CHÍNH & TỐI ƯU` thành `CÔNG CỤ THUẾ & TỐI ƯU THU NHẬP` đúng trọng tâm chuyên môn.
        3. *Chuẩn hóa Mục 2 (Quyết toán thuế)*:
           - Đổi tên: `Quyết toán & Hoàn thuế TNCN năm`.
           - Thay icon: Đổi từ `TrendingUp` (mũi tên tăng dễ gây hoang mang) sang `CalendarCheck2` (lịch tích xanh đối soát chu kỳ năm tài chính).
           - Mô tả tinh gọn: `Lũy kế 12 tháng, đối soát nộp thừa/thiếu & hoàn thuế`.
        4. *Chuẩn hóa Mục 3 (Người phụ thuộc)*:
           - Đổi tên cho nhân viên: `Hồ sơ Người phụ thuộc & Giảm trừ` (thay vì "Quản lý" mang tính chất HR).
           - Thay icon: Đổi từ `Users` (bóng người công sở) sang `Heart` (ấm áp tình cảm gia đình bảo trợ).
           - Mô tả tinh gọn: `Kê khai hồ sơ NPT, tra cứu hạn mức & tiết kiệm thuế`.
        5. *Mở rộng chiều ngang & Triệt tiêu lỗi cụt chữ*:
           - Mở rộng card dropdown từ `w-84` (336px) lên `w-[23.5rem]` (376px), kết hợp câu mô tả súc tích giúp 100% dòng chữ hiển thị trọn vẹn, không còn bị cắt đuôi chữ bởi dấu ba chấm `...`.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/cham-cong`.
  - **Phase 147 (2026-11-03) — Cá Nhân Hóa Dữ Liệu & Chuẩn Hóa Pháp Lý Tab Thu Nhập Miễn Thuế**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai giải pháp xử lý toàn bộ các điểm bất cập trên Tab "Thu Nhập Miễn Thuế" (`activeTab === "restructure"`) của trang `/toi-uu-thue` cho tài khoản Nhân viên (`role: EMPLOYEE`).
      - **Các giải pháp thực hiện**:
        1. *Cá nhân hóa Dữ liệu thực tế cho Nhân viên*:
           - Khởi tạo mặc định `resInput` theo hồ sơ thực tế của `NV004` (Lương 12.000.000 đ, Vùng I, 2 NPT).
           - Bổ sung nút bấm nhanh `[ 🎯 Lương thực tế (12Tr) ]` tại Cột 1 và hàng nút Preset, giúp nhân viên chuyển đổi linh hoạt giữa dữ liệu thật và các kịch bản mô phỏng tương lai (`20M`, `35M`, `50M`).
        2. *Xử lý Thông minh Trạng thái Thuế = 0 đ*:
           - Khi số tiền tiết kiệm = 0 đ (do lương 12Tr trừ 19.8Tr gia cảnh thì thuế đã = 0 đ), Banner xanh chuyển sang trạng thái **"Hiệu quả bảo hộ thuế 100%"** khẳng định nhân viên đang được miễn thuế hoàn toàn và giải thích rõ cơ chế phát huy hiệu quả khi tăng lương hoặc nhận thưởng Tết.
        3. *Chuẩn hóa Thuật ngữ & Biểu tượng Pháp lý*:
           - Đổi tiêu đề Cột 2 từ `2. Phụ Cấp Phổ Biến (Miễn Thuế TNCN)` $\rightarrow$ `2. Phúc Lợi, Phụ Cấp & Thu Nhập Miễn Thuế` (chuẩn hóa theo Điều 90, 98 BLLĐ 2019 và TT 111/2013).
           - Thay icon Cột 2 từ `ShieldCheck` (khiên bảo mật) $\rightarrow$ `Gift` (hộp quà phúc lợi).
        4. *Cảnh báo Rủi ro Thuế đối với Xăng xe / Điện thoại*:
           - Thêm ghi chú nghiệp vụ: Cần quy định trong Quy chế công tác phí để được miễn thuế TNCN hợp lệ, phòng ngừa rủi ro bị cơ quan thuế bóc tách truy thu.
        5. *Đổi nhãn Nút In cho Role Nhân viên*:
           - Đổi `[ In Tờ Trình (A4) ]` $\rightarrow$ `[ In Bản Đề Xuất Lương ]` đối với `role: EMPLOYEE`.
        6. *Phân nhóm Chuẩn mực Bảng Chi tiết Thu nhập Loại trừ*:
           - Tách bạch 2 nhóm: (1) Phụ cấp & thu nhập miễn thuế TNCN và (2) Các khoản giảm trừ nâng cao hợp pháp.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 148 (2026-11-03) — Tối Ưu Tăng Thực Nhận (Net Gain) & Chuẩn Hóa Pháp Lý Bóc Tách Phúc Lợi**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện trải nghiệm Tab "Thu Nhập Miễn Thuế" (`activeTab === "restructure"`) trên `/toi-uu-thue` cho tài khoản Nhân viên (`NV004`, lương 12Tr, 2 NPT) dựa trên góc nhìn phản biện của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế.
      - **Các giải pháp thực hiện**:
        1. *Truyền thông Nổi bật Con số Vàng Tăng Thực Nhận Net (+172.900 đ/tháng • +2.074.800 đ/năm)*:
           - Dù tiền thuế TNCN cả 2 kịch bản đều bằng 0 đ (nhờ mức giảm trừ gia cảnh 19.8Tr), việc bóc tách phụ cấp (ăn trưa 730k, trang phục 416.667k, điện thoại 500k) giúp loại trừ 1.646.667 đ khỏi nền tính 10.5% BHXH của NLĐ (theo TT 59/2015/TT-BLĐTBXH).
           - Thực nhận thực tế tăng từ 12.213.767 đ lên 12.386.667 đ (tăng +172.900 đ/tháng, +2.074.800 đ/năm).
           - Banner xanh tự động nhận diện và làm nổi bật: `TĂNG THỰC NHẬN NET +172.900 đ / THÁNG`, tiêu đề `Thực nhận tăng +2.074.800 đ / năm`, kết hợp thẻ thông số bên phải hiển thị `+172.900 đ/tháng` kèm chú thích chuẩn luật bảo hiểm & thuế.
        2. *Sửa Lỗi Tâm Lý Màu Sắc "Thuế 0 đ" Bị Bôi Đỏ*:
           - Tại thẻ so sánh "Chưa Bóc Tách Phúc Lợi", khi `taxAmountBefore === 0`, chuyển sang định dạng màu trung tính thanh lịch (`bg-slate-100 text-slate-700`), triệt tiêu hoàn toàn màu đỏ báo động (`text-rose-600 bg-rose-50`), xóa bỏ cảm giác sai lệch như đang bị nợ/phạt thuế.
        3. *Loại bỏ Trùng Lặp Nút Lương Thực Tế*:
           - Xóa nút nhỏ `[ 🎯 Lương thực tế (12Tr) ]` ở góc trên tiêu đề Cột 1 để tránh trùng lặp với nút to trực quan `[ 12 Triệu - Lương thực tế (2 con) ]` nằm ngay trong lưới 4 nút gợi ý bên dưới.
        4. *Sửa Sai Lệch Số Hiệu Thông Tư Quản Lý Thuế*:
           - Cập nhật chuẩn xác `Thông tư 80/2021/TT-BTC` thay cho `Thông tư 79/2022/TT-BTC` tại tiêu đề chính của trang và phụ đề checklist hồ sơ NPT.
        5. *Đồng Nhất Từ Vựng Thuế & Thanh Tra Doanh Nghiệp*:
           - Đổi nhãn `Điện thoại, xăng xe` thành `Điện thoại & công tác phí` (phù hợp với các văn bản thanh tra, quyết toán thuế về khoán chi công tác phí).
        6. *Đồng Bộ Chỉ Số Tăng Thực Nhận Tại Card Đã Tối Ưu*:
           - Dòng "Thực nhận (Net)" hiển thị trực tiếp `(+ 172.900 đ/tháng)` bằng font mono emerald nổi bật ngay dưới số tiền 12.386.667 đ.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 150 (2026-11-03) — Tối Ưu Menu Dropdown "Công Cụ Thuế" & Lược Bỏ Mục 4 Cho Tài Khoản Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện toàn diện menu dropdown "Công cụ thuế" trên Header ([`src/components/bo-cuc/dau-trang.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/components/bo-cuc/dau-trang.tsx)) theo đóng góp chuyên môn của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế.
      - **Các giải pháp thực hiện**:
        1. *Lược bỏ hoàn toàn Mục 4 (Thuế vãng lai / Thời vụ) đối với Nhân viên*:
           - Nhân viên có HĐLĐ chính thức chỉ tính thuế theo Biểu lũy tiến 7 bậc, không cần mục khấu trừ 10%-20%. Chỉ duy trì mục này cho Kế toán / Quản trị viên (`canManagePayroll`).
        2. *Đổi tiêu đề nhóm nghiệp vụ*:
           - Đổi `CÔNG CỤ TÀI CHÍNH & TỐI ƯU` thành `CÔNG CỤ THUẾ & TỐI ƯU THU NHẬP` đúng trọng tâm chuyên môn.
        3. *Chuẩn hóa Mục 2 (Quyết toán thuế)*:
           - Đổi tên: `Quyết toán & Hoàn thuế TNCN năm`.
           - Thay icon: Đổi từ `TrendingUp` (mũi tên tăng dễ gây hoang mang) sang `CalendarCheck2` (lịch tích xanh đối soát chu kỳ năm tài chính).
           - Mô tả tinh gọn: `Lũy kế 12 tháng, đối soát nộp thừa/thiếu & hoàn thuế`.
        4. *Chuẩn hóa Mục 3 (Người phụ thuộc)*:
           - Đổi tên cho nhân viên: `Hồ sơ Người phụ thuộc & Giảm trừ` (thay vì "Quản lý" mang tính chất HR).
           - Thay icon: Đổi từ `Users` (bóng người công sở) sang `Heart` (ấm áp tình cảm gia đình bảo trợ).
           - Mô tả tinh gọn: `Kê khai hồ sơ NPT, tra cứu hạn mức & tiết kiệm thuế`.
        5. *Mở rộng chiều ngang & Triệt tiêu lỗi cụt chữ*:
           - Mở rộng card dropdown từ `w-84` (336px) lên `w-[23.5rem]` (376px), kết hợp câu mô tả súc tích giúp 100% dòng chữ hiển thị trọn vẹn, không còn bị cắt đuôi chữ bởi dấu ba chấm `...`.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/cham-cong`.
  - **Phase 149 (2026-11-03) — Tinh Gọn Header Trang Tối Ưu Thuế TNCN**:
      - **Yêu cầu & Nghiệp vụ**: Lược bỏ dòng phụ đề chú thích viện dẫn thông tư rườm rà dưới tiêu đề chính theo yêu cầu trực quan của người dùng.
      - **Các giải pháp thực hiện**:
        1. Xóa bỏ dòng `<p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5">Quản lý người phụ thuộc, đối soát hồ sơ pháp lý theo Thông tư 111/2013/TT-BTC &amp; Thông tư 80/2021/TT-BTC.</p>` tại Header trang `/toi-uu-thue`.
        2. Giữ nguyên 100% typography tiêu đề chính `<h1>` và bố cục các tab điều hướng bên dưới, giúp giao diện thông thoáng, tinh tế và tập trung hơn.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 150 (2026-11-03) — Tối Ưu Menu Dropdown "Công Cụ Thuế" & Lược Bỏ Mục 4 Cho Tài Khoản Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện toàn diện menu dropdown "Công cụ thuế" trên Header ([`src/components/bo-cuc/dau-trang.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/components/bo-cuc/dau-trang.tsx)) theo đóng góp chuyên môn của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế.
      - **Các giải pháp thực hiện**:
        1. *Lược bỏ hoàn toàn Mục 4 (Thuế vãng lai / Thời vụ) đối với Nhân viên*:
           - Nhân viên có HĐLĐ chính thức chỉ tính thuế theo Biểu lũy tiến 7 bậc, không cần mục khấu trừ 10%-20%. Chỉ duy trì mục này cho Kế toán / Quản trị viên (`canManagePayroll`).
        2. *Đổi tiêu đề nhóm nghiệp vụ*:
           - Đổi `CÔNG CỤ TÀI CHÍNH & TỐI ƯU` thành `CÔNG CỤ THUẾ & TỐI ƯU THU NHẬP` đúng trọng tâm chuyên môn.
        3. *Chuẩn hóa Mục 2 (Quyết toán thuế)*:
           - Đổi tên: `Quyết toán & Hoàn thuế TNCN năm`.
           - Thay icon: Đổi từ `TrendingUp` (mũi tên tăng dễ gây hoang mang) sang `CalendarCheck2` (lịch tích xanh đối soát chu kỳ năm tài chính).
           - Mô tả tinh gọn: `Lũy kế 12 tháng, đối soát nộp thừa/thiếu & hoàn thuế`.
        4. *Chuẩn hóa Mục 3 (Người phụ thuộc)*:
           - Đổi tên cho nhân viên: `Hồ sơ Người phụ thuộc & Giảm trừ` (thay vì "Quản lý" mang tính chất HR).
           - Thay icon: Đổi từ `Users` (bóng người công sở) sang `Heart` (ấm áp tình cảm gia đình bảo trợ).
           - Mô tả tinh gọn: `Kê khai hồ sơ NPT, tra cứu hạn mức & tiết kiệm thuế`.
        5. *Mở rộng chiều ngang & Triệt tiêu lỗi cụt chữ*:
           - Mở rộng card dropdown từ `w-84` (336px) lên `w-[23.5rem]` (376px), kết hợp câu mô tả súc tích giúp 100% dòng chữ hiển thị trọn vẹn, không còn bị cắt đuôi chữ bởi dấu ba chấm `...`.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/cham-cong`.

  - **Phase 151 (2026-11-03) — Nâng Cấp Toàn Diện Phân Hệ Tối Ưu Cặp Đôi & Gia Đình Cho Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai đầy đủ 6 giải pháp chuyên môn của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế cho Tab "Tối Ưu Cặp Đôi / Gia Đình" (`activeTab === "family"`) trên trang `/toi-uu-thue`.
      - **Các giải pháp thực hiện**:
        1. *Cá nhân hóa theo hồ sơ thực tế của Nhân viên*:
           - Nạp mặc định mức lương thực tế của `NV004` (12.000.000 đ) và 2 con nhỏ (2 NPT), phối ngẫu tham chiếu 18.000.000 đ khi `role: EMPLOYEE`.
           - Bổ sung nút Preset thực tế `12Tr & 18Tr - Hồ sơ của bạn (2 con)` vào lưới gợi ý 4 cột (`grid-cols-2 sm:grid-cols-4`).
        2. *Chuẩn hóa Tiêu đề & Biểu tượng*:
           - Đổi tiêu đề phân hệ thành `Chiến Lược Tối Ưu Giảm Trừ Gia Cảnh Vợ Chồng`.
           - Đổi icon từ `Users` (bóng người công sở) sang `Scale` (cán cân cân đối nghĩa vụ thuế gia đình).
        3. *Bình đẳng giới & Phù hợp vai trò*:
           - Card 1: Đổi thành `THU NHẬP CỦA BẠN (TRUNG)` với icon `UserCheck` (xanh dương) và badge `Hồ sơ cá nhân`.
           - Card 2: Đổi thành `THU NHẬP VỢ / CHỒNG (PHỐI NGẪU)` với icon `Heart` (tím hồng) và badge `Ước tính tham chiếu`.
        4. *Xử lý thông minh trạng thái bảo hộ thuế 100%*:
           - Khi tổng thuế gia đình = 0 đ (như trường hợp lương 12Tr & 18Tr phân bổ 2 con cho người có thu nhập cao hơn), hiển thị banner bảo hộ thuế 100% tinh tế, không phát sinh thuế phải nộp.
        5. *Sửa lỗi tâm lý màu sắc & Cảnh báo nộp thừa*:
           - Card so sánh: Đổi `(+... đ/tháng)` thành `(Nộp thừa: +... đ thuế/tháng)`.
           - Bảng ma trận: Tổng thuế cả nhà ở Phương án 1 (Tối ưu) hiển thị màu xanh ngọc `text-emerald-700` thay vì bôi đỏ; đổi nhãn `Bình thường` thành `Chưa tối ưu`.
        6. *Bổ sung Căn cứ pháp lý Điều 9 Thông tư 111/2013/TT-BTC*:
           - Thêm banner callout viện dẫn nguyên tắc vàng: mỗi NPT chỉ tính giảm trừ 1 lần và vợ chồng có quyền tự do thỏa thuận phân bổ người đứng tên đăng ký.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 152 (2026-11-03) — Chuẩn Hóa UX & Khuyến Nghị Tài Chính Phân Hệ Tối Ưu Cặp Đôi (Tab Family)**:
      - **Yêu cầu & Nghiệp vụ**: Giải quyết toàn diện 6 vấn đề trải nghiệm người dùng khó tính và bất cập nghiệp vụ theo chuẩn Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế.
      - **Các giải pháp thực hiện**:
        1. *Banner Khuyến nghị Tối ưu*:
           - Thêm lời giải thích tài chính cốt lõi: Lương 12Tr của bạn vốn đã được miễn 100% thuế. Đăng ký 2 con cho Vợ/Chồng sẽ triệt tiêu 261.000 đ thuế hàng tháng của Vợ/Chồng, tránh để mức giảm trừ 8,8M bị bốc hơi lãng phí.
           - Thêm nút Call-to-Action: `Tải Mẫu Đăng Ký NPT (Mẫu 02/ĐK-NPT)` trực tiếp trong banner kèm ghi chú nộp cho phòng Kế toán của Vợ/Chồng.
        2. *Đảo thứ tự 3 Card So sánh (Left-to-Right UX)*:
           - Card 1 (Trái): `Phương án 1 (Khuyến nghị số 1)` -> TỐI ƯU NHẤT (Vợ/Chồng nhận 2 NPT).
           - Card 2 (Giữa): `Phương án 2 (Chia đều 50-50)` -> CHƯA TỐI ƯU.
           - Card 3 (Phải): `Phương án 3 (Không khuyến nghị)` -> KÉM NHẤT (Bạn nhận 2 NPT).
        3. *Cân bằng Chiều cao Card*:
           - Bổ sung dòng chỉ số tích cực `(Tiết kiệm: 261.000 đ/tháng)` cho Card tối ưu, giúp cả 3 Card có đúng 2 dòng đều tăm tắp ở mục Tổng thuế gia đình.
        4. *Đồng bộ Bảng Ma Trận (Matrix Table)*:
           - Dòng kịch bản kém nhất hiển thị badge đỏ nhẹ `Kém nhất (+261.000 đ)`, đồng bộ 100% với Card bên trên.
        5. *Icon Tab Điều Hướng*:
           - Đổi icon Tab 3 từ `Users` (trùng lặp với Tab 1) sang `Heart` (ấm áp tình cảm gia đình, phân biệt rõ rệt).
        6. *Nút Reset Góc Phải*:
           - Đối với Nhân viên (`!isAdminOrAccountant`), đổi nút `Xóa trắng (0 đ)` thành `Khôi phục hồ sơ mặc định` (nạp lại 12Tr & 18Tr, 2 con).
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 153 (2026-11-03) — Triệt Tiêu Lỗi Xung Đột Ma Trận & Thêm Quy Trình 3 Bước Chuyển Giao NPT**:
      - **Yêu cầu & Nghiệp vụ**: Xóa bỏ hoàn toàn lỗi xung đột dữ liệu 180 độ giữa 3 Card So sánh và Bảng Ma trận; bổ sung quy trình thực thi thủ tục chuyển giao NPT 3 bước cho gia đình.
      - **Các giải pháp thực hiện**:
        1. *Đồng bộ Bảng Ma Trận với 3 Card phía trên 100%*:
           - Dòng 1: Phương án 1 (Khuyến nghị) — Bạn 0, Vợ 2, Thuế 0 đ -> `TỐI ƯU NHẤT` (Xanh ngọc).
           - Dòng 2: Phương án 2 — Bạn 1, Vợ 1, Thuế 35.500 đ -> `Chưa tối ưu`.
           - Dòng 3: Phương án 3 — Bạn 2, Vợ 0, Thuế 261.000 đ -> `Kém nhất (+261.000 đ)` (Đỏ).
        2. *Bổ sung Quy trình 3 bước Chuyển giao NPT Hợp pháp*:
           - Bước 1: Chuẩn bị hồ sơ (Mẫu 02/ĐK-NPT-TNCN + Giấy khai sinh + CCCD).
           - Bước 2: Nộp cơ quan Vợ/Chồng để áp dụng giảm trừ ngay trong kỳ tính thuế.
           - Bước 3: Cắt giảm NPT cũ tại công ty mình (nếu có) để tránh Cơ quan Thuế phạt đăng ký trùng lặp.
        3. *Khung Căn cứ pháp lý dạng Grid 2 cột công thái học*:
           - Cột 1: Căn cứ pháp lý cốt lõi (Điều 9 TT 111/2013/TT-BTC & TT 105/2020/TT-BTC).
           - Cột 2: Mẹo quản trị dòng tiền từ Kế toán trưởng.
        4. *Thực tế hóa 4 nút Preset cho Nhân viên*:
           - `12Tr & 18Tr` (Hồ sơ của bạn), `15Tr & 20Tr` (Nhân viên), `20Tr & 25Tr` (Chuyên viên), `30Tr & 35Tr` (Quản lý).
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 154 (2026-11-03) — Lược Bỏ Dòng Phụ Đề Header Trang Tối Ưu Thuế TNCN**:
      - **Yêu cầu & Nghiệp vụ**: Xóa bỏ dòng phụ đề dài dòng dưới tiêu đề chính `Chiến Lược Tối Ưu Thuế TNCN Hợp Pháp` theo ảnh chụp người dùng yêu cầu.
      - **Các giải pháp thực hiện**:
        1. Xóa bỏ dòng `<p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">Áp dụng triệt để các quy định miễn thuế, phân bổ người phụ thuộc thông minh, cân bằng thu nhập đột biến và tải mẫu biểu chuẩn của Tổng cục Thuế.</p>` tại Header trang `/toi-uu-thue`.
        2. Giữ nguyên 100% typography tiêu đề chính `<h1>` và bố cục các tab điều hướng bên dưới, giúp giao diện thông thoáng, tinh tế và tập trung hơn.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/toi-uu-thue`.
  - **Phase 155 (2026-11-03) — Cân Bằng Đồng Mức 2 Ô Nhập Giờ Vào / Ra Modal Admin ERP**:
      - **Yêu cầu & Nghiệp vụ**: Người dùng báo lỗi giao diện trong tài khoản Admin: 2 ô nhập giờ Vào và Ra trong modal "Điều chỉnh giờ chấm công Vào / Ra" bị lệch trục ngang (ô Vào bị đẩy xuống thấp hơn ô Ra).
      - **Nguyên nhân gốc rễ & Các giải pháp thực hiện**:
        1. *Nguyên nhân lệch*: Khi `inTime` có giá trị, nút "Xóa mốc giờ" xuất hiện làm badge "24h Format" bị co hẹp và rớt dòng thành 2 hàng, cộng với nhãn rớt dòng khiến header cột Vào cao ~38px. Trong khi cột Ra không có nút xóa nên header chỉ cao ~20px -> Ô input Vào bị tụt xuống dưới. Ngoài ra, gợi ý `outPresets` có 4 mốc (khiến mốc thứ 4 rớt dòng) còn `inPresets` có 3 mốc -> Chân cột cũng bị so le.
        2. *Đồng bộ chiều cao Header cố định*: Thiết lập `h-6 flex items-center justify-between gap-1` cho cả 2 cột.
        3. *Tinh gọn nhãn & nút hành động*: Nhãn đổi thành `Giờ Vào (Check-in):` và `Giờ Ra (Check-out):` kèm `whitespace-nowrap truncate`; nút xóa rút gọn thành `Xóa` với `whitespace-nowrap`; badge format rút gọn thành `24h` với `whitespace-nowrap shrink-0`.
        4. *Cân đối chân gợi ý*: Chuẩn hóa `outPresets` thành 3 mốc đối xứng `[-30m, ca, +30m]` tương ứng với `inPresets`, đặt container `min-h-[26px]` giúp 2 bên luôn nằm trên 1 hàng duy nhất.
        5. *Bảo toàn 100% màu sắc & font chữ*: Emerald cho Giờ Vào, Blue cho Giờ Ra.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/cham-cong` phản hồi ổn định (HTTP 307 Redirect).

  - **Phase 156 (2026-11-03) — Tái Cấu Trúc Bố Cục Tab Dự Phòng Quyết Toán (Toi-uu-thue)**:
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu: "đưa mục nhập liệu qua bên phải đưa kết quả xuống dưới" trên tab Dự Phòng Quyết Toán (`/toi-uu-thue`).
      - **Các giải pháp thực hiện**:
        1. *Chuyển đổi bố cục 2 tầng ngang*: Thay vì chia 2 cột dọc hẹp (5:7) làm người dùng phải cuộn chuột lên xuống liên tục và biểu đồ 12 tháng bị co dúm, bố cục được chuyển thành 2 tầng toàn màn hình (`space-y-8`).
        2. *Dàn ngang khối nhập liệu*:
           - Cột trái: Lương cơ bản hàng tháng (Gross) & Vùng lương / Số người phụ thuộc.
           - Cột phải: Các khoản thưởng trong năm (Tháng 13, Thưởng KPI, Tháng nhận thưởng) & Nguồn thu nhập thứ 2 / Vãng lai (nếu có).
        3. *Đưa toàn bộ kết quả xuống dưới*:
           - Thẻ banner kết quả hoàn thuế / nộp thêm nổi bật trải dài toàn màn hình.
           - 2 thẻ KPI Tổng thuế tạm nộp và Thuế thực tế quyết toán đặt cạnh nhau cân đối.
           - Biểu đồ 12 tháng "Diễn Biến Thuế & Thu Nhập 12 Tháng Trong Năm" hưởng trọn vẹn 100% chiều ngang, các cột tháng và số liệu thoáng đãng, sắc nét.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/toi-uu-thue` phản hồi ổn định (HTTP 307 Redirect).

  - **Phase 157 (2026-11-03) — Nâng Cấp Hoàn Thiện Tab Dự Phòng Quyết Toán Theo Chuẩn Kế Toán Trưởng**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai toàn diện 4 giải pháp nghiệp vụ và UI/UX đã phân tích:
        1. *Lấp đầy khoảng trống cột trái & Tích hợp Role Nhân viên*: Bổ sung thẻ "Hồ Sơ Nhân Viên Của Bạn" (Lương HĐ 12Tr, Vùng I, 0 NPT) với nút `⚡ Nạp dữ liệu của tôi`, kết hợp cẩm nang "Mốc Thời Gian Quyết Toán Thuế Năm" (Hạn 31/03 cho Mẫu 08 và 30/04 cho eTax Mobile). Chiều cao 2 cột trái - phải đạt trạng thái cân bằng đối xứng tuyệt đối 100%.
        2. *Gắn khóa an toàn nghiệp vụ cho Mẫu 08 (NĐ 126/2020/NĐ-CP)*: Khi `secondaryIncome > 0`, tự động vô hiệu hóa nút tải Mẫu 08 và thay bằng cảnh báo tuân thủ pháp luật (bắt buộc tự quyết toán qua eTax Mobile do có thu nhập từ 2 nơi, công ty không được quyết toán thay).
        3. *Chuẩn hóa Icon tài chính*: Đổi icon tiêu đề nhập liệu sang `Coins`, đổi icon thu nhập ngoài sang `Globe`.
        4. *Tối ưu trực quan Biểu đồ 12 tháng*: Tăng độ rộng cột bar (`max-w-[48px] sm:max-w-[56px]`) và nâng sàn tỷ lệ hiển thị giúp các tháng thường T1-T11 dày dặn, trực quan, loại bỏ cảm giác răng lược thưa.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/toi-uu-thue` phản hồi ổn định (HTTP 307 Redirect).

  - **Phase 158 (2026-11-03) — Chuẩn Hóa Toàn Diện Nghiệp Vụ Quyết Toán Role Nhân Viên**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai trọn bộ 5 giải pháp kế toán trưởng đã thống nhất:
        1. *Đồng bộ mặc định hồ sơ nhân sự*: Đổi giá trị mặc định của `EQUALIZER_PRESETS.BONUS_1M` sang đúng lương hợp đồng thực tế (12.000.000 đ, Vùng I, 0 NPT, Thưởng Tết 12.000.000 đ). Xóa bỏ hoàn toàn tình trạng "nhân viên lương 12Tr mà form đi tính cho người 35Tr".
        2. *Tính thưởng động theo mức lương hiện tại*: Các nút Preset `Thưởng 1 tháng (Tết)`, `Thưởng 3 tháng (KPI)` tự động nhân hệ số trên nền lương cơ bản đang có (`baseMonthlySalary`), không còn tự ý ghi đè lương gốc thành 35Tr.
        3. *Đồng nhất luồng quyết toán (NĐ 126/2020)*:
           - Chỉ có 1 nguồn thu nhập: Badge ghi `Nhận tiền hoàn qua tài khoản lương công ty`, nút chính `Tải mẫu Mẫu 08/UQ-QTT-TNCN`.
           - Có 2 nguồn thu nhập: Badge ghi `Bắt buộc tự quyết toán qua eTax Mobile`, hiện cảnh báo cấm ủy quyền, nút chính `Hướng dẫn tự quyết toán online trên eTax Mobile`.
        4. *Giải thích nguyên lý hoàn thuế dưới biểu đồ 12T*: Bổ sung card giải thích tài chính: tháng có thưởng bị tạm trừ ở bậc thuế cao (25%), khi quyết toán được san phẳng về bậc thấp (15%) tạo ra khoản chênh lệch tiền hoàn.
        5. *Gắn Delta chênh lệch vào 2 thẻ KPI*: Hiển thị rõ số tiền chênh lệch hoàn trả / nộp thêm ngay trên thẻ thuế thực tế.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/toi-uu-thue` phản hồi ổn định (HTTP 307 Redirect).


  - **Phase 165 (2026-11-03) — Khôi Phục Toàn Diện Bố Cục Chuẩn Tab "Thu Nhập Miễn Thuế"**:
      - **Yêu cầu & Nghiệp vụ**: Khôi phục lại trọn vẹn bố cục 2 hàng chuẩn mực (Hàng trên 2 cột nhập liệu 50% - 50%, Hàng dưới khối kết quả full-width 100%) của Tab "Thu Nhập Miễn Thuế" (`activeTab === 'restructure'`) trên `/toi-uu-thue` cho tài khoản Nhân viên (`role: EMPLOYEE`) sau sự cố revert nhầm của phiên trước.
      - **Các giải pháp thực hiện**:
        1. *Hàng Trên: 2 Cột Nhập Liệu Song Song Cân Bằng Chiều Cao (`grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch`)*:
           - Cột 1 (trái): `1. Lương Thỏa Thuận & Vùng Lương` (Nút `[ 👤 Lương thực tế (12Tr) ]`, Preset `12M Lương thực tế (2 con)`, `20M`, `35M`, `50M`, `Xóa trắng (0 đ)`).
           - Cột 2 (phải): `2. Phúc Lợi, Phụ Cấp & Thu Nhập Miễn Thuế` (Icon `Gift`, badge `Được trừ trước thuế`, Tiền ăn giữa ca 730k + checkbox cấp suất ăn 100%, Trang phục 416.667k, Điện thoại & công tác 500k kèm ghi chú quy chế nội bộ, OT 3 ô kèm phân tích mức lương/giờ, Accordion giảm trừ nâng cao).
        2. *Hàng Dưới: Toàn Bộ Khối Kết Quả Full-Width 100%*:
           - Hero banner: Xử lý thông minh khi Thuế = 0 đ (`HIỆU QUẢ BẢO HỘ THUẾ 100%` hoặc `TĂNG THỰC NHẬN NET +172.900 đ/tháng`), hiển thị `Thuế suất thực tế: 0.00%` và nút `[ 🖨️ In Bản Đề Xuất Lương ]`.
           - 2 Thẻ So Sánh: `CHƯA BÓC TÁCH PHÚC LỢI` (màu xám trung tính khi thuế = 0, bổ sung BHXH DN gánh 21.5% và Tổng chi phí DN) vs `ĐÃ TỐI ƯU CẤU TRÚC LƯƠNG` (bóc tách phụ cấp, tăng thực nhận Net, chi phí DN).
           - Bảng Chi Tiết: Phân nhóm 2 phần rõ rệt (1. Phụ cấp & thu nhập miễn thuế TNCN, 2. Giảm trừ nâng cao).
           - Footer Pháp Lý: `⚖️ CƠ SỞ MIỄN THUẾ CHUẨN LUẬT` (Ăn trưa TT 26/2015, Trang phục TT 111/2013, Khoán công tác Quy chế nội bộ).
           - Modal In Tờ Trình A4 / Bản Đề Xuất Lương hợp pháp.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/toi-uu-thue` phản hồi ổn định (HTTP 200 OK).

  - **Phase 166 (2026-11-03) — Nâng Cấp Chuẩn Nghiệp Vụ & Chống Gian Lận Module Khai Báo Ca Làm Việc**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai toàn diện các giải pháp tư vấn quản trị nhân sự và kiểm soát nội bộ cho module "Khai báo ca làm việc" (`activeTab === 'khai-bao-ca'`) dành cho tài khoản Admin trong `src/components/cham-cong/giao-dien-cham-cong-erp.tsx`.
      - **Các giải pháp thực hiện**:
        1. *Loại bỏ cảnh báo "thiếu 240 phút" vô lý đối với ca 4.0h (0.5 công)*: Thay thế banner cảnh báo lỗi màu vàng bằng badge nhận diện thông minh `Ca nửa ngày (0.5 công / 4.0h) - Chuẩn quy chế` màu xanh ngọc/xanh dương. Chỉ cảnh báo khi ca có thời lượng lẻ bất thường.
        2. *Khắc phục lỗi thuật toán Mốc quét thẻ nhận diện ca (Detect Window Overlap)*: Tích hợp nút 1-click `[⚡ Căn an toàn (±60p)]` tự động co giãn khung quét `[Giờ vào - 60p ➔ Giờ ra + 60p]`, chấm dứt tình trạng khung quét ca sáng kéo dài đến 21:30 đè ca chiều/tối.
        3. *Bịt kẽ hở gian lận chấm công của Checkbox "Quẹt 1 lần vẫn tính công"*: Mặc định chuyển sang kiểm soát nghiêm ngặt (quẹt 1 lần sẽ ghi nhận 'Thiếu giờ vào/ra', yêu cầu giải trình). Hiển thị badge cảnh báo kiểm toán rủi ro gian lận màu cam khi người dùng kích hoạt tùy chọn này.
        4. *Chuẩn hóa thuật ngữ Kế toán - Quản trị Lao động*:
           - Sửa `Bù làm thêm vào TG Làm` $\rightarrow$ `Cho phép giờ OT bù trừ vào giờ đi muộn / về sớm`.
           - Sửa `Ra ngoài không bị trừ giờ` $\rightarrow$ `Không trừ công khi ra ngoài giữa ca (theo phiếu duyệt)`.
           - Thay trường `Thuộc loại nghỉ` $\rightarrow$ `Chế độ làm việc & Hệ số công` (`1.0 công`, `0.5 công`, `Ca đêm 130%`, `Làm thêm ngày nghỉ 200%`, `Làm thêm ngày lễ 300%`).
           - Sửa `Trạng thái vào ra` $\rightarrow$ `Quy tắc nhận diện Vào/Ra` (`Tự động theo giờ`, `Xen kẽ trạng thái`, `Cố định theo phím máy chấm công`).
        5. *Tối ưu dải chọn ca (Shift Selector Cards)*: Loại bỏ lặp từ (`Ca sáng ... Ca sáng`), bổ sung badge số công `[0.5 công]` / `[1.0 công]` và số nhân sự đang áp dụng `👥 X NV`.
        6. *Hệ thống biểu tượng Phosphor & Lucide đồng bộ*: Trang bị icon vector cho 6 khối chức năng (`CalendarPlus`, `SlidersHorizontal`, `BarChart3`, `SunMedium`, `Moon`, `Fingerprint`, `ShieldCheck`, `Timer`), thay thế các khối ô vuông màu cũ.
        7. *Nút điều hướng quay lại*: Tách riêng nút `[← Quay lại Vận hành]` nổi bật bằng màu xanh Blue chủ đạo.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/dang-nhap` phản hồi HTTP 200 OK.

  - **Phase 167 (2026-11-04) — Hoàn Thiện Tối Ưu Nghiệp Vụ Module Khai Báo Ca Làm Việc**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai giải pháp xử lý toàn bộ các điểm bất cập được phát hiện qua 2 ảnh chụp thực tế màn hình của người dùng (`media_1793799773839_dd30f892.png` & `media_1793799787489_64cfe160.png`):
      - **Các giải pháp thực hiện**:
        1. *Xóa bỏ trùng lặp trường dữ liệu*: Gỡ bỏ trường `Loại công` bị lặp tại Hàng 1 Khối 1; thay bằng `Trạng thái ca` (`🟢 Đang sử dụng (Active)` / `⚪ Tạm ngưng (Inactive)`).
        2. *Đồng bộ màu sắc Input*: Chuyển màu nền ô `Mã ca`, `Tên ca` từ vàng cam sang màu trắng / dark slate chuẩn SaaS đồng bộ hoàn hảo với các dropdown.
        3. *Xóa vạch nghỉ ảo trên Visual Timeline 24h*: Ca 4.0h liên tục (`Tổng nghỉ = 0 phút`) hiển thị 1 khối liền mạch xanh lục từ 07:30 đến 11:30 (`07:30 - 11:30 (Ca liên tục)`), triệt tiêu hoàn toàn vạch vàng và nhãn `Nghỉ (9:30)`.
        4. *Chuẩn hóa hiển thị thời gian 2 chữ số (`formatTimePad`)*: Thêm `onBlur` và tự động pad `09:30:00` thay vì `9:30:00`.
        5. *Bổ sung Presets Mẫu ca thông dụng*: Hỗ trợ `Sáng 4h (07h30-11h30)`, `Chiều 4h (13h-17h)`, `Hành chính 8h (08h-17h)`, `Ca tối (22h-06h)`.
        6. *Chuẩn hóa badge quy đổi số công*: Ca 3.0h hiển thị `3.0h / Part-time` thay vì 0.5 công.
        7. *Chuẩn hóa biểu tượng Icon*: Thay icon Mặt trăng bằng `<Hourglass />`, nút căn an toàn bằng `<Sparkle />`.
        8. *Cảnh báo an toàn quỹ lương*: Thêm dòng lưu ý dưới checkbox `Cộng nghỉ giữa ca vào TG làm`.
      - **Kiểm thử & Nghiệm thu**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Dev Server `/dang-nhap` phản hồi HTTP 200 OK.


  - **Phase 168 (2026-11-04) — Đồng Bộ Hai Chiều Tự Động Giữa Dự Án & SQL Server 2019 Local**:
      - **Yêu cầu & Nghiệp vụ**: Thiết lập cơ chế đồng bộ 2 chiều thời gian thực (Bidirectional Sync) giữa Web App (file store/Supabase) và Microsoft SQL Server 2019 Local (`Viettaxhelper`). Bất kỳ thao tác Thêm / Sửa / Xóa nhân viên, phòng ban, đơn nghỉ, bảng lương trên giao diện web đều phải tự động cập nhật ngay lập tức vào SQL Server. Đồng thời, các lượt quét thẻ mới từ máy chấm công ghi nhận vào SQL Server phải được tự động kéo về hệ thống web.
      - **Các giải pháp thực hiện**:
        1. *Dịch vụ Upsert & Delete SQL Server*: Hoàn thiện `src/lib/dich-vu/dich-vu-dong-bo-sqlserver.ts` với đầy đủ các hàm: `syncSingleEmployeeToSql`, `deleteEmployeeFromSql`, `syncSingleDepartmentToSql`, `deleteDepartmentFromSql`, `syncSingleLeaveToSql`, `deleteLeaveFromSql`, `syncSinglePayrollToSql`, `pollRecentSqlPunchesAndAttendance`.
        2. *Event Hooks Đồng Bộ Tự Động*: Tích hợp hooks vào `src/lib/dich-vu/dich-vu-nhan-vien.ts` và `src/lib/dich-vu/dich-vu-dong-bo-cham-cong.ts`, kích hoạt tự động mỗi khi có thao tác thêm/sửa/xóa nhân viên hoặc phê duyệt đơn.
        3. *API Quản Trị & Polling*: Mở rộng `/api/he-thong/dong-bo-sqlserver` (`?action=pull`, `?action=status`, `?action=sync-all`). Bổ sung useEffect polling ngầm chu kỳ 30s tại `src/components/cham-cong/giao-dien-cham-cong-erp.tsx`.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - Chạy script `scratch/test-auto-sync-when-adding.js`: Tạo nhân viên mới trên web -> SQL Server có ngay lập tức (1 record); Cập nhật chức vụ -> SQL Server update ngay lập tức; Xóa nhân viên -> SQL Server xóa sạch về 0 ngay lập tức; Chèn thẻ quét vào SQL Server -> Web kéo về thành công.
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 169 (2026-11-04) — Tinh Chỉnh Chuẩn Nghiệp Vụ Kế Toán Trưởng & Hoàn Thiện UI/UX Module Khai Báo Ca Làm Việc**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai giải pháp xử lý toàn diện các điểm bất cập theo góp ý phản biện chuyên môn từ vai trò Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế & Tài chính doanh nghiệp:
      - **Các giải pháp thực hiện**:
        1. *Triệt tiêu triệt để lỗi format giờ thiếu số 0 (`9:30:00`)*: Đưa toàn bộ các trường thời gian nửa đầu và nửa sau ca về định dạng chuẩn quốc tế và kế toán `09:30:00` (pad 2 chữ số) ở cả 3 tầng: State khởi tạo, Hydrate từ `localStorage`, và hàm lưu ca (`handleShiftSave`).
        2. *Chuẩn hóa danh mục `Loại ca` tại Khối 1*: Thay thế giá trị trùng lặp `Ca sáng` thành danh mục chuẩn mực kế toán - lao động: `Ca ngày tiêu chuẩn (100%)`, `Ca đêm (+30% BLLĐ)`, `Ca gãy (Split shift)`, `Ca xoay (Rotating)`, `Ca bán thời gian (Part-time)`.
        3. *Ràng buộc kiểm soát nội bộ (Data-driven UI) cho Checkbox "Cộng nghỉ giữa ca"*: Khi `Tổng nghỉ giữa ca === 0 phút` (như Ca sáng 4h liên tục), tự động **Disable** checkbox `Cộng nghỉ giữa ca vào TG làm`, gán `false`, và ẩn cảnh báo rủi ro quỹ lương, thay bằng nhãn trực quan: `✓ Ca làm việc liên tục (Không có giờ nghỉ giữa ca)`.
        4. *Tối ưu Khung nhận diện quét thẻ Khối 3.3*: Co khung giờ quét của Ca sáng C1 về khoảng an toàn `06:30:00` đến `12:30:00` (±60 phút quanh giờ làm 07:30 - 11:30), triệt tiêu khoảng quét quá rộng (17.5 tiếng từ 04:00 đến 21:30) tránh xung đột ca.
        5. *Chuẩn hóa hệ thống Biểu tượng (Icons)*: Thay icon tab `Loại nghỉ vắng` thành `<CalendarX />` (vắng mặt / nghỉ phép chuẩn xác); Khối 3.3 sử dụng `<Fingerprint />` và nút `<Sparkle /> Căn an toàn (±60p)`.
        6. *Nâng cấp nút điều chỉnh micro-stepper (`-30p +30p`)*: Thêm viền bo `border border-slate-300 dark:border-slate-600` và hiệu ứng hover/active rõ ràng.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/cham-cong` và `/toi-uu-thue` phản hồi HTTP 200 OK.


  - **Phase 170 (2026-11-04) — Lược Bỏ 2 Nút "Quay Lại Vận Hành" & "Đồng Bộ Máy Chấm Công" Trên Trang Thiết Lập Hệ Thống**:
      - **Yêu cầu & Nghiệp vụ**: Theo yêu cầu của người dùng tại `media_1793804564766_eee7e26b.png`, lược bỏ 2 nút trên thanh subheader của trang Thiết lập hệ thống / Khai báo ca (`/he-thong`):
        1. Nút `< Quay lại Vận hành`: Gỡ bỏ hoàn toàn vì dư thừa, thanh điều hướng chính (Global Navbar) đã đủ để chuyển tab/trang.
        2. Nút `🔄 Đồng bộ máy chấm công`: Ẩn trên phân hệ thiết lập cấu hình (`viewScope === "system"` và các tab khai báo ca/lịch trình/nghỉ vắng); chỉ giữ lại trong phân hệ vận hành chấm công thực tế (`/cham-cong`).
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` và `/cham-cong` phản hồi HTTP 200 OK.


  - **Phase 171 (2026-11-04) — Lược Bỏ Dòng Chú Thích Dư Thừa Tại Dải Chọn Ca**:
      - **Yêu cầu & Nghiệp vụ**: Gỡ bỏ dòng chữ `(Chọn ca bên dưới để xem hoặc điều chỉnh thông số)` và dấu `:` tại tiêu đề dải thẻ ca theo ảnh chụp `media_1793804589829_13137dac.png`. Tiêu đề hiển thị ngắn gọn, thanh thoát: `Danh sách Ca làm việc ({workShifts.length} ca)`.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.


  - **Phase 172 (2026-11-04) — Lược Bỏ Hộp Chú Thích Mốc Nhận Diện Quét Thẻ Khối 3.3**:
      - **Yêu cầu & Nghiệp vụ**: Gỡ bỏ hộp chú thích viền vàng `Khoảng giờ hợp lệ để hệ thống nhận diện và so khớp lần quét thẻ vào ca này.` tại Khối 3.3 theo ảnh chụp `media_1793804631245_f018ed12.png`. Giúp bố cục 3 khối thời gian nửa đầu, nửa sau và mốc quét thẻ trở nên vuông vắn, đồng bộ và chuyên nghiệp.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.


  - **Phase 173 (2026-11-04) — Lược Bỏ Badge Số Lượng Nhân Viên "👥 XX NV" Trên Các Thẻ Ca**:
      - **Yêu cầu & Nghiệp vụ**: Gỡ bỏ badge số lượng nhân viên `👥 XX NV` ở góc phải của các thẻ ca làm việc theo ảnh chụp `media_1793804651363_6737316a.png`. Giúp các thẻ ca tinh gọn, tập trung hiển thị mã ca, tên ca, số công quy đổi và khung giờ làm việc (`07:30 - 11:30 (4.0h)`).
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.


  - **Phase 174 (2026-11-04) — Lược Bỏ Dòng Chú Thích Tiêu Đề Module Bảng Lương Hàng Loạt**:
      - **Yêu cầu & Nghiệp vụ**: Gỡ bỏ đoạn chú thích 2 dòng `Giải pháp tính toán tự động bảng lương & quản trị thuế doanh nghiệp thời gian thực...` dưới tiêu đề H1 của trang Bảng lương (`/bang-luong-hang-loat`) theo ảnh chụp `media_1793804672736_e81c2b3a.png`. Giúp phần đầu trang tinh gọn, dành trọn không gian hiển thị cho bảng số liệu lương và các thẻ chỉ số KPI.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/bang-luong-hang-loat` phản hồi HTTP 200 OK.


  - **Phase 175 (2026-11-04) — Lược Bỏ Dòng Chú Thích Tại Thẻ Hồ Sơ Nhân Sự Tab Dữ Liệu Vào/Ra**:
      - **Yêu cầu & Nghiệp vụ**: Gỡ bỏ đoạn chú thích `Chế độ xem cá nhân hóa: Xem chi tiết quẹt thẻ, giờ chuẩn, OT và đơn vắng theo từng nhân viên (đã loại bỏ chế độ gộp toàn phòng ban để chống rối)` tại banner hồ sơ nhân sự của Tab Dữ liệu vào/ra (`/cham-cong`) theo ảnh chụp `media_1793804714528_413159c0.png`. Banner hiển thị gọn gàng gồm Avatar mã NV, họ tên, phòng ban và cụm điều hướng `Trước / Sau`.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/cham-cong` phản hồi HTTP 200 OK.


  - **Phase 176 (2026-11-04) — Chuyển Mục "Hệ Thống" Thành Link Trực Tiếp Sang `/he-thong`**:
      - **Yêu cầu & Nghiệp vụ**: Gỡ bỏ menu dropdown 3 mục con (*Khai báo ca làm việc*, *Khai báo lịch trình*, *Loại nghỉ vắng*) theo ảnh `media_1793804832335_95946c81.png`. Chuyển nút "Hệ thống" trên Header thành `<Link href="/he-thong">`, khi bấm vào sẽ chuyển thẳng trực tiếp sang trang Cấu hình hệ thống (`/he-thong` - ảnh `media_1793804891345_b8814dc8.png`) nơi 3 tab cấu hình đã có sẵn ngay đầu trang.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.


  - **Phase 177 (2026-11-04) — Chuẩn Hóa Nhãn Dropdown Trạng Thái Ca**:
      - **Yêu cầu & Nghiệp vụ**: Cập nhật nhãn dropdown `Trạng thái ca` tại Khối 1 Khai báo ca theo ảnh `media_1793804907048_658209b8.png`: gỡ bỏ chữ `Active` / `Inactive` và đổi `Đang sử dụng` thành `Đang áp dụng`. Dropdown hiển thị thuần Việt chuẩn quy chế: `🟢 Đang áp dụng` và `⚪ Tạm ngưng`.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.


  - **Phase 178 (2026-11-04) — Tinh Chỉnh UI/UX Module Khai Báo Lịch Trình Làm Việc**:
      - **Yêu cầu & Nghiệp vụ**: Sau phản hồi đánh giá chuyên môn nghiệp vụ từ vai trò Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế - Tài chính doanh nghiệp, người dùng yêu cầu chỉnh sửa tinh gọn module Khai báo lịch trình theo danh sách đề xuất (loại trừ mục 1 - không thêm thanh tính tổng giờ tuần để giữ nguyên bố cục tinh giản).
      - **Các hạng mục đã hoàn thành**:
        1. *Nút Lưu thay đổi*: Bỏ emoji `💾`, chỉ giữ icon Phosphor `<FloppyDisk size={15} weight="bold" />` và nhãn `Lưu thay đổi`.
        2. *Khối Danh sách lịch trình*: Gỡ bỏ dòng chú thích thừa `(Click vào thẻ để chọn và cấu hình bên dưới)`.
        3. *Ô nhập Mã lịch trình*: Đồng bộ màu nền sang `bg-white dark:bg-slate-900` đồng nhất hoàn hảo với ô `Tên:`.
        4. *Tiêu đề khối ma trận ca*: Chuẩn hóa thành `Phân bổ ca theo tuần (Thứ 2 ➔ Chủ Nhật)`.
        5. *Gỡ bỏ chú thích nghiêng*: Bỏ dòng `Bật/tắt các ca áp dụng cho từng ngày từ Thứ 2 đến Chủ Nhật`.
        6. *Chuẩn hóa format giờ*: Hiển thị chuẩn `07:30 - 17:00` thay vì `07h30 – 17h00`.
        7. *Tinh gọn 7 cột ngày*: Gỡ bỏ 7 nút nét đứt `+ Gán thêm ca` ở chân các cột ngày, tối ưu hóa thao tác trực tiếp qua checkbox chọn ca.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.


  - **Phase 179 (2026-11-04) — Chuẩn Hóa Nghiệp Vụ & UI/UX Khai Báo Lịch Trình Làm Việc**:
      - **Yêu cầu & Nghiệp vụ**: Sau phản hồi đánh giá chuyên sâu của Kế toán trưởng, người dùng yêu cầu sửa các điểm bất cập trong bảng đề xuất (loại trừ mục 1 - giữ nguyên nút Kiosk QR Lễ tân).
      - **Các hạng mục đã hoàn thành**:
        1. *Mục 2 - Thẻ Danh sách lịch trình*: Gỡ bỏ hoàn toàn dấu chấm tròn radio `●` / `○` lơ lửng; đưa badge số ca lên góc trên; dòng phụ hiển thị tóm tắt ngày làm việc có ý nghĩa nghiệp vụ (VD: `Lịch tuần: T2 ➔ T7 (Nghỉ Chủ Nhật)` hoặc `T2 ➔ T6 (Nghỉ T7, Chủ Nhật)`).
        2. *Mục 3 - Ô nhập Mã lịch trình*: Tự động loại bỏ khoảng trắng và in hoa (`LT 1` $\rightarrow$ `LT1`), chuẩn hóa định danh mã cơ sở dữ liệu.
        3. *Mục 4 - Cột Chủ Nhật trong ma trận ca*: Tắt toàn bộ ca làm việc ngày Chủ Nhật (`sun: ""`), badge ngày Chủ Nhật hiển thị **`Nghỉ`** màu xám chuẩn theo Điều 111 Bộ Luật Lao Động 2019 về ngày nghỉ tuần.
        4. *Mục 5 - Nút Xóa lịch trình an toàn*: Vô hiệu hóa nút Xóa đối với lịch trình gốc hệ thống (`LT1`), hiển thị tooltip và thông báo cảnh báo bảo toàn toàn vẹn dữ liệu.
        5. *Bảo toàn Mục 1*: Giữ nguyên nút `[📱 Kiosk QR Lễ tân]` ở góc trên theo đúng yêu cầu "trừ mục 1 ra".
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.


  - **Phase 180 (2026-11-04) — Cố Định Thứ Tự Ca & Đồng Bộ Counter Lịch Trình ERP**:
      - **Yêu cầu & Nghiệp vụ**: Sau phản hồi đánh giá so sánh trực tiếp LT1 và LT2, người dùng yêu cầu sửa các điểm bất cập theo bảng đề xuất (loại trừ mục 4 - giữ nguyên icon tờ giấy văn bản của tab Loại nghỉ vắng).
      - **Các hạng mục đã hoàn thành**:
        1. *Mục 1 - Chuẩn hóa Counter trên Thẻ Lịch trình*: Thay vì đếm số dòng rác trong mảng cấu trúc, chuyển sang đếm chính xác số lượng ca duy nhất đang thực tế áp dụng trong tuần (`activeShiftCodes.size`). Kết quả: Thẻ `LT2` hiển thị chuẩn xác **`1 ca`** (khớp 100% với cột ma trận chỉ có `HC`), thẻ `LT1` hiển thị **`4 ca`**.
        2. *Mục 2 - Khóa cứng thứ tự ca trong 7 cột ngày*: Cố định danh sách ca theo trình tự thời gian trong ngày (`C1 (Sáng)` $\rightarrow$ `HC (Hành chính)` $\rightarrow$ `C2 (Chiều)` $\rightarrow$ `C3 (Tối)` $\rightarrow$ `CD (Đêm)`). Khi chuyển đổi qua lại giữa `LT1` và `LT2`, vị trí các ca hoàn toàn ổn định, không bị nhảy xáo trộn.
        3. *Mục 3 - Cơ chế quét chuẩn cho Lịch trình cố định*: Lịch trình `LT2` (chỉ có ca Hành chính `HC`) hoặc lịch trình tạo mới mặc định dùng cơ chế **`Theo ca cố định`** (thay vì áp dụng nhầm cơ chế qua đêm của ca kíp).
        4. *Bảo toàn Mục 4*: Giữ nguyên 100% icon tờ giấy `<FileText />` trên tab Loại nghỉ vắng theo đúng yêu cầu "trừ mục 4".
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.


  - **Phase 181 (2026-11-04) — Lược Bỏ Dòng Chú Thích Tiêu Đề Khai Báo Lịch Trình**:
      - **Yêu cầu & Nghiệp vụ**: Gỡ bỏ dòng chú thích `Thiết lập kịch bản và cơ chế phân bổ ca làm việc theo tuần cho nhân sự` dưới tiêu đề H3 của phân hệ Khai báo lịch trình theo ảnh `media_1793807993378_59512d34.png`.
      - **Kết quả**: Khối tiêu đề tinh gọn, liền mạch với hàng nút hành động `+ Tạo lịch trình`, `Lưu thay đổi`, `Xóa lịch trình`.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.


  - **Phase 182 (2026-11-04) — Lược Bỏ Chú Thích Tiêu Đề Tab Loại Nghỉ Vắng**:
      - **Yêu cầu & Nghiệp vụ**: Gỡ bỏ dòng chú thích `Cấu hình ký hiệu chấm công và quy tắc hưởng lương theo Luật Lao Động` dưới tiêu đề H3 của phân hệ Danh mục Loại Nghỉ Vắng theo ảnh `media_1793808020119_f337976e.png`.
      - **Kết quả**: Khối tiêu đề tinh gọn gồm icon Tag, tiêu đề và badge `8 loại` căn chỉnh thẳng hàng, liền mạch với hàng nút `+ Thêm loại nghỉ` và `Lưu tất cả`.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.


  - **Phase 183 (2026-11-04) — Chuẩn Hóa Nghiệp Vụ Danh Mục Loại Nghỉ Vắng & Chế Độ Công**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai toàn diện các cải tiến chuyên môn theo đề xuất của Kế toán trưởng đối với tab Danh mục Loại Nghỉ Vắng & Chế Độ Công (`/he-thong`).
      - **Các hạng mục đã hoàn thành**:
        1. *Mục 1 - Mã [ K ] Nghỉ khác*: Chuyển mặc định sang `Không hưởng lương (OFF)` (`addToTotalWork: false`, `salaryRate: 0`), chống thất thoát quỹ lương doanh nghiệp và rủi ro bị bóc tách chi phí khi quyết toán thuế TNDN.
        2. *Mục 2 - Mã [ CT ] Đi công tác*: Đổi tên từ "Nghỉ công tác" thành **"Đi công tác"** (`Đi công tác bên ngoài theo quyết định điều động (hưởng 100% lương)`), bảo vệ tính hợp lệ của chi phí công tác phí theo Thông tư 96/2015/TT-BTC.
        3. *Mục 3 - Khóa chéo Lương DN & BHXH*: Duy trì nghiêm ngặt cơ chế loại trừ (Mutual Exclusion) giữa Hưởng lương DN và Chế độ BHXH, chống rủi ro kép (Double Dipping).
        4. *Mục 4 - Khóa an toàn nút Xóa*: Vô hiệu hóa (Disable) nút Xóa đối với 7 mã luật định cốt lõi (`P`, `CT`, `CO`, `OM`, `TS`, `R`, `RO`), hiển thị tooltip và toast cảnh báo bảo toàn toàn vẹn dữ liệu.
        5. *Mục 5 - Icon phân hệ*: Thay icon thẻ giá mua sắm (`TagIcon`) bằng icon chiếc va li **`<Suitcase />`** chuẩn nhân sự và công tác.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.


  - **Phase 184 (2026-11-04) — Lược Bỏ Chú Thích Footer Tab Loại Nghỉ Vắng**:
      - **Yêu cầu & Nghiệp vụ**: Gỡ bỏ dòng chú thích in nghiêng `Chuẩn hóa theo Bộ luật Lao động 2019 & Luật Bảo hiểm Xã hội` ở góc dưới bên phải chân bảng theo ảnh `media_1793808897393_ad902462.png`.
      - **Kết quả**: Khối footer bảng dữ liệu tinh gọn hoàn toàn, tập trung hiển thị thanh số liệu tóm tắt (`Tổng số: 8 loại nghỉ • Hưởng lương DN: 3 • Hưởng chế độ BHXH: 3 • Không lương: 2`).
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.

  - **Phase 185 (2026-11-04) — Chuẩn Hóa Giao Diện & Tối Giản Bảng Loại Nghỉ Vắng Chuẩn ERP**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai toàn diện 4 điểm tinh chỉnh chuyên môn theo phê duyệt của người dùng đối với tab Danh mục Loại Nghỉ Vắng & Chế Độ Công (`/he-thong`):
        1. *Đồng bộ thứ bậc nút bấm Header*: Nút `Lưu tất cả` chuyển thành nút chính xanh lá đậm (`bg-emerald-600 hover:bg-emerald-700 text-white font-bold`), nút `+ Thêm loại nghỉ` chuyển thành nút phụ viền xanh dương (`border-blue-300 dark:border-blue-700 bg-blue-50/80 hover:bg-blue-100 text-blue-700 font-bold`), nhất quán 100% với tab Lịch trình làm việc.
        2. *Lược bỏ dòng mô tả phụ*: Xóa thẻ `{t.description && (...)}` dưới tên loại nghỉ để chiều cao hàng tinh gọn, phẳng chuẩn ERP, giảm padding cell từ `py-3` xuống `py-2.5`.
        3. *Lược bỏ dòng chữ mờ Hạn mức / năm*: Xóa dòng `{t.allowHalfDay ? "Hỗ trợ 0.5 công" : "Chỉ cả ngày"}`, chỉ hiển thị con số hạn mức rõ ràng (`12 ngày`, `Không giới hạn`, `20 ngày`...).
        4. *Chuẩn hóa tên gọi [ P ]*: Đổi tên mã `[ P ]` từ "Nghỉ phép" thành **"Nghỉ phép năm"** (chuẩn theo Điều 113 BLLĐ 2019) trong cả giao diện hiển thị và hydration dữ liệu.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.

  - **Phase 186 (2026-11-04) — Lược Bỏ Khối Footer Tóm Tắt & Đồng Bộ Icon Tab Bar**:
      - **Yêu cầu & Nghiệp vụ**: Thực thi phản hồi của người dùng "bỏ cái chú thích này đi" và "ok bạn sửa giúp tôi đi" đối với phân hệ Danh mục Loại Nghỉ Vắng (`/he-thong`):
        1. *Lược bỏ hoàn toàn khối footer tóm tắt*: Xóa bỏ khối footer `px-5 py-3` ở đáy bảng chứa dòng thống kê `Tổng số: 8 loại nghỉ • Hưởng lương DN: 3 • Hưởng chế độ BHXH: 3 • Không lương: 2`. Bảng dữ liệu giờ đây phẳng dứt khoát, kết thúc ngay tại viền đáy của hàng cuối cùng `[ K ]`, triệt tiêu hoàn toàn cảm giác có dòng chú thích thừa.
        2. *Đồng bộ biểu tượng Tab Bar*: Đổi icon của tab `Loại nghỉ vắng` trên Tab Bar từ `<CalendarX />` sang `<Suitcase />`, tạo sự đồng nhất 100% giữa thanh điều hướng hệ thống và Header Card.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.

  - **Phase 187 (2026-11-04) — Chuẩn Hóa & Tối Giản Modal Thêm/Sửa Loại Nghỉ Vắng Chuẩn ERP**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai toàn diện 5 cải tiến chuyên môn theo đề xuất của Kế toán trưởng đối với Modal Thêm mới và Chỉnh sửa Loại nghỉ vắng (`media_1793809693255_40433670.png` & `media_1793809710320_75537788.png`):
        1. *Lược bỏ triệt để các dòng chú thích*: Xóa dòng phụ dưới tiêu đề modal, xóa 3 đoạn văn bản giải thích dài dòng dưới 3 nút radio, xóa các dòng chữ mờ thừa dưới ô hạn mức và ô nghỉ nửa ngày. Chiều cao modal giảm hơn 150px, phẳng và sắc nét.
        2. *Khóa cứng an toàn ô Mã / Ký hiệu*: Khi chỉnh sửa 7 mã luật định (`P`, `CT`, `CO`, `OM`, `TS`, `R`, `RO`), ô input được đặt `disabled / readOnly` với nền xám và icon `<LockKey />`, ngăn chặn tuyệt đối nguy cơ sửa mã làm đứt gãy liên kết dữ liệu lịch sử và engine tính thuế TNCN.
        3. *Bỏ chữ `- RO` ở Radio thứ 3*: Đổi thành `Doanh nghiệp không trả lương`, giữ badge `Trừ ngày công`.
        4. *Chuyển đổi nhanh Hạn mức*: Bổ sung nút bấm linh hoạt `Không áp trần` / `Đặt hạn mức` giúp kế toán thiết lập loại nghỉ không áp trần (như công tác, nghỉ không lương) một cách tự nhiên, trực quan.
        5. *Đồng bộ màu sắc nút Submit*: Chuyển nút `Cập nhật thay đổi` / `Thêm loại nghỉ` sang màu xanh lá đậm chuẩn nhận diện ERP (`bg-emerald-600 hover:bg-emerald-700 text-white font-bold`).
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.

  - **Phase 188 (2026-11-05) — Tinh Chỉnh Bố Cục Icon Ổ Khóa & Khối Hạn Mức Modal**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai 3 tinh chỉnh vi mô (Micro UX & Business logic) trong Modal Thêm/Sửa Loại nghỉ vắng theo phản hồi của Kế toán trưởng (`media_1793832363533_eaf0f378.png` & `media_1793832390166_2d4aa2c8.png`):
        1. *Khắc phục vị trí icon Ổ Khóa*: Đưa icon `<LockKey />` vào nằm bên trong góc phải của ô input disabled `Mã / Ký hiệu`, loại bỏ triệt để hiện tượng ổ khóa bị văng sang sát nhãn `Tên loại nghỉ vắng *` do `justify-between`.
        2. *Cân chỉnh trục cơ sở (Baseline Alignment)*: Đổi grid căn chỉnh sang `items-end` và cố định `h-[38px]` cho hộp `Cho phép nghỉ nửa ngày`, giúp đáy của ô nhập số ngày và hộp switch thẳng hàng phẳng phiu 100%.
        3. *Mặc định khi Thêm mới*: Đặt giá trị mặc định của `absModalMaxDays` là `""` (Không áp trần) khi tạo mới thay vì số 12, loại trừ nguy cơ nhân bản nhầm hạn mức 12 ngày phép cho các loại nghỉ mới tạo.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.

  - **Phase 189 (2026-11-05) — Nâng Cấp Tùy Biến Tỷ Lệ Lương & Lọc Mã Ký Hiệu Chấm Công Chuẩn ERP**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai 2 nâng cấp chuyên môn đột phá cho phân hệ Loại nghỉ vắng (`giao-dien-cham-cong-erp.tsx`) theo phân tích của Kế toán trưởng:
        1. *Tùy biến Tỷ lệ hưởng lương linh hoạt*: Cho phép Admin nhập tỷ lệ lương khi Doanh nghiệp trả lương (`Tỷ lệ: [ 100 ] %`, hỗ trợ các mức 100%, 80%, 70%, 50% cho nghỉ ngừng việc Điều 99 BLLĐ hoặc nghỉ chờ việc). Ngoài bảng danh mục hiển thị chuẩn xác `Hưởng 100%`, `Hưởng 70%`, `Hưởng 50%`... thay vì fix cứng 100%.
        2. *Lọc sạch định dạng Mã/Ký hiệu*: Tự động loại bỏ dấu cách và ký tự đặc biệt, chỉ cho phép chữ in hoa và chữ số `[A-Z0-9]` chuẩn ERP, bảo đảm toàn vẹn khi kết xuất bảng công sang Excel và phần mềm BHXH.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/he-thong` phản hồi HTTP 200 OK.

  - **Phase 190 (2026-11-05) — Tối Ưu Bố Cục Thẻ Hero, Tác Giả & Biểu Tượng Module Thông Báo**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai toàn diện 5 cải tiến chuyên môn theo thẩm định của Kế toán trưởng đối với phân hệ Thông Báo & Sự Kiện Doanh Nghiệp (`src/app/thong-bao/page.tsx`):
        1. *Lược bỏ dòng chú thích phụ dưới tiêu đề H1*: Xóa bỏ hoàn toàn thẻ `<p>` giải thích *"Kênh cập nhật tin tức, sự kiện..."*, mang lại diện mạo sắc sảo, dứt khoát cho tài khoản Admin.
        2. *Cân đối bố cục thẻ thông báo (Hero Card / Balanced Grid)*: Tự động phát hiện khi số lượng bài viết là số lẻ (`filteredList.length % 2 !== 0 && index === 0`), nâng thẻ đầu tiên thành Hero Card chiếm trọn 2 cột (`col-span-1 md:col-span-2`), 2 thẻ sau chia đều 2 cột, loại bỏ hoàn toàn khoảng trống "chết" ở góc phải hàng 2.
        3. *Khắc phục lỗi cắt cụt chữ tác giả*: Nới rộng độ rộng tối đa `truncate max-w-[140px]` thành `max-w-[220px] sm:max-w-[260px]`, hiển thị trọn vẹn danh xưng các khối phòng ban (*Ban Giám Đốc & Công Đoàn*, *Phòng Kế Toán & Tài Chính*).
        4. *Đồng bộ biểu tượng Widget Hỗ trợ & Khẩn cấp*: Đổi icon `<Headset />` (chăm sóc khách hàng bên ngoài) sang `<PhoneCall />` (cuộc gọi trực ban / liên hệ khẩn cấp nội bộ), dọn dẹp import thừa.
        5. *Bảo vệ vùng bấm Admin trên thẻ*: Tăng kích thước touch target (`p-1.5`, `size={15}`) và bọc `onClick={(e) => e.stopPropagation()}` độc lập cho nút Sửa (`PencilSimple`) và Xóa (`Trash`), triệt tiêu xung đột mở modal xem chi tiết bài viết.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/thong-bao` phản hồi HTTP 200 OK.

  - **Phase 191 (2026-11-05) — Nâng Cấp Nghiệp Vụ Sự Kiện Thời Gian Thực & Tối Ưu Quản Trị Module Thông Báo**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai toàn diện 4 cải tiến nghiệp vụ và quản trị chuyên sâu theo phân tích của Kế toán trưởng đối với phân hệ Thông Báo & Sự Kiện (`src/app/thong-bao/page.tsx`):
        1. *Chuẩn hóa Widget "Sự kiện sắp diễn ra" chuẩn thời gian thực*: Cập nhật danh mục sự kiện theo đúng tháng hiện hành (Tháng 11/2026 - T11), loại bỏ hoàn toàn các sự kiện cũ tháng 10. Bổ sung các mốc quản trị tài chính - nhân sự chuẩn: Chi trả lương & Đối soát EWA (05/11), Nộp tờ khai thuế TNCN (15/11), Chốt bảng công & OT (25/11), Townhall T11 (30/11).
        2. *Bổ sung nút "Chỉnh sửa bài viết" ngay trong Modal Xem chi tiết cho Admin*: Cho phép Admin khi đọc toàn văn nội dung thông báo có thể bấm nút `Chỉnh sửa` ngay trên header modal (kèm icon `PencilSimple`) để mở thẳng form biên tập, không bị ngắt quãng trải nghiệm.
        3. *Làm sạch Tiêu đề bài viết*: Loại bỏ triệt để các emoji thủ công (`📢`, `⚡`, `📋`) ở đầu tiêu đề bằng hàm chuẩn hóa `cleanTitle()`, tránh xung đột trùng lặp với icon vector chính thức của Badge hệ thống.
        4. *Tối ưu Danh bạ Hotline (Widget 2) thành tương tác 1 chạm*: Gắn link gọi trực tiếp `tel:02473008888,101` (hỗ trợ quay số nhánh tự động) và `mailto:...`, sao chép đầy đủ số tổng đài kèm số máy lẻ (`024 7300 8888 (máy lẻ 101)`).
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/thong-bao` phản hồi HTTP 200 OK.

  - **Phase 192 (2026-11-05) — Nâng Cấp Quản Trị Tiêu Điểm, Ghim Nhanh & Lịch Trình Tương Tác**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai toàn diện 5 cải tiến nghiệp vụ và quản trị chuyên sâu theo phân tích của Kế toán trưởng đối với phân hệ Thông Báo & Sự Kiện (`src/app/thong-bao/page.tsx`):
        1. *Cập nhật nội dung thẻ Tiêu điểm chuẩn Tháng 11/2026*: Thay thế sự kiện du lịch tháng 10 đã hết hạn bằng thông báo chiến lược: *"Kế hoạch Đánh giá Thi đua & Quyết toán Tài chính Cuối Năm 2026"* ban hành bởi Ban Giám Đốc & Công Đoàn vào ngày 04/11/2026 (KPI, quyết toán EWA, lương tháng 13).
        2. *Thao tác Ghim/Bỏ ghim nhanh một chạm (Quick Toggle Pin)*: Cho phép Admin bấm trực tiếp vào icon Ghim `<PushPin />` trên thẻ để Ghim hoặc Bỏ ghim tức thì qua `PUT /api/thong-bao` mà không cần vào form sửa.
        3. *Nâng cấp Thẻ Tiêu điểm (Hero Banner) cân bằng thị giác 2 cột*: Áp dụng nền gradient trang trọng (`bg-gradient-to-br from-amber-50/25 via-white to-blue-50/20`), hiển thị `line-clamp-3 sm:line-clamp-4` và liên kết *"Xem chi tiết →"*, triệt tiêu hoàn toàn khoảng trắng chết ở đáy Cột trái.
        4. *Tương tác Chi tiết Sự kiện trong Widget 1 (Interactive Event Modal)*: Cho phép click vào từng sự kiện mở Popup chi tiết (thời gian, địa điểm, mô tả, nút hành động mở Google Meet / Bảng lương / Báo cáo thuế / Chấm công). Đổi icon tiêu đề sang `<CalendarDots />`.
        5. *Đồng bộ Icon trên Tab Bar & Mờ số 0*: Gắn icon mini (`ListDashes`, `WarningCircle`, `CalendarCheck`, `ShieldCheck`, `Megaphone`) vào từng tab, làm mờ con số 0 khi không có bài viết.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/thong-bao` phản hồi HTTP 200 OK.

  - **Phase 193 (2026-11-05) — Nâng Cấp Biểu Mẫu Ban Hành Văn Bản & Quyết Định Nội Bộ Chuẩn ERP**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai toàn diện 5 cải tiến nghiệp vụ và quản trị chuyên sâu đối với Modal Đăng/Sửa thông báo nội bộ (`src/app/thong-bao/page.tsx`):
        1. *Bổ sung Phạm vi áp dụng (Target Department)*: Cho phép Admin chọn đối tượng nhận: Toàn thể công ty (Mặc định), Khối Văn phòng, Khối Kỹ thuật, Khối Kế toán, Cấp Quản lý.
        2. *Bổ sung Đơn vị ban hành (Author Authority)*: Tùy chọn danh xưng cơ quan ban hành chính thức: Ban Giám Đốc & Công Đoàn, Phòng Kế Toán & Tài Chính, Phòng Nhân Sự, Phòng Kỹ Thuật & IT.
        3. *Bổ sung Văn bản pháp lý đính kèm*: Thêm trường Số hiệu quyết định (ví dụ `12/2026/QĐ-TGĐ`) và Liên kết file đính kèm (PDF/Drive). Modal xem chi tiết hiển thị huy hiệu số văn bản và banner đính kèm có nút mở tệp.
        4. *Làm sạch Dropdown Danh mục*: Loại bỏ 100% emoji thủ công, chuẩn hóa tên danh mục: Chính sách & Quy chế nội bộ, Sự kiện & Hoạt động, Khẩn cấp & Cảnh báo, Thông báo hành chính chung.
        5. *Nâng cấp Khối Ghim Tiêu điểm & Thanh công cụ Soạn thảo*: Thay checkbox thô sơ bằng Hộp Toggle Banner có icon `<PushPin />`. Bổ sung thanh công cụ nhanh trên Textarea: nút `[+ Mẫu Quyết định]`, `[+ Dấu •]`, `[+ Số 1.]`.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/thong-bao` phản hồi HTTP 200 OK.

  - **Phase 194 (2026-11-05) — Mài Giũa Micro UX & Chuẩn Hóa Toàn Diện Biểu Mẫu Ban Hành Văn Bản**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện 5 điểm mài giũa vi mô cho Modal Ban hành văn bản & thông báo nội bộ (`src/app/thong-bao/page.tsx`):
        1. *Lược bỏ dòng chú thích phụ*: Xóa thẻ phụ *"Phân hệ điều hành quản trị nội bộ doanh nghiệp"*, giúp header phẳng phiu, không rườm rà.
        2. *Nâng cấp Toggle Switch Slider Ghim Tiêu điểm*: Thay checkbox vuông đơn sơ bằng công tắc trượt animated vàng hổ phách (`peer-checked:bg-amber-500`) chuẩn modern SaaS.
        3. *Gắn icon trực quan*: Bổ sung icon `<FileText />` cho ô Số hiệu và `<Paperclip />` cho ô Liên kết tệp đính kèm.
        4. *Bảo vệ dữ liệu nút Mẫu*: Xác nhận an toàn trước khi chèn mẫu quyết định nếu ô nội dung đã có text, triệt tiêu rủi ro ghi đè mất dữ liệu.
        5. *Đồng bộ icon hành động Submit*: Thêm icon `<PaperPlaneTilt weight="bold" />` cho nút *Ban hành thông báo* và `<Check weight="bold" />` cho *Cập nhật thay đổi*.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/thong-bao` phản hồi HTTP 200 OK.

  - **Phase 195 (2026-11-05) — Hoàn Thiện An Toàn Dữ Liệu, Chọn Tệp Máy Tính & Tùy Biến Đơn Vị Ban Hành**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai toàn diện 3 cải tiến phòng thủ dữ liệu và chức năng thực tế cho Modal Ban hành văn bản (`src/app/thong-bao/page.tsx`):
        1. *Chống mất trắng dữ liệu (Data Loss Protection)*: Bổ sung hàm `handleSafeCloseEditor()` chặn thao tác phím `Escape`, nút `X`, và nút `Hủy` khi form đang có dữ liệu gõ dở (`isDirty`). Đưa ra cảnh báo xác nhận trước khi hủy.
        2. *Tiện ích Chọn file từ máy tính (Local File Picker)*: Tích hợp nút `[ 📎 Chọn file từ máy ]` (icon `UploadSimple`) và input file ẩn, cho phép kế toán/thư ký click chọn file PDF/Word từ máy tính và tự động điền đường dẫn tài liệu.
        3. *Tùy biến Đơn vị ban hành linh hoạt*: Bổ sung tùy chọn `Khác (Nhập tùy chỉnh)...` trong dropdown Đơn vị ban hành, tự động mở ô input nhập tên đơn vị riêng biệt (như Ban Kiểm Soát, Phòng Dự Án...).
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Route `/thong-bao` phản hồi HTTP 200 OK.

  - **Phase 196 (2026-11-05) — Nâng Cấp Toàn Diện Trải Nghiệm Vai Trò Nhân Viên (Role Employee)**:
      - **Yêu cầu & Nghiệp vụ**: Triển khai toàn diện 4 cải tiến nghiệp vụ và trải nghiệm dành riêng cho tài khoản Nhân viên (`role: EMPLOYEE`) đối với phân hệ Thông Báo & Sự Kiện (`src/app/thong-bao/page.tsx`):
        1. *Khắc phục lỗi ngõ cụt của nút "Xem tất cả sự kiện công ty >"*: Thay thế logic lọc tab rỗng bằng việc kích hoạt Modal/Dialog **"Lịch Trình & Sự Kiện Toàn Doanh Nghiệp - Tháng 11/2026"**, hiển thị chi tiết toàn bộ 4 mốc sự kiện (Chi trả lương, Kê khai thuế, Chốt bảng công OT, Họp Townhall) kèm mô tả, thời gian, địa điểm và link hành động nghiệp vụ.
        2. *Quản lý trạng thái Đã đọc / Chưa đọc (Read / Unread State)*: Tự động theo dõi các bài đã đọc qua `localStorage`. Gắn badge `Mới` (chấm xanh pulse) trên các bài chưa xem. Lấp đầy khoảng trống Header bên phải khi ẩn nút Admin bằng widget `🔔 X thông báo mới` và nút `Đã đọc tất cả`.
        3. *Xác nhận tiếp nhận quy chế (Employee Acknowledgement)*: Bổ sung nút `[ ✔ Tôi đã đọc & tiếp nhận thông báo ]` trong modal xem chi tiết. Khi nhân viên xác nhận, hiển thị huy hiệu xanh `✔ Bạn đã tiếp nhận thông báo này` (tạo bằng chứng tuân thủ quy chế nội bộ).
        4. *Nút Hành Động Ngữ Cảnh (Contextual CTA)*: Tự động nhận diện nội dung văn bản để xuất hiện nút điều hướng 1-chạm (Thông báo Tạm ứng EWA -> Nút `Đăng ký Tạm ứng EWA →` tới `/tam-ung-luong`; Thông báo KPI/Lương -> Nút `Kiểm tra Bảng lương →` tới `/bang-luong-hang-loat`; Thông báo Bảo trì/Chấm công -> Nút `Vào Cổng Chấm công →` tới `/cham-cong`).
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Next.js Turbopack dev server hoạt động ổn định trên localhost:3000.

  - **Phase 197 (2026-11-05) — Chuẩn Hóa Logic CTA Nghiệp Vụ, Mốc Sự Kiện Thuế & Nâng Cấp Helpdesk Widget**:
      - **Yêu cầu & Nghiệp vụ**: Hoàn thiện 5 điểm cốt lõi theo thẩm định của Kế toán trưởng đối với tài khoản Nhân viên (`src/app/thong-bao/page.tsx`):
        1. *Khắc phục lỗi bắt nhầm CTA trên thẻ Tiêu điểm*: Tái cấu trúc hàm `getAnnouncementCTA` ưu tiên kiểm tra từ khóa Thi đua, KPI, Đánh giá, Khen thưởng $\rightarrow$ Gán chính xác nút **`[ Kiểm tra Bảng lương & KPI → ]`** dẫn tới `/bang-luong-hang-loat`.
        2. *Chuẩn hóa Mốc sự kiện 15/11 theo góc nhìn Nhân viên*: Đổi từ hạn nộp tờ khai thuế của kế toán sang quyền lợi người lao động: **`"Hạn nộp Chứng từ Giảm trừ gia cảnh & Đăng ký Người phụ thuộc"`** (nút *Kiểm tra Thuế TNCN* dẫn tới `/tinh-thue-tncn`).
        3. *Chuẩn hóa CTA thông báo Bảo trì hệ thống*: Đổi CTA khi server bảo trì thành **`[ Liên hệ IT Support 24/7 → ]`** kết nối hotline trực ban (`tel:02473008888,101`).
        4. *Đổi icon Widget Hỗ trợ sang `<Headset />`*: Nâng cấp icon đại diện cho Tổng đài hỗ trợ đa kênh (Hotline + Email) chuẩn ERP.
        5. *Nâng cấp Nút Sao chép Hotline*: Bọc thành pill button đạt chuẩn WCAG touch target (`px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800`), phản hồi trạng thái `Đã chép ✓` rõ ràng.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Giao diện tài khoản Nhân viên đạt độ chuẩn xác nghiệp vụ 100%.

  - **Phase 198 (2026-11-05) — Lược Bỏ Dòng Chú Thích Phụ Cấp Trong Phiếu Lương**:
      - **Yêu cầu & Nghiệp vụ**: Loại bỏ hoàn toàn dòng chú thích *"Tích chọn để bổ sung hoặc bỏ tích để loại bỏ phụ cấp cho nhân sự này"* tại mục *2. Phụ cấp & Hỗ trợ (Tổng cộng)* trong Modal Phiếu lương cá nhân (`src/app/bang-luong-hang-loat/page.tsx`).
      - **Kết quả**: Giao diện phiếu lương phẳng phiu, chuẩn báo cáo tài chính trang trọng, không còn các dòng giải thích thừa thãi.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 199 (2026-11-05) — Chuẩn Hóa Định Dạng Kỳ Lương Tháng Trước Năm Sau (MM/YYYY)**:
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu chuyển đổi badge kỳ lương trong Phiếu lương chi tiết (`src/app/bang-luong-hang-loat/page.tsx`) từ định dạng quốc tế *"Tháng 2026-11"* sang định dạng chuẩn kế toán Việt Nam (tháng trước, năm sau): **`"Tháng 11/2026"`**.
      - **Triển khai**:
        1. Cập nhật pill badge màu ngọc tại dòng 4553 trong Modal Phiếu Lương Chi Tiết Gross - Net: Chuyển `Tháng {selectedMonth}` thành `Tháng {selectedMonth.includes("-") ? `${selectedMonth.split("-")[1]}/${selectedMonth.split("-")[0]}` : selectedMonth}` $\rightarrow$ Kết quả hiển thị: **`Tháng 11/2026`**.
        2. Đồng bộ tiêu đề Modal Thêm Nhân Sự (dòng 5698) sang `(Tháng 11/2026)`.
        3. Đồng bộ trạng thái nạp dữ liệu và empty state phiếu lương cá nhân (dòng 1740, 1753, 3534).
        4. Giữ nguyên 100% màu sắc và styling chuẩn của badge: `bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700`.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 200 (2026-11-05) — Bỏ Nút Đồng Bộ Thủ Công & Nâng Cấp Tự Động Đồng Bộ Liên Tục (Live ERP Sync)**:
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ mục "Đồng bộ dữ liệu" / nút "[ 🔄 Đồng bộ dữ liệu mới nhất ]" trên thanh toolbar trang Bảng lương (`src/app/bang-luong-hang-loat/page.tsx`) và chuyển sang cơ chế hoàn toàn tự động đồng bộ liên tục ngầm.
      - **Triển khai**:
        1. *Loại bỏ Cột 4 thủ công*: Xóa bỏ nút bấm thủ công và nhãn "Đồng bộ dữ liệu". Tái cấu trúc lưới Grid từ 5 cột (`xl:grid-cols-5`) sang 4 cột cân xứng (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`), giúp thanh thiết lập thông thoáng, rộng rãi và cân bằng.
        2. *Nâng cấp cơ chế Tự động Đồng bộ Liên tục (Real-time Live Sync)*:
           - Tự động nạp dữ liệu khi vào trang hoặc chuyển đổi tháng/kỳ tính thuế.
           - Lắng nghe sự kiện `visibilitychange` khi người dùng quay lại tab làm việc.
           - Lắng nghe sự kiện `storage` khi có cập nhật dữ liệu từ tab khác.
           - Bổ sung lắng nghe sự kiện `attendance_updated` khi có bản ghi quẹt thẻ/chấm công mới phát sinh từ hệ thống.
           - Thiết lập bộ đếm polling ngầm tự động mỗi 30 giây khi tab đang active để bảng lương luôn phản ánh dữ liệu mới nhất mà kế toán không cần bấm tay.
        3. *Bảo toàn 100% màu sắc & layout các khối còn lại*.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 201 (2026-11-05) — Lược Bỏ Chữ "ERP" Trong Nhãn Tháng Chốt Công**:
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu bỏ chữ *"ERP"* trong nhãn *"Tháng chốt công ERP"* tại Cột 3 thanh thiết lập bảng lương (`src/app/bang-luong-hang-loat/page.tsx`).
      - **Triển khai**:
        - Đổi nhãn thành **`Tháng chốt công`**.
        - Giữ nguyên 100% typography `text-xs font-semibold text-slate-600 dark:text-slate-300`, badge trạng thái Đang mở / Đã khóa chốt và layout xung quanh.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 202 (2026-11-05) — Lược Bỏ Chữ "ERP" Trong Dữ Liệu Chấm Công & Tạm Ứng**:
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu bỏ chữ *"ERP"* trong thẻ trạng thái *"Dữ liệu Chấm công & Tạm ứng ERP"* tại thanh Live Status (`src/app/bang-luong-hang-loat/page.tsx`).
      - **Triển khai**:
        - Đổi thành: **`Dữ liệu Chấm công & Tạm ứng`** (kèm số lượng nhân sự).
        - Đồng bộ nhãn mặc định trong bộ chọn tháng `src/components/dung-chung/chon-thang-lich.tsx` sang `"Tháng chốt công"`.
        - Bảo toàn 100% màu sắc xanh ngọc `text-emerald-800 dark:text-emerald-300`, badge styling và layout xung quanh.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 203 (2026-11-05) — Lược Bỏ Dòng Chú Thích Cấu Hình Phụ Cấp & Phúc Lợi**:
      - **Yêu cầu & Nghiệp vụ**: Loại bỏ dòng chú thích *"Bật/tắt ô kiểm để áp dụng hoặc sửa số tiền phụ cấp cho toàn bộ nhân sự theo thời gian thực."* tại khối cấu hình Chính Sách Phụ Cấp & Phúc Lợi Doanh Nghiệp (`src/app/bang-luong-hang-loat/page.tsx`).
      - **Kết quả**: Giao diện gọn gàng, trang trọng chuẩn ERP, tập trung vào tiêu đề và các thao tác nghiệp vụ cốt lõi.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 204 (2026-11-05) — Lược Bỏ Badge "Live ERP" & "Dữ Liệu Chấm Công & Tạm Ứng"**:
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ 2 mục: badge `• Live ERP |` và pill badge `(✔) Dữ liệu Chấm công & Tạm ứng ERP (X nhân sự)` tại dải trạng thái dữ liệu `src/app/bang-luong-hang-loat/page.tsx`.
      - **Kết quả**: Giao diện thanh trạng thái dữ liệu trở nên cực kỳ tinh gọn, chỉ giữ lại thông báo kết quả đồng bộ (`syncMessage`), thời gian cập nhật gần nhất (`lastSyncedAt`) và các chỉ số kiểm tra dữ liệu (`Hợp lệ`, `Cảnh báo`).
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 205 (2026-11-05) — Lược Bỏ Badge "Live ERP" Trong Module Chấm Công**:
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ badge `• Live ERP` tại thanh điều hướng phụ tab Tổng hợp Báo cáo trong Module Chấm công (`src/components/cham-cong/giao-dien-cham-cong-erp.tsx`).
      - **Kết quả**: Giao diện tab Tổng hợp Báo cáo phẳng phiu, tinh gọn, loại bỏ các nhãn debug thừa thãi, chỉ giữ lại các tác vụ quan trọng như Chốt & Khóa kỳ, Mở khóa và Nhật ký kiểm toán.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 206 (2026-11-05) — Lược Bỏ 2 Nút "Tính Bảng Lương" & "Đồng Bộ Máy Chấm Công", Kích Hoạt Tự Động Đồng Bộ Liên Tục**:
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ 2 nút bấm: `[ 🖩 Tính Bảng Lương Tháng 11/2026 ]` và `[ 🔄 Đồng bộ máy chấm công ]` trên thanh tác vụ của module Chấm công (`src/components/cham-cong/giao-dien-cham-cong-erp.tsx`) và để hệ thống luôn luôn tự động đồng bộ liên tục ngầm.
      - **Triển khai**:
        1. *Loại bỏ 2 nút trên UI*: Gỡ bỏ cả 2 nút bấm thủ công, giúp thanh điều hướng Chấm công tinh gọn, chuẩn nghiệp vụ vận hành, không bị che khuất hoặc rối mắt.
        2. *Kích hoạt Tự Động Đồng Bộ Liên Tục (Silent Live Sync)*:
           - Tự động đồng bộ ngay sau khi mở giao diện chấm công (1.2s).
           - Tự động đồng bộ khi người dùng quay lại tab trình duyệt (`visibilitychange`).
           - Tự động đồng bộ khi có phát sinh quẹt thẻ mới hoặc thay đổi từ tab khác (`storage`, `attendance_updated`).
           - Tự động rà soát ngầm theo chu kỳ mỗi 30 giây khi tab đang active (đồng bộ 2 chiều dữ liệu vào/ra, SQL Server 2019 và báo cáo tính công).
           - Bổ sung cờ `silent: boolean = false` cho `handleSynchronizeAllData` để quá trình tự động đồng bộ diễn ra mượt mà, không hiển thị toast làm phiền người dùng.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 207 (2026-11-05) — Lược Bỏ Dòng Chú Thích Phân Công Lịch Trình Làm Việc**:
      - **Yêu cầu & Nghiệp vụ**: Loại bỏ dòng chú thích *"Chọn nhân viên đơn lẻ hoặc cả phòng ban từ cây bên trái để lọc và phân ca. Bấm vào từng dòng để đổi ca hoặc dùng thanh gán nhanh hàng loạt."* trong tab Sắp Xếp & Phân Công Lịch Trình (`src/components/cham-cong/giao-dien-cham-cong-erp.tsx`).
      - **Kết quả**: Thẻ tiêu đề gọn gàng, phẳng phiu, tập trung vào tên danh mục và huy hiệu *"Tự động lưu thời gian thực"*, đạt độ thẩm mỹ chuẩn UI/UX cao cấp.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 208 (2026-11-05) — Lược Bỏ Dòng Chú Thích Tiêu Đề Trong Module Tạm Ứng Tiền Lương**:
      - **Yêu cầu & Nghiệp vụ**: Loại bỏ dòng chú thích phụ bên dưới tiêu đề *"Quản Lý Tạm Ứng Tiền Lương (EWA 24/7)"* tại `src/app/tam-ung-luong/page.tsx`.
      - **Kết quả**: Giao diện phần đầu trang Tạm ứng phẳng phiu, thanh thoát và hiện đại, đồng bộ phong cách tối giản chuẩn ERP với các module Bảng lương và Chấm công.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 209 (2026-11-05) — Lược Bỏ Nút Dấu Chấm Hỏi TermHelp Trong Module Tạm Ứng**:
      - **Yêu cầu & Nghiệp vụ**: Loại bỏ nút dấu chấm hỏi `?` (component `<TermHelp term="EWA" size="sm" />`) cạnh tiêu đề chính tại `src/app/tam-ung-luong/page.tsx`.
      - **Kết quả**: Tiêu đề trang Tạm ứng tiền lương phẳng phiu, sạch sẽ, chỉ giữ lại tên chức năng và badge phân quyền (*Quản Trị Doanh Nghiệp* / *Cá Nhân Nhân Viên*).
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 210 (2026-11-05) — Lược Bỏ Nút "Đồng Bộ Chấm Công & Tạm Ứng", Kích Hoạt Tự Động Đồng Bộ Liên Tục Trong Module Tạm Ứng**:
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ nút bấm `[ 🔄 Đồng bộ Chấm công & Tạm ứng ]` trên thanh Header của module Tạm ứng tiền lương (`src/app/tam-ung-luong/page.tsx`) và chuyển sang cơ chế tự động đồng bộ liên tục ngầm.
      - **Triển khai**:
        1. *Loại bỏ nút thủ công*: Gỡ bỏ hoàn toàn nút bấm thủ công, giúp góc phải Header chỉ tập trung vào nút hành động cốt lõi `Tạo phiếu tạm ứng mới` / `Yêu cầu tạm ứng lương`.
        2. *Cơ chế Tự Động Đồng Bộ Liên Tục (Live Auto Sync)*:
           - Tự động nạp dữ liệu khi mở trang.
           - Tự động làm mới dữ liệu khi người dùng chuyển tab quay lại (`visibilitychange`).
           - Tự động đồng bộ ngay khi có phát sinh chấm công hoặc thao tác từ tab khác (`storage`, `attendance_updated`).
           - Polling ngầm định kỳ mỗi 30 giây khi tab đang active.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 211 (2026-11-05) — Lược Bỏ 2 Badge "Master Data ERP" & "Quyền: Super Admin" Trong Modal Thông Tin Công Ty**:
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ 2 huy hiệu `Master Data ERP` và `Quyền: Super Admin` tại tiêu đề Modal Khai báo Thông tin Doanh nghiệp (`src/components/quan-ly/giao-dien-quan-ly-erp.tsx`).
      - **Kết quả**: Tiêu đề Modal trở nên gọn gàng, trang trọng chuẩn biểu mẫu khai báo pháp lý doanh nghiệp, không còn các nhãn kỹ thuật rườm rà.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 212 (2026-11-05) — Lược Bỏ Dòng Chú Thích Tiêu Đề Modal Thông Tin Doanh Nghiệp**:
      - **Yêu cầu & Nghiệp vụ**: Loại bỏ dòng chú thích *"Cấu hình thông tin pháp lý doanh nghiệp, cơ quan thuế và tài khoản trích chi lương"* tại Modal Khai báo Thông tin Doanh nghiệp (`src/components/quan-ly/giao-dien-quan-ly-erp.tsx`).
      - **Kết quả**: Cửa sổ khai báo thông tin công ty đạt độ tối giản, phẳng phiu, tập trung trọn vẹn vào form nhập liệu pháp lý doanh nghiệp và tài khoản ngân hàng.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0.
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 213 (2026-11-05) — Sửa Lỗi Rớt Dòng Các Nhãn Thông Tin Nhân Viên ("Ngày cấp:", "Điện thoại:", "Quê quán:"):**
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu khắc phục lỗi các chữ bị ngắt thành 2 dòng ("Ngày" / "cấp:", "Điện" / "thoại:", "Quê" / "quán:") trong form thông tin hồ sơ nhân viên (`src/components/quan-ly/giao-dien-quan-ly-erp.tsx`).
      - **Triển khai**:
        1. *Chuẩn hóa Độ rộng Label & Ngăn rớt dòng*:
           - Nâng độ rộng cố định từ `w-14` (56px) lên `w-[72px]` cho toàn bộ 5 nhãn ở cột thông tin liên lạc bên phải: `Chức vụ:`, `Ngày cấp:`, `Điện thoại:`, `Quê quán:`, `Ngày ra:`.
           - Bổ sung thuộc tính `whitespace-nowrap` giúp chữ luôn nằm gọn gàng trên **1 dòng duy nhất**, ngăn chặn triệt để mọi lỗi gãy dòng do khoảng trắng giữa các từ tiếng Việt.
           - Căn thẳng hàng dọc hoàn hảo các ô input bên phải (`w-28` và `w-36`).
        2. *Bảo toàn Giao diện*:
           - Giữ nguyên 100% màu sắc font chữ, padding, border và logic state của form.
           - Không ảnh hưởng đến các cột xung quanh.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 214 (2026-11-05) — Lược Bỏ Dòng Chú Thích Tiêu Đề Trong Modal Khai Báo Chức Vụ:**
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ dòng chú thích *"Định danh chức danh chuyên môn, cấp bậc quản lý và chế độ phụ cấp trách nhiệm theo Luật Lao Động."* trong form cấu hình thông tin chức danh của Modal Khai báo Chức vụ (`src/components/quan-ly/giao-dien-quan-ly-erp.tsx`).
      - **Triển khai**:
        - Gỡ bỏ hoàn toàn thẻ `<p>` chú thích dưới tiêu đề Form Chức danh.
        - Giữ nguyên tiêu đề `<h4>`, icon `Briefcase`, badge phân cấp quản lý và badge số lượng nhân sự đảm nhiệm.
        - Tuân thủ chuẩn `antigravityrules`: minimal diff (-3 dòng code), giữ nguyên toàn bộ giao diện và logic xung quanh.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 215 (2026-11-05) — Lược Bỏ Chú Thích Mô Tả Trách Nhiệm Công Việc (JD & KPI):**
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ dòng chú thích *"Căn cứ xây dựng bản mô tả công việc (JD) và tiêu chuẩn đánh giá KPI."* dưới trường nhập liệu Mô tả trách nhiệm công việc & phạm vi quyền hạn trong Modal Khai báo Chức vụ (`src/components/quan-ly/giao-dien-quan-ly-erp.tsx`).
      - **Triển khai**:
        - Gỡ bỏ hoàn toàn thẻ `<div>` chú thích dưới ô input.
        - Giữ nguyên ô nhập liệu `positionDescInput`, label và các trường dữ liệu xung quanh.
        - Tuân thủ chuẩn `antigravityrules`: minimal diff (-3 dòng code), bảo toàn 100% giao diện và màu sắc.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 216 (2026-11-05) — Lược Bỏ Dòng Chú Thích Tiêu Đề Modal Khai Báo Bộ Phận:**
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ dòng chú thích *"Định danh phòng ban, mã hạch toán chi phí (Cost Center) và phân bổ quyền quản trị duyệt công."* trong Modal Khai báo Bộ phận / Phòng ban (`src/components/quan-ly/giao-dien-quan-ly-erp.tsx`).
      - **Triển khai**:
        - Gỡ bỏ hoàn toàn thẻ `<p>` chú thích dưới tiêu đề Form Thông tin Bộ phận.
        - Giữ nguyên tiêu đề `<h4>`, icon `TreeStructure`, badge mã Cost Center và huy hiệu Quy mô nhân sự (`{assignedEmployeesToDept.length} người`).
        - Tuân thủ chuẩn `antigravityrules`: minimal diff (-3 dòng code), giữ nguyên toàn bộ giao diện và màu sắc.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 217 (2026-11-05) — Lược Bỏ Dòng Chú Thích Tiêu Đề Modal Khai Báo Ngày Lễ:**
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ dòng chú thích *"Thiết lập các ngày nghỉ lễ hưởng nguyên lương và hệ số làm thêm giờ theo Luật LĐ"* tại tiêu đề Modal Khai Báo Danh Mục Ngày Lễ & Nghỉ Bù (`src/components/quan-ly/giao-dien-quan-ly-erp.tsx`).
      - **Triển khai**:
        - Gỡ bỏ hoàn toàn thẻ `<p>` chú thích dưới tiêu đề Modal.
        - Căn giữa dọc `flex items-center gap-3` giữa icon `CalendarPlus` và tiêu đề `<h3>`.
        - Giữ nguyên các nút chức năng `[ Nạp lễ Quốc Gia ]`, `[ + Thêm ngày ]`, `[ Đóng ]` và toàn bộ bảng danh mục ngày lễ.
        - Tuân thủ chuẩn `antigravityrules`: minimal diff (-3 dòng code), giữ nguyên toàn bộ giao diện và màu sắc.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 218 (2026-11-05) — Lược Bỏ Nút "Bảng Lương Hàng Loạt" Tại Trang Công Cụ Tính Thuế:**
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ nút điều hướng `[ 👥 Bảng lương hàng loạt ]` tại thanh Header của module Công cụ tính thuế TNCN (`src/app/tinh-thue-tncn/page.tsx`).
      - **Triển khai**:
        - Gỡ bỏ thẻ `<Link href="/bang-luong-hang-loat">` trên header trang.
        - Dọn dẹp import biểu tượng `Users` không còn sử dụng.
        - Giữ nguyên các nút chức năng `[ ✨ Tối ưu thuế ]`, `[ Chia sẻ kết quả ]`, `[ In / Xuất PDF ]`.
        - Tuân thủ chuẩn `antigravityrules`: minimal diff, bảo toàn 100% màu sắc và layout.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 219 (2026-11-05) — Lược Bỏ Dòng Chú Thích Tiêu Đề Quản Lý Người Phụ Thuộc (NPT):**
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ dòng chú thích *"Phê duyệt hồ sơ NPT, theo dõi hạn hồ sơ và đồng bộ tự động vào kỳ tính lương hàng tháng."* tại Header bảng Quản lý Người phụ thuộc (`src/app/toi-uu-thue/page.tsx`).
      - **Triển khai**:
        - Gỡ bỏ thẻ `<p>` chú thích dưới tiêu đề Quản lý NPT.
        - Giữ nguyên tiêu đề `<h2>`, icon `UsersThree`, badge phân quyền (`Quản trị viên / Kế toán` / `Cá nhân`), nút `[ + Đăng ký NPT mới ]` và bảng dữ liệu NPT.
        - Tuân thủ chuẩn `antigravityrules`: minimal diff, bảo toàn 100% màu sắc và layout.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 220 (2026-11-05) — Lược Bỏ Dòng Chú Thích Tiêu Đề Chiến Lược Tối Ưu Thuế Gia Đình:**
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ dòng chú thích *"Đăng ký con cái/bố mẹ già cho ai để tổng số thuế cả 2 vợ chồng nộp về ngân sách là THẤP NHẤT?"* dưới tiêu đề Chiến Lược Tối Ưu Giảm Trừ Gia Cảnh Vợ Chồng (`src/app/toi-uu-thue/page.tsx`).
      - **Triển khai**:
        - Gỡ bỏ thẻ `<p>` chú thích dưới tiêu đề tab Gia đình.
        - Giữ nguyên tiêu đề `<h2>`, icon `Scale`, nút nạp kịch bản mẫu và công cụ mô phỏng phân bổ giảm trừ NPT 2 vợ chồng.
        - Tuân thủ chuẩn `antigravityrules`: minimal diff, bảo toàn 100% màu sắc và layout.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 221 (2026-11-05) — Lược Bỏ Chú Thích Bảng Ma Trận Kịch Bản Phân Bổ Gia Đình:**
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ dòng chú thích *"Xem chi tiết phép tính phân bổ, mức thuế & lương net từng phương án"* dưới tiêu đề Bảng ma trận kiểm tra tất cả các kịch bản phân bổ (`src/app/toi-uu-thue/page.tsx`).
      - **Triển khai**:
        - Gỡ bỏ thẻ `<p>` chú thích trong thanh mở rộng collapsible bảng ma trận.
        - Giữ nguyên tiêu đề `<h3>`, icon `Scale`, badge số lượng phương án (`{famResult.allScenarios.length} phương án`) và nút toggle `[ Xem chi tiết bảng / Thu gọn ]`.
        - Tuân thủ chuẩn `antigravityrules`: minimal diff, bảo toàn 100% màu sắc và layout.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 222 (2026-11-05) — Lược Bỏ Dòng Chú Thích Kỹ Thuật Menu Cài Đặt Người Dùng:**
      - **Yêu cầu & Nghiệp vụ**: Người dùng yêu cầu loại bỏ dòng chú thích mang tính kỹ thuật *"Mở khung cài đặt hệ thống ở giữa màn hình"* dưới mục Cài đặt chung & Tùy chọn trong Dropdown tài khoản người dùng (`src/components/dung-chung/chuyen-doi-che-do-khach.tsx`).
      - **Triển khai**:
        - Gỡ bỏ thẻ `<p>` chú thích dưới tên mục Cài đặt.
        - Giữ nguyên mục "Cài đặt chung & Tùy chọn", icon `Gear` và nút mũi tên điều hướng.
        - Giao diện menu trở nên tinh gọn, chuẩn nghiệp vụ phần mềm quản trị doanh nghiệp.
        - Tuân thủ chuẩn `antigravityrules`: minimal diff (-3 dòng code), bảo toàn 100% màu sắc và layout.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).

  - **Phase 223 (2026-11-05) — Nâng Cấp Toàn Diện Trung Tâm Cài Đặt & Dropdown Tài Khoản Cho Super Admin Chuẩn Quản Trị Doanh Nghiệp ERP:**
      - **Yêu cầu & Nghiệp vụ**: Triển khai toàn bộ đề xuất của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế & Tài chính đối với Trung tâm Cài đặt (`SettingsCenterModal`) và Dropdown menu Tài khoản (`GuestModeToggle`) cho vai trò Quản trị viên Hệ thống (`role: SUPER_ADMIN`).
      - **Triển khai & Giải pháp**:
        1. *Tinh giản Sidebar Tabs*: Gộp tab "Số điện thoại" (`phone`) vào tab "Thông tin cá nhân" (`profile`), giảm sidebar còn đúng 5 tab quản trị (Cài đặt chung, Thông tin cá nhân, Tài khoản & bảo mật, Thông báo, Giao diện).
        2. *Chuẩn hóa Ngữ nghĩa Biểu tượng (Semantic Icons)*: Đổi icon Tab Bảo mật từ chiếc chìa khóa vụn vặt `Key` sang `ShieldCheck` uy nghiêm của an ninh hệ thống.
        3. *Đồng bộ Nhận diện Tím (Purple Theme)*: Khi là Super Admin, active tab, icon spinner và các nút CTA chuyển sang tông Tím chuẩn thương hiệu quản trị, đồng bộ với badge Super Admin tím trong Dropdown menu.
        4. *Cá nhân hóa Nghiệp vụ Tab Cài đặt chung (`general`)*: Hiển thị `Phiên bản Doanh nghiệp (Enterprise Admin v1.0.0)` kèm badge `Ổn định (Stable)`; chuyển đổi switch nhắc nhở chấm công cá nhân thành `Cảnh báo nhân viên quên quét thẻ / đi muộn`.
        5. *Tích hợp Hồ sơ & Số điện thoại Tab Thông tin cá nhân (`profile`)*: Hiển thị phòng ban `Ban Quản trị Hệ thống / HĐQT`, tích hợp trực tiếp cụm form quản lý, xác thực và gỡ số điện thoại bên trong hồ sơ.
        6. *An ninh Cấp cao Tab Tài khoản & bảo mật (`security`)*: Cập nhật lưu ý quên mật khẩu liên hệ `Bộ phận Kỹ thuật hạ tầng (DevOps / IT Support)` thay vì câu liên hệ Admin phi lý; bổ sung 2 badge an ninh 2FA (JWT & Thiết bị tin cậy) và Phiên đăng nhập hoạt động.
        7. *Thông báo Quản trị Tab Thông báo (`notifications`)*: Với Super Admin, ẩn 3 tùy chọn nhân viên và hiển thị 3 switch thông báo cấp cao: (1) Email báo cáo duyệt bảng lương, (2) Cảnh báo kiểm soát rủi ro quỹ tạm ứng EWA >70%, (3) Thẩm định hồ sơ NPT mới.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Bảo toàn 100% Zero `any` policy và quy chuẩn `antigravityrules`.

  - **Phase 224 (2026-11-05) — Chuẩn Hóa Toàn Diện UX/UI & Phân Nhóm Nghiệp Vụ Tab Cài Đặt Chung (Super Admin):**
      - **Yêu cầu & Nghiệp vụ**: Xử lý triệt để 5 điểm bất cập được Kế toán trưởng kiêm Chuyên gia Quản trị Thuế phát hiện từ ảnh giao diện thực tế (lỗi switch đá màu, lỗi so le thụt lề, lỗi nhét sai nhóm nghiệp vụ, lỗi cắt khuất đáy card).
      - **Triển khai & Giải pháp**:
        1. *Đồng bộ 100% Màu Switch Toggle*: Sửa switch "Ghi nhớ tài khoản" sang sắc **Tím (`bg-purple-600`)**, triệt tiêu hoàn toàn sự cọc cạch màu xanh/tím trong cùng một khung thẻ.
        2. *Triệt tiêu So le Thụt lề*: Bỏ icon `CalendarBlank` xám thụt thò ở dòng Định dạng ngày tháng, căn lề trái thẳng hàng 100% (`flush-left`).
        3. *Đồng bộ Màu sắc Icon Tiêu đề Nhóm*: Các icon `Globe`, `DeviceMobile`, `Info` chuyển sang tông Tím quản trị khi `isSuperAdmin`.
        4. *Tách biệt Nghiệp vụ & Di chuyển Cảnh báo*: Chuyển "Cảnh báo nhân viên quên quét thẻ / đi muộn" sang đúng tab **"Thông báo" (`notifications`)** của Super Admin. Nhóm thiết bị bổ sung tùy chọn thực tế: *"Tự động khóa phiên làm việc sau 15 phút không thao tác"* (`autoLockSession`).
        5. *Nâng cấp Khối Dữ liệu & Hệ thống*: Bổ sung trạng thái kết nối `Supabase PostgreSQL Realtime (Độ trễ ~25ms)` kèm chấm xanh nhịp thở (`animate-pulse`) và nút bảo trì nhanh `[ 🔄 Làm mới bộ nhớ đệm ]` (`handleClearCache`).
        6. *Tối ưu Chiều cao Khung hình (Zero Clipping / Zero Scroll)*: Tinh chỉnh spacing (`space-y-4`, `p-3.5`) giúp 100% nội dung tab Cài đặt chung vừa vặn trọn vẹn trong modal 620px, không còn bị cắt ngang đáy thẻ.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Bảo toàn 100% Zero `any` policy và quy chuẩn `antigravityrules`.

  - **Phase 225 (2026-11-05) — Tối Ưu Triệt Để Zero-Scroll & Chuẩn Hóa Biểu Tượng Quản Trị Tab Cài Đặt Chung:**
      - **Yêu cầu & Nghiệp vụ**: Người dùng gửi ảnh minh chứng lỗi thanh cuộn xám thừa thãi 30-40px (ảnh 1 bị chém đáy nút làm mới bộ nhớ đệm, ảnh 2 cuộn xuống 30px thì tiêu đề trên bị trôi tuột). Đồng thời yêu cầu hoàn thiện biểu tượng ngữ cảnh và trải nghiệm người dùng cao cấp.
      - **Triển khai & Giải pháp**:
        1. *Triệt tiêu Hoàn Toàn Lỗi Cuộn 30px (Zero Scrollbar / No Clipping)*: Điều chỉnh padding ngoài cột phải từ `p-5 sm:p-7` thành `p-4 sm:py-3.5 sm:px-6`; giảm vertical spacing từ `space-y-4` xuống `space-y-2.5`; padding thẻ card đổi sang `py-2.5 px-3.5` với `space-y-2.5`. 100% nội dung cả 3 nhóm hiển thị trọn vẹn, thoáng đãng, không hề sinh ra thanh cuộn dọc.
        2. *Chuẩn hóa Biểu tượng Ngữ nghĩa (Semantic Icons)*:
           - Nhóm "Thiết bị & Phiên làm việc": Đổi `DeviceMobile` (điện thoại) thành `Desktop` (máy tính để bàn / trạm làm việc của Admin).
           - Nhóm "Dữ liệu & Hệ thống": Đổi `Info` (chữ i tròn) thành `Database` (cơ sở dữ liệu & hạ tầng lưu trữ).
        3. *Tinh gọn Nút Thao tác*: Rút ngắn nhãn nút từ `[ 🔄 Làm mới bộ nhớ đệm ]` thành `[ 🔄 Làm mới cache ]`, tránh ép tràn dòng mô tả bên trái.
        4. *Cân bằng Thị giác Đáy Sidebar Trái*: Bổ sung chân trang (`mt-auto`) với đèn tín hiệu trạng thái xanh nhịp thở (`bg-emerald-500 animate-pulse`), hiển thị vai trò `Super Admin` và phiên bản `v1.0.0`, lấp đầy khoảng trống thừa ở sidebar.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Tuân thủ nghiêm ngặt `antigravityrules`, Zero `any` policy.

  - **Phase 226 (2026-11-05) — Tái Cấu Trúc Toàn Diện Tab Thông Tin Cá Nhân Chuẩn ERP & Zero-Scroll:**
      - **Yêu cầu & Nghiệp vụ**: Xử lý 4 vấn đề lớn được Kế toán trưởng kiêm Chuyên gia Quản trị Thuế phát hiện từ ảnh màn hình thực tế tab Thông tin cá nhân (lỗi tràn thanh cuộn cắt cụt nút lưu số điện thoại, xung đột 2 nút lưu riêng lẻ, box phòng ban/chức vụ kẹp sai chỗ, chú thích sai ngữ cảnh admin).
      - **Triển khai & Giải pháp**:
        1. *Hợp nhất Thẻ Hồ sơ (Unified Identity Card)*: Tích hợp trực tiếp Phòng ban & Chức vụ (Read-only) vào Thẻ Hồ sơ phía trên cùng Avatar gradient vuông, Tên tài khoản, Role và Badge Mã nhân viên.
        2. *Bố cục 2 Cột Đối xứng (Desktop-Optimized Grid)*: Cột 1 là ô nhập "Họ và tên hiển thị", Cột 2 là ô nhập "Số điện thoại di động" kèm icon `DeviceMobile` và badge trạng thái [Đã xác thực / Chưa liên kết].
        3. *Hợp nhất Một Nút Lưu Duy Nhất (`Cập nhật hồ sơ`)*: Gộp 2 form thành 1 form với hàm `handleSaveProfile` lưu đồng thời cả Họ tên và Số điện thoại trong 1 request PUT `/api/nguoi-dung/ho-so`. Giữ nút phụ `[ 🗑️ Gỡ số điện thoại ]` khi có số.
        4. *Chuẩn hóa Ngữ cảnh Subtitle*: Super Admin hiển thị chú thích dùng cho Audit Logs và cảnh báo khẩn cấp (không nói phiếu công hay bảng lương).
        5. *Triệt tiêu Hoàn toàn Thanh cuộn (Zero-Scroll)*: Chiều cao toàn bộ tab chỉ còn ~280px (khung nhìn 536px), mở ra là thấy trọn vẹn 100%, không bao giờ xuất hiện thanh cuộn hay bị che khuất bất kỳ nút nào.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Bảo toàn 100% Zero `any` policy và quy chuẩn `antigravityrules`.

  - **Phase 227 (2026-11-05) — Bổ Sung Khối Phân Quyền & Nhật Ký Quản Trị Lấp Đầy Không Gian Thẩm Mỹ Tab Thông Tin Cá Nhân:**
      - **Yêu cầu & Nghiệp vụ**: Người dùng phản hồi ảnh thực tế: khắc phục lỗi khoảng trắng thừa 55% ở nửa dưới sau khi rút gọn form, bổ sung Email quản trị, đồng bộ icon 2 cột và làm mềm khối phòng ban/chức vụ.
      - **Triển khai & Giải pháp**:
        1. *Đồng bộ Biểu tượng 2 Cột*: Thêm icon `User` màu tím nhỏ trước nhãn "Họ và tên hiển thị *", tạo sự cân xứng hoàn hảo với icon `DeviceMobile` của cột Số điện thoại.
        2. *Mềm hóa Khối Phòng ban & Chức vụ*: Chuyển đổi định dạng in hoa thô cứng thành 2 dòng metadata gọn gàng, tinh tế: `Phòng ban` và `Chức vụ: Quản trị viên Toàn quyền (Root)`.
        3. *Bổ sung Khối Phân Quyền Hệ Thống & Nhật Ký Quản Trị (Audit Trail)*:
           - Hàng 1: Email nhận báo cáo duyệt bảng lương & cảnh báo khẩn (`user?.email || "admin@viettaxhelper.website"`) kèm badge `Email hệ thống (Mặc định)`.
           - Hàng 2: Phạm vi thẩm quyền quản trị: `Toàn quyền phê duyệt bảng lương, quỹ tạm ứng EWA & quản trị thuế hệ thống` kèm badge `Cấp cao nhất (Root)`.
           - Hàng 3: Nhật ký bảo mật phiên làm việc: `Máy tính tin cậy • Supabase Realtime Active • Xác thực Bearer JWT`.
        4. *Bảo đảm Tuyệt đối Zero-Scroll*: Toàn bộ chiều cao nội dung ~399px (vùng nhìn 536px), lấp đầy không gian thị giác hài hòa, không phát sinh thanh cuộn.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 55/55 (100%).
        - Tuân thủ nghiêm ngặt `antigravityrules`, Zero `any` policy.

  - **Phase 228 (2026-11-05) — Hoàn Thiện Toàn Diện 3 Tab Còn Lại Trung Tâm Cài Đặt (Tài Khoản & Bảo Mật, Thông Báo, Giao Diện):**
      - **Yêu cầu & Nghiệp vụ**: Triển khai giải pháp xử lý toàn bộ các điểm bất cập trên 3 tab còn lại trong `SettingsCenterModal` (`src/components/cai-dat/hop-thoai-trung-tam-cai-dat.tsx`) trên tài khoản Super Admin (và Nhân viên) dựa trên phản biện nghiệp vụ của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế & Rủi ro ERP.
      - **Các giải pháp thực hiện**:
        1. *Tab 3: Tài khoản & bảo mật (`security`) - Triệt tiêu lỗi cuộn 50px & Chuẩn hóa Desktop*:
           - Đổi icon "Phiên đăng nhập" từ `DeviceMobile` sang `Desktop` (máy tính để bàn của Admin).
           - Tinh gọn vertical padding của Card Mật khẩu và Box Lưu ý bảo mật.
           - Tái cấu trúc form đổi mật khẩu: đưa "Mật khẩu mới" và "Xác nhận mật khẩu mới" lên cùng một hàng dạng lưới 2 cột (`grid grid-cols-2 gap-3`), giảm ngay 50px chiều cao.
           - Nút `[ 💾 Đổi mật khẩu ]` nổi lên rõ ràng, ngay ngắn ở đáy màn hình, đạt chuẩn Zero-Scroll 100% (không bao giờ xuất hiện thanh cuộn hay bị che khuất).
        2. *Tab 4: Cài đặt thông báo (`notifications`) - Bổ sung Icon Nghiệp vụ & Kênh Nhận Báo Cáo*:
           - Bổ sung 4 biểu tượng ngữ nghĩa tím cho 4 switch thông báo quản trị: `FileText` (Bảng lương tháng), `Clock` (Chấm công & đi muộn), `TrendUp` (Quỹ tạm ứng EWA), `Users` (Hồ sơ Người phụ thuộc).
           - Bổ sung Khối "Cấu hình Kênh Nhận Tin & Báo Cáo Quản Trị":
             - Kênh Email Quản trị Hệ thống (`admin@viettaxhelper.website`) kèm badge `Mặc định Root` và nút toggle nhận email.
             - Kênh Thông báo Đẩy trình duyệt (Browser Push Notification) & Âm báo khẩn cấp khi quỹ EWA vượt ngưỡng 70%.
           - Lấp đầy 50% khoảng trắng thừa trước đây, tạo trải nghiệm quản trị đa kênh chuyên nghiệp.
        3. *Tab 5: Giao diện (`appearance`) - Nâng cấp 3 Chế Độ Theme & Tùy Chọn Bảng Tính Kế Toán*:
           - Nâng cấp từ 2 chế độ lên 3 chế độ Theme với layout Grid 3 cột: Sáng (`Sun`), Tối (`Moon`), và Tự động theo hệ thống (`Desktop` Auto / System Sync).
           - Bổ sung Khối "Tùy Chọn Bảng Tính & Mật Độ Dữ Liệu Kế Toán (Data Density & Display)":
             - Tùy chọn 1: Chế độ hiển thị cô đọng (Compact Grid Density) giúp tăng 30% lượng dữ liệu quan sát trên 1 màn hình.
             - Tùy chọn 2: Cố định độ rộng chữ số tài chính (Tabular Numbers) bằng font monospace giúp toàn bộ cột tiền lương, thuế và bảo hiểm căn thẳng hàng tăm tắp.
           - Lấp đầy 65% khoảng trống thừa, biến một tab đơn điệu thành trung tâm tinh chỉnh hiển thị chuyên nghiệp cho dân tài chính - kế toán.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 7/7 test files, 55/55 passed (100%).
        - Bảo toàn 100% màu sắc thương hiệu, Zero `any` policy và quy chuẩn `antigravityrules`.

  - **Phase 229 (2026-11-05) — Kích Hoạt Đầy Đủ & Toàn Diện Hệ Thống Chuyển Đổi Giao Diện Sáng / Tối (Dark & Light Mode):**
      - **Yêu cầu & Nghiệp vụ**: Người dùng gửi ảnh màn hình Tab "Giao diện" đang chọn "Tối" nhưng nền toàn trang và modal vẫn trắng sáng; yêu cầu kích hoạt khả năng chuyển đổi giao diện sáng/tối cho toàn bộ dự án.
      - **Phân tích nguyên nhân & Giải pháp thực hiện**:
        1. *Mở khóa Tailwind CSS v4 Dark Variant*:
           - Sửa `src/app/globals.css`: Đổi `@custom-variant dark (&:where(.dark-mode-disabled));` $\rightarrow$ `@custom-variant dark (&:where(.dark, .dark *));`.
           - Tách biệt `:root` (light) và `.dark` (dark theme tokens: `--background: #020617; --foreground: #f8fafc; color-scheme: dark;`).
           - Tinh chỉnh scrollbar cho theme tối (`.dark ::-webkit-scrollbar-thumb`).
        2. *Script Khởi tạo Theme Chống Giật Sáng (Anti-FOUC Theme Initializer)*:
           - Sửa `src/app/layout.tsx`: Thay đoạn script ép xóa theme bằng script nạp nhanh từ `localStorage.getItem('theme')` hoặc `prefers-color-scheme`, gán `classList.add('dark')` và `style.colorScheme` ngay khi HTML tải.
           - Bổ sung `dark:bg-slate-950 dark:text-slate-100` vào thẻ `<body>`.
        3. *Loại bỏ các Tàn dư Cưỡng Chế Xóa Dark Mode*:
           - Dọn sạch `document.documentElement.classList.remove("dark")` và `localStorage.removeItem("theme")` trong `src/components/bo-cuc/dau-trang.tsx` và `src/app/dang-nhap/noi-dung-dang-nhap.tsx`.
        4. *Tối ưu Bộ Điều Khiển Theme 3 Chế Độ*:
           - Cập nhật `src/components/cai-dat/hop-thoai-trung-tam-cai-dat.tsx` tự động khôi phục đúng trạng thái `light` / `dark` / `system`, lắng nghe sự kiện `(prefers-color-scheme: dark)` của hệ điều hành, hỗ trợ đổi theme tức thì và lưu trữ bền vững.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 7/7 test files, 55/55 passed (100%).
        - HTTP Response code: 307 Redirect (200 OK) tại `http://localhost:3000`.

  - **Phase 230 (2026-11-05) — Chuẩn Hóa Nghiệp Vụ Module Cài Đặt Cho Tài Khoản Nhân Viên (Role Employee):**
      - **Yêu cầu & Nghiệp vụ**: Triển khai hoàn thiện module Cài đặt cho tài khoản Nhân viên (`role: EMPLOYEE`) theo góc nhìn của Kế toán trưởng kiêm Chuyên gia tư vấn Quản trị Thuế & Tài chính Doanh nghiệp, bảo vệ doanh nghiệp trước rủi ro thanh tra thuế TNDN và thất thoát tạm ứng lương EWA.
      - **Các giải pháp thực hiện**:
        1. *Khóa cứng Tên Chủ Thẻ Ngân Hàng Chính Chủ (Bảo Vệ Thuế TNDN)*:
           - Tự động điền và khóa cứng (Read-only) ô "Họ tên chủ tài khoản" theo định dạng in hoa không dấu (`toAsciiUpper`) từ hồ sơ nhân viên (`NGUYEN THANH TRUNG`).
           - Gắn badge `Tài khoản chính chủ` (icon `UserCheck`), chặn đứng nguy cơ nhân viên nhập tài khoản người khác khiến cơ quan Thuế bóc tách chi phí lương khi thanh tra thuế TNDN.
           - Thêm ghi chú pháp lý về Ủy nhiệm chi (UNC) và Quyết toán thuế TNCN.
           - Bổ sung khối "Quy chế Chi trả Lương & Tạm ứng EWA Doanh nghiệp" (kỳ chi trả mùng 05, hạn chốt đổi STK ngày 25, tạm ứng EWA 30 giây).
           - Siết chặt pop-up cảnh báo khi nhân viên bấm "Gỡ tài khoản".
        2. *Đồng bộ Nhận diện Màu sắc Switch Tab 1*:
           - Đổi switch "Nhắc nhở chấm công trước ca 10 phút" từ xanh lá `emerald-600` sang xanh dương `blue-600` chuẩn token của Nhân viên.
           - Bổ sung khối "Dữ liệu cá nhân & Ngoại tuyến (Offline PWA)" kèm nút `[ 🔄 Đồng bộ ngay ]` lấp đầy khoảng trắng thẩm mỹ.
        3. *Chuẩn hóa Copywriting & Cảnh báo Tab 2*:
           - Thêm lưu ý: "Lưu ý: Phải trùng khớp 100% CCCD/HĐLĐ để quyết toán thuế TNCN" tại ô Họ tên.
           - Đổi tiêu đề: "Email nhận Phiếu lương điện tử & Thông báo cá nhân" phù hợp vai trò người lao động.
        4. *Khối Thông tin Bảo mật Tab 3*:
           - Mở rộng hiển thị thẻ "Trạng thái bảo mật (Mã hóa mật khẩu 1 chiều & JWT)" và "Phiên làm việc (Máy tính này • Hoạt động)" cho tài khoản Nhân viên.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict `npx tsc --noEmit` exit code 0 (Zero errors).
        - Vitest unit tests `npm test` passed 7/7 test files, 55/55 passed (100%).
        - HTTP Response code: 200 OK tại `http://localhost:3000/dang-nhap`.

  - **Phase 231 (2026-11-06) — Chuẩn Hóa Dữ Liệu Single Source of Truth Liên Module (Nhân Sự - Bảng Lương - Chấm Công - Tạm Ứng EWA):**
      - **Yêu cầu & Nghiệp vụ**: Người dùng phản ánh cơ sở dữ liệu và các module bị rời rạc, không đồng bộ dữ liệu. Ví dụ: khi cập nhật chức vụ/thông tin của nhân sự (lên Trưởng phòng) tại module "Tài khoản & Nhân sự", thông tin này không tự động phản ánh sang các module khác như "Bảng lương", "Chấm công" hay "Tạm ứng lương (EWA)".
      - **Nguyên nhân cốt lõi phát hiện**:
        1. Bảng `cham_cong` trong SQL Server chỉ lưu snapshot tĩnh họ tên và phòng ban lúc quẹt thẻ, không lưu chức vụ `position` hay vai trò `role`. Hàm `getAttendanceRecords()` không JOIN với bảng gốc `nhan_vien`.
        2. Hàm `getSalaryAdvances()` chỉ đồng bộ tài khoản ngân hàng, bỏ quên đồng bộ họ tên, phòng ban, chức vụ, vai trò và hạn mức EWA theo mức lương mới.
        3. Module `api/bang-luong/tao-tu-cham-cong` tính lương qua Rule Engine nhưng khi map trả về danh sách `calculatedList: CalculatedEmployeePayroll[]` lại bỏ sót trường `position` và `role`.
        4. Các API cập nhật người dùng (`/api/quan-tri/nguoi-dung/[id]/vai-tro`, `/api/quan-tri/nguoi-dung/[id]`) chỉ cập nhật một phần mà không cascade sang bảng chấm công, đơn tạm ứng và các module liên quan.
        5. Frontend thiếu cơ chế phát sự kiện Event Bus toàn cục để các màn hình đang mở tự động revalidate khi có thay đổi hồ sơ nhân sự.
      - **Các giải pháp thực hiện**:
        1. *Chuẩn hóa Service Trung tâm (`src/lib/dich-vu/dich-vu-nhan-vien.ts` & `dich-vu-dong-bo-sqlserver.ts`)*:
           - `getAttendanceRecords()`: Truy vấn SQL Server sử dụng `LEFT JOIN nhan_vien e ON (c.employee_id = e.id OR c.employee_code = e.employee_code)` kết hợp `empMap` đa khóa (`id`, `employee_code`, `username`). Luôn lấy `position`, `role`, `department`, `employee_name` mới nhất từ nguồn dữ liệu chuẩn duy nhất (Single Source of Truth).
           - `getSalaryAdvances()`: Tự động đồng bộ `adv.employee_name = emp.full_name`, `adv.department = emp.department`, `adv.position = emp.position`, `adv.role = emp.role`. Tự động tính lại `accrued_salary` và `max_advance_limit` theo `emp.base_salary` mới nhất sử dụng `Decimal` (chuẩn tính lương tài chính).
           - `updateEmployee()`: Tự động cascade cập nhật sang toàn bộ `store.attendance` và `store.advances` trong `company-data.json`.
           - `syncSingleEmployeeToSql()`: Chạy lệnh SQL đồng bộ tức thời: `UPDATE cham_cong SET employee_name = COALESCE(@full_name, employee_name), department = COALESCE(@department, department) WHERE employee_id = @id OR employee_code = @employee_code`.
        2. *Chuẩn hóa Module Bảng Lương (`src/app/api/bang-luong/tao-tu-cham-cong/route.ts` & `src/app/bang-luong-hang-loat/page.tsx`)*:
           - Gắn `position: sourceEmp?.position` và `role: sourceEmp?.role` vào từng item của `calculatedList`. Khi nhân viên thăng chức Trưởng phòng/Quản lý, Rule Engine tự động tính phụ cấp trách nhiệm (`RESPONSIBILITY`) và phụ cấp liên lạc (`PHONE`).
           - Trang `bang-luong-hang-loat/page.tsx`: Lắng nghe sự kiện `"employee_updated"` để tự động re-fetch `fetchCompanyEmployees()` và `fetchPayrollFromERP(true)`.
        3. *Chuẩn hóa Module Tạm Ứng EWA & Chấm Công (`src/app/tam-ung-luong/page.tsx`, `src/app/cham-cong/page.tsx`)*:
           - Gắn listener `"employee_updated"` để tự động gọi `fetchAdvancesAndData()` và `loadData()` ngay khi nhân sự được cập nhật từ bất kỳ module nào.
        4. *Chuẩn hóa API Quản Trị (`/api/quan-tri/nguoi-dung/...`)*:
           - Tự động cascade sang `updateEmployee()` khi admin thay đổi vai trò hoặc thông tin người dùng. Khi thăng cấp lên `DEPARTMENT_HEAD`, tự động chuẩn hóa `position` thành "Trưởng phòng".
           - Bắn sự kiện `window.dispatchEvent(new CustomEvent("employee_updated", { detail: ... }))` trên các màn hình quản lý.
      - **Kiểm thử & Nghiệm thu Thực Tế**:
        - TypeScript strict: `npx tsc --noEmit` exit code 0 (Zero errors, Zero any).
        - Vitest unit tests: `npm test` passed 7/7 test files, 55/55 passed (100%).
        - Kiểm thử cascade thực tế: Cập nhật NV005 (Trần Trọng Quyết) lên "Phó Trưởng Phòng Kỹ Thuật" qua `PUT /api/nhan-vien`, xác nhận phản ánh tức thời:
          + Chấm công (`/api/cham-cong`): `position: "Phó Trưởng Phòng Kỹ Thuật"`.
          + Tạm ứng EWA (`/api/tam-ung`): `position: "Phó Trưởng Phòng Kỹ Thuật"`.
          + Bảng lương (`/api/bang-luong/tao-tu-cham-cong`): `position: "Phó Trưởng Phòng Kỹ Thuật"`, tự động áp dụng gói phụ cấp quản lý `MEAL`, `RESPONSIBILITY`, `PHONE`.

    - **Phiên 232: Tối ưu hóa Giao diện Di động & Tablet (2.8" đến 10.2") dành riêng cho Tài khoản Nhân viên**:
      - **Yêu cầu & Phạm vi**:
        - Đảm bảo hiển thị hoàn hảo trên mọi kích thước thiết bị di động và máy tính bảng từ 2.8 inch (viewport 240px) đến 10.2 inch (viewport 810px).
        - CHỈ ÁP DỤNG VỚI TÀI KHOẢN NHÂN VIÊN (`role: EMPLOYEE`). Giữ nguyên 100% giao diện PC/Desktop của Quản trị viên (`ADMIN / SUPER_ADMIN / ACCOUNTANT`).
        - Giữ nguyên 100% hệ thống màu sắc nhận diện (`Emerald/Teal`, `Blue`, `Amber`, `Purple`, `Red`), typography và zero `any` TypeScript.
      - **Các giải pháp kỹ thuật đã triển khai**:
        1. *Thanh điều hướng đáy (`src/components/di-dong/thanh-dieu-huong-duoi.tsx`)*:
           - Chuyển breakpoint từ `md:hidden` sang `${isAccountBelowAdmin ? "lg:hidden" : "md:hidden"}`. Giúp máy tính bảng cảm ứng (iPad 10.2" 810px, iPad mini 744px) luôn có Bottom Navigation Bar trực quan.
           - Căn giữa `max-w-md sm:max-w-lg lg:max-w-xl mx-auto` chống dãn bè trên tablet.
           - Màn hình siêu nhỏ 2.8" (240px): `px-1 min-[360px]:px-2`, text `text-[9px] min-[360px]:text-[10px]` tracking-tight truncate, touch target đạt chuẩn WCAG 44x44px.
        2. *Khung chứa chính (`src/components/bo-cuc/khung-chua-chinh.tsx`)*:
           - Đặt padding đáy `${isAccountBelowAdmin ? "pb-24 lg:pb-6" : "pb-20 md:pb-4"}` để thanh điều hướng đáy không bao giờ che khuất nội dung hoặc nút bấm cuối trang trên bất kỳ thiết bị nào từ 2.8" đến 10.2".
           - Padding container `px-2 min-[360px]:px-2.5 sm:px-4` chống tràn viền trên màn hình 240px.
        3. *Đầu trang (`src/components/bo-cuc/dau-trang.tsx`)*:
           - Logo co giãn linh hoạt (`w-8 h-8 min-[360px]:w-10 min-[360px]:h-10`, chữ `text-sm min-[360px]:text-lg`).
           - Nút Quét mã QR trên mobile header thu gọn icon 44x44px khi `< 340px` để không tràn viền ngang.
        4. *Hộp thoại Cài đặt (`src/components/cai-dat/hop-thoai-trung-tam-cai-dat.tsx`)*:
           - Chuyển đổi linh hoạt: Trên mobile `< sm` (< 640px), danh sách tabs chuyển thành thanh trượt ngang ở đỉnh (`overflow-x-auto border-b`), phần nội dung chi tiết chiếm 100% độ rộng phía dưới. Trên tablet và desktop (`>= sm`), giữ nguyên 100% bố cục 2 cột Zalo master-detail.
           - Bổ sung hiển thị thông tin Phòng ban & Chức vụ cho Nhân viên ngay trong Identity Card trên điện thoại.
        5. *Các phân hệ Nhân viên (Chấm công, Tạm ứng EWA, Phiếu lương)*:
           - Chuyển các lưới thẻ KPI sang `grid-cols-1 min-[380px]:grid-cols-2` trên mobile nhỏ, tự động co giãn 4 cột trên tablet/desktop.
           - Bọc bộ lọc ngày công và các cụm nút với `flex-wrap` chống tràn màn hình.
      - **Nghiệm thu Kỹ thuật**:
        - TypeScript: `npx tsc --noEmit` exit code 0.
        - Vitest: `npm test` passed 7/7 test files, 55/55 passed (100%).
        - Server HTTP 200: `/cham-cong`, `/tam-ung-luong`, `/bang-luong-hang-loat` hoạt động ổn định.

    - **Phiên 233: Nâng cấp Toàn diện UX/UI Module Chấm Công Mobile cho Nhân Viên**:
      - **Các lỗi đã xử lý dứt điểm**:
        1. *Loại bỏ vòng tròn đen `N` đè lên Bottom Nav*: Thêm `devIndicators: false` vào `next.config.ts`.
        2. *Dẹp bỏ trùng lặp nút Quét QR*: Ẩn nút Quét QR nhỏ trên Header khi đang ở trang `/cham-cong` (`pathname !== "/cham-cong"`), chỉ giữ lại nút Quét QR to bản chính giữa màn hình. Đổi icon từ Camera sang `QrCode`.
        3. *Chuẩn hóa Icon theo nghiệp vụ Kế toán*: Đổi tab Chấm công từ `Fingerprint` sang `CalendarCheck`; đổi biểu tượng Nghỉ tuần từ tách cà phê `Coffee` sang ngôi nhà `House` (theo Điều 111 BLLĐ).
        4. *Bổ sung Chức vụ*: Thêm badge chức vụ (`position`) vào thẻ hồ sơ nhân viên `rawLogSelectedEmp`.
        5. *Ẩn nút Xuất Excel*: Ẩn trên mobile cho nhân viên (`hidden sm:inline-flex`), bảo toàn trên PC cho Admin/Kế toán.
        6. *Chuyển đổi Bảng Chấm công sang Mobile Card Feed (`md:hidden`)*: Hiển thị trọn vẹn Ngày, Ca, Giờ Vào ➔ Giờ Ra, Giờ công, OT, Trạng thái và nút Xem chi tiết mà không cần cuộn ngang màn hình.
        7. *Tinh chỉnh vị trí nút nổi Trợ lý AI*: Đặt `bottom-20 md:bottom-4` trong `src/components/dung-chung/hop-chat-ai.tsx`.
      - **Nghiệm thu**: `npx tsc --noEmit` exit 0, `npm test` 55/55 passed (100%), route `/cham-cong` HTTP 200 OK.


    - **Phiên 275: Điều Chỉnh Luồng Quét QR Di Động (Auto Quét Không Nút Đáy & Chuyển Trang Chờ Kèm Nút Quét Lại Màu Xanh)**:
      - **Yêu cầu của người dùng**: "sủa lại giúp tôi 1 xíu nhé, nhấn vào icon quét mã này thì chuyển đến page quét mã trên điện thoại, lúc này sẽ là auto quét (không có nút quét mã ở dưới ) , khi quét xong hoặc khi quét thất bại sẽ chuyển sang page chờ , khoogn hiển thị camera (có nút quét mã màu xanh ở dưới, bắt buộc phải nhấn vào thì mới dc quét lại )".
      - **Giải pháp & Kỹ thuật triển khai**:
        1. *Chế độ Auto Quét hoàn toàn (Không có nút bấm ở đáy)*:
           - Khi bấm icon quét mã QR trên cổng nhân viên di động, hệ thống mở giao diện quét toàn màn hình.
           - Bỏ hoàn toàn nút bấm thủ công "Quét mã QR" ở dưới đáy màn hình quét camera.
           - Hệ thống tự động kích hoạt bộ giải mã 3 tầng (GPU BarcodeDetector + CPU jsQR + ZXing HybridBinarizer) tự động nhận diện thời gian thực liên tục ngay khi mã QR vào khung ngắm.
        2. *Tắt camera và chuyển ngay sang Page Chờ khi quét xong hoặc quét thất bại*:
           - Khi quét xong (thành công) hoặc quét thất bại (mã QR không hợp lệ, hết hạn, ngoài bán kính GPS, lỗi mạng): Ngay lập tức gọi `stopCamera()` để giải phóng camera phần cứng và tắt toàn bộ hiển thị video camera.
           - Chuyển trạng thái sang `FACE_RESULT` (Page Chờ / Kết quả).
           - Loại bỏ cơ chế tự động đếm ngược 2.5s thử lại để tránh việc camera tự động mở quét lại ngoài ý muốn.
        3. *Nút Quét mã màu xanh lá ở đáy (Bắt buộc nhấn vào mới được quét lại)*:
           - Tại Page Chờ (cả khi Thành công lẫn Thất bại), bố trí nút bấm màu xanh lá nhận diện thương hiệu (`bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-600/25 min-h-[44px]`): **"Quét lại"** / **"Quét tiếp"**.
           - Người dùng bắt buộc phải chủ động nhấn vào nút này thì hệ thống mới kích hoạt lại camera (`startCamera("environment")`) và chuyển về màn hình auto quét.
      - **Nghiệm thu Kỹ thuật (Verification Before Completion)**:
        - `npx tsc --noEmit`: Exit code 0 (Zero errors, Zero `any`).
        - `vitest run`: 13 test files passed 100% (120/120 unit tests).

    - **Phiên 276: Sửa Lỗi Ghi Nhận Ca Đêm (`22:00 → 06:00`), Điều Chỉnh Giờ Ra & Tăng Ca Đêm**:
      - **Nguyên nhân gốc rễ**:
        1. `pairPunchesForDay` trong `src/lib/cham-cong/quy-tac-tinh-cong.ts` chỉ cộng `+86400s` (qua ngày) khi `out.date !== in.date`. Khi Admin điều chỉnh ca đêm (`adjustDayPunches` lưu cả `22:00 Vào` và `06:00/08:00 Ra` cùng một ngày), `adjOut - sIn < 900` làm mất giờ ra (`Quên quẹt ra`, `4h00`).
        2. Chế độ `Theo từng cặp vào ra` chưa xoay lượt `Ra` sáng cùng ngày xuống sau lượt `Vào` tối, và nhánh `singlePunchIsDayCheckout` từng nhầm `22:00 Vào` trên lịch tự động `LT1` là `Ra` thay vì mượn `Ra` sáng `D+1`.
        3. Tính tăng ca đêm `hasMultiPairs` trừ nhầm `pOut - otStartMins` khi nghỉ giữa giờ trước tăng ca đêm (`17:00-22:00`, làm `22:00-02:00`); `detectShiftMismatch` (`src/lib/dich-vu/dich-vu-phan-ca-lam-viec.ts`) và `calculateAdjustDuration` (`src/components/cham-cong/giao-dien-cham-cong-erp.tsx`) chưa chuẩn hóa đầy đủ giờ qua nửa đêm.
      - **Các tệp đã cập nhật**:
        - `src/lib/cham-cong/quy-tac-tinh-cong.ts`
        - `src/lib/dich-vu/dich-vu-phan-ca-lam-viec.ts`
        - `src/app/api/cham-cong/nhat-ky-cham-cong/route.ts`
        - `src/components/cham-cong/giao-dien-cham-cong-erp.tsx`
        - `src/lib/cham-cong/__tests__/quy-tac-tinh-cong-edge-cases.test.ts`
      - **Nghiệm thu**: `npx tsc --noEmit` (exit 0), `eslint` (0 lỗi), `vitest run` (14/14 files, 143/143 tests passed), kiểm thử API & trình duyệt thực tế cho `NV010 - Ngô Quang Huy` ngày `01/12/2026` (`22:00:00 → 06:00:00`: `8h00`, `1.0 công`; thử điều chỉnh `08:00:00`: `8h00` + `+2h 00m OT Đêm`).

    - **Phiên 277: Báo cáo Tổng hợp Toàn công ty / Phòng ban / Cá nhân & Chốt Khóa Công Theo Tháng hoặc Theo Ngày**:
      - **Báo cáo Tổng hợp (`src/components/cham-cong/giao-dien-cham-cong-erp.tsx`)**:
        * Khi chọn **Toàn bộ nhân sự** hoặc một **Phòng ban** trên cây nhân sự (hoặc bấm `Xem tất cả nhân sự ✕`), Tab Tổng hợp Báo cáo giữ nguyên phạm vi toàn công ty / phòng ban ở chế độ `BC Tổng hợp` với banner tóm tắt, nhóm theo bộ phận (nếu bật), dòng `Tổng cộng` (`Decimal.js`) và xuất Excel theo chế độ tổng hợp.
        * Khi **nhấn vào từng nhân viên** (trên cây nhân sự hoặc nhấn trực tiếp vào dòng nhân viên trong bảng), chuyển sang `BC Chi tiết` của nhân viên đó.
      - **Chốt & Khóa công theo Tháng hoặc theo Ngày**:
        * SQL Server (`src/lib/dich-vu/dich-vu-dong-bo-sqlserver.ts` & `/api/cham-cong/khoa-ky`): hỗ trợ lưu và kiểm tra cả `YYYY-MM` (theo tháng) lẫn `YYYY-MM-DD` (theo ngày cụ thể / khoảng ngày), kèm Audit Trail (`LOCK_PERIOD`, `UNLOCK_PERIOD`, `LOCK_DAY`, `UNLOCK_DAY`) và ép kiểm tra khóa theo ngày trên các API chấm công/nghỉ phép/điều chỉnh; đồng thời bổ sung `runWithAttendanceSqlLock` (`dich-vu-dong-bo-sqlserver.ts` & `dich-vu-dong-bo-cham-cong.ts`) tuần tự hóa ghi `cham_cong` để triệt tiêu lỗi `ETIMEOUT` 15s khi gọi đồng thời `/api/cham-cong/tinh-toan` và `dong-bo-sqlserver?action=pull`.
        * UI (`giao-dien-cham-cong-erp.tsx`): nâng cấp Modal Chốt & Khóa (chọn **Chốt theo tháng** hoặc **Chốt theo ngày** 1 ngày / khoảng ngày), Modal Mở khóa (theo tháng hoặc theo ngày), badge `Đã chốt X ngày` trên header và khóa chỉnh sửa theo ngày ở Modal Sửa giờ.

    - **Phiên 278: Trừ Tiền Chuyên Cần Khi Chấm Công Muộn Hoặc Nghỉ Không Phép Tính Lương**:
      - **Quy tắc nghiệp vụ (`Decimal.js` 100%)**:
        * Áp dụng hàm `calculateAttendanceAllowanceAfterDeduction` trong `src/lib/tinh-thue/tinh-phu-cap.ts`: trừ cố định `50.000 đ / lần chấm công muộn` (`ATTENDANCE_LATE_PENALTY_PER_TIME`) và `100.000 đ / ngày nghỉ không phép` (`ATTENDANCE_UNEXCUSED_ABSENCE_PENALTY`), tối đa bằng mức phụ cấp chuyên cần (không âm dưới `0 đ`).
        * Bỏ ngưỡng cứng `công thực tế >= 20 ngày` cũ tại cả API `/api/bang-luong/tao-tu-cham-cong` lẫn `applyAllowancesToEmployees` trong `src/app/bang-luong-hang-loat/page.tsx`.
      - **Các tệp đã cập nhật**: `src/types/bang-luong-hang-loat.ts`, `src/lib/tinh-thue/tinh-phu-cap.ts`, `src/lib/tinh-thue/dong-co-quy-tac-thue.ts`, `src/lib/tinh-thue/dong-co-bang-luong-hang-loat.ts`, `src/app/api/bang-luong/tao-tu-cham-cong/route.ts`, `src/app/bang-luong-hang-loat/page.tsx`, `src/components/bang-luong/modal-phieu-luong.tsx`, `src/lib/tinh-thue/__tests__/tinh-phu-cap.test.ts`.

    - **Phiên 279: Tính Năng "Ca Bổ Sung" Điều Phối Ngoài Ca Đăng Ký**:
      - **Lưu trữ & API**: Thêm `SupplementalShiftOverride` (`src/types/cham-cong.ts`), bảng `dbo.ca_bo_sung_nhan_vien` (`src/lib/dich-vu/dich-vu-dong-bo-sqlserver.ts`), hàm `getSupplementalShifts` / `upsertSupplementalShift` / `deleteSupplementalShift` (`src/lib/dich-vu/dich-vu-nhan-vien.ts`), API `/api/cham-cong/ca-bo-sung` (`GET/POST/DELETE` kèm RBAC, Zod, kiểm tra khóa ngày và Audit Log) và đồng bộ qua `/api/cham-cong/ca-lam-viec`.
      - **Động cơ Ca & QR**: Cập nhật `resolveEmployeeShift` + `detectShiftMismatch` (`src/lib/dich-vu/dich-vu-phan-ca-lam-viec.ts`), `calculateMonthlyAttendance` (`src/lib/dich-vu/dich-vu-dong-bo-cham-cong.ts`), và `processQrAttendanceScan` (`src/lib/dich-vu/dich-vu-cham-cong-qr.ts`) để khi nhân viên chấm công trong khung giờ `Ca bổ sung [CBS]` đã tùy chỉnh trước thì báo **Hợp lệ** (`on_time`), không báo lệch ca hay chấm công ngày nghỉ.
      - **Giao diện Modal & Bảng công (`src/components/cham-cong/giao-dien-cham-cong-erp.tsx`)**: Thêm checkbox **`Ca bổ sung`** kèm 2 ô chỉnh `Giờ bắt đầu ca` / `Giờ kết thúc ca` trong Modal `Điều chỉnh giờ chấm công Vào / Ra`, hỗ trợ lưu trước khi nhân viên quét chấm công và ghi nhận `Hợp lệ • Ca bổ sung` khi chấm công trong khung giờ tùy chỉnh.

    - **Phiên 280: Sửa Lỗi Tính Tăng Ca Trước Ca (`minOtBeforeShift`) cho Ca Đêm `CD` & Mọi Ca Làm Việc**:
      - **Nguyên nhân gốc rễ**:
        1. `ShiftRuleConfig` (`src/lib/cham-cong/quy-tac-tinh-cong.ts`), `ShiftInfo` (`src/lib/dich-vu/dich-vu-phan-ca-lam-viec.ts`), `buildShiftRuleConfig` / `ruleShift` (`src/components/cham-cong/giao-dien-cham-cong-erp.tsx`) chưa truyền `minOtBeforeShift` (mặc định `60` phút), còn `dich-vu-nhan-vien.ts` fallback về `0`.
        2. `calculateUnifiedDayAttendance` chỉ kiểm tra OT sau ca (`otStartMins + minOtAfterShift`), nên trường hợp đi sớm trước ca 1h và về muộn sau ca 1h (ví dụ `Ca CD [22:00 - 06:00]`: vào `21:00:00`, ra `07:00:00 +1 ngày`) bị cộng dồn 1h trước ca vào giờ chuẩn (`9h00` + `+1h 00m OT Đêm`) thay vì `8h00` chuẩn + `+2h 00m OT Đêm`.
      - **Cách khắc phục**: Bổ sung `minOtBeforeShift?: number` vào `ShiftRuleConfig` và `ShiftInfo`; trích xuất `computeSegmentMinutes` trong `calculateUnifiedDayAttendance` để tính cả `rawBeforeOt` (trước `shiftStartMins`, đạt ngưỡng `>= minOtBeforeShift`) và `rawAfterOt` (sau `otStartMins`, đạt ngưỡng `>= minOtAfterShift`) ở cả nhánh đơn cặp và đa cặp; cập nhật các vị trí truyền cấu hình ca và test hồi quy tại `quy-tac-tinh-cong-edge-cases.test.ts`.
      - **Nghiệm thu**: `npx tsc --noEmit` exit `0`, `npx vitest run` (`14/14` file, `151/151` tests passed), và xác minh trực tiếp trên giao diện `/cham-cong` (`NV010 - Ngô Quang Huy` ngày `10/12/2026` hiển thị `8h00` + `+2h 00m OT Đêm`).
      - **Bổ sung cấu hình đồng bộ cho tất cả các ca**: Thêm trường `otStartTimeBeforeShift` (`TG tính OT trước ca :`) đối xứng với `otStartTimeAfterShift` (`TG tính OT sau ca :`) trên SQL Server (`dbo.ca_lam_viec.ot_start_time_before_shift`), API/dịch vụ (`dich-vu-nhan-vien.ts`, `dich-vu-phan-ca-lam-viec.ts`), động cơ `calculateUnifiedDayAttendance`, toàn bộ 5 ca mặc định (`C1`, `C2`, `HC`, `C3`, `CD`), `Ca bổ sung`, và thẻ `3.1 Thời gian nửa ca đầu & OT` tại trang `/he-thong`; xác minh trực tiếp tất cả 5 ca trên `/he-thong` và `vitest`/`tsc`/`eslint` đạt `0` lỗi.
      - **Chuẩn hóa định dạng 24h & Quy tắc Đi muộn/Về sớm Ca bổ sung (`CBS`)**: Chuyển 2 ô `Giờ bắt đầu ca` / `Giờ kết thúc ca` trong Modal sang định dạng text `24h` `HH:mm:ss` (badge `24h`, `Timer`, `formatTime24hInput`, `sanitizeTime24hOnBlur`); thống nhất dung sai `allowLateMinutes: 5`, `allowEarlyMinutes: 5` trong `buildSupplementalShiftInfo`, bỏ ngoại lệ bỏ qua lỗi đi muộn/về sớm ở `detectShiftMismatch`, `calculateMonthlyAttendance`, `processQrAttendanceScan` và `giao-dien-cham-cong-erp.tsx` để `CBS` áp dụng đi muộn / về sớm / tăng ca và trừ chuyên cần giống mọi ca chuẩn khác.
      - **Tự động nhận diện ca đối chiếu với đơn vắng nửa buổi & lưu trống bảng công**:
        * Trong `detectBestShift`, `detectShiftMismatch` và `resolveEmployeeShift` (`src/lib/dich-vu/dich-vu-phan-ca-lam-viec.ts`), bổ sung đối chiếu `approvedLeave` (`Buổi sáng` / `Buổi chiều`) qua `getEffectiveShiftWindowForLeave`, giúp chế độ tự động nhận diện ca (`LT1`) khớp đúng nửa ca còn lại của các ca chuẩn (`HC [07:30-17:00]`, `C2 [14:00-22:00]`, `C3 [18:00-02:30]`, `CD [22:00-06:00]`) và chặn mốc giữa ca `00:00:00` lỗi gây báo `Muộn 780p` (`quy-tac-tinh-cong.ts`).
        * Đồng bộ truyền `approvedLeave` tại `dich-vu-dong-bo-cham-cong.ts`, `dich-vu-cham-cong-qr.ts`, và `giao-dien-cham-cong-erp.tsx`; cho phép để trống cả 2 ô Giờ Vào / Giờ Ra khi điều chỉnh để xóa sạch giờ công ngày và thêm cặp Lượt 2 mặc định trống.

    - **Phiên 281: Xử Lý Quẹt 1 Lần Ca Tách Buổi (`13:00` Vào Lượt 2 / `11:30` Ra Sáng) Khi Không Có Phép**:
      - **Nguyên nhân gốc rễ**:
        1. `inferSinglePunchRoleByShift` trong `src/lib/cham-cong/quy-tac-tinh-cong.ts` trước đây dùng điểm giữa nghỉ trưa `lunchMid` (`12:15` với `Ca HC [07:30-11:30 | 13:00-17:00]`) làm ngưỡng `>= lunchMid -> "Ra"`, khiến quét 1 lần lúc `13:00:00` bị gắn vào `Giờ Ra` và báo `Sớm 240p` (`17:00 - 13:00`). Ngoài ra bản ghi QR cũ ở khung `13:00` đã lưu `machine_status: "Ra"` trong SQL.
        2. `calculateUnifiedDayAttendance` khi chấm 1 lần `11:30:00` (tan nửa sáng, chiều không có đơn nghỉ được duyệt) hoặc `13:00:00` (vào lượt 2, sáng không có đơn nghỉ được duyệt) trước đây so với đầu/cuối cả ngày (`07:30`/`17:00`), gây báo lỗi `Sớm 330p` / `Sớm 240p`.
      - **Giải pháp kỹ thuật**:
        * Cập nhật `inferSinglePunchRoleByShift` chia 4 vùng trên ca tách 2 nửa: `< firstHalfMid` -> `Vào`, `[firstHalfMid .. lunchMid)` -> `Ra`, `[lunchMid .. secondHalfMid)` (`12:15..14:59`, gồm `13:00`) -> `Vào` (Vào lượt 2), `>= secondHalfMid` -> `Ra`; cập nhật `pairPunchesForDay` (và thêm `source?: string | null` vào `UnifiedPunchRecord`) tự hiệu chỉnh bản ghi QR cũ (`source !== "manual"`) ở vùng `[lunchMid .. secondHalfMid)`.
        * Thêm helper dùng chung `classifySinglePunchHalfOnSplitShift` (`afternoon_in` | `morning_out`) và áp dụng trong `calculateUnifiedDayAttendance` để tính đúng công nửa buổi (`13:00..17:00` hoặc `07:30..11:30` = `4h00` / `0.5 công`, `lateMinutes = 0` tại `13:00`, `earlyMinutes = 0` tại `11:30`), đồng thời cập nhật thông điệp trạng thái ở `dich-vu-dong-bo-cham-cong.ts`, `dich-vu-cham-cong-qr.ts`, và `giao-dien-cham-cong-erp.tsx`.
      - **Nghiệm thu**: `npx vitest run` (`14/14` file, `153/153` test pass), `npx tsc --noEmit` (exit 0), `npx eslint` (0 lỗi), và xác minh trực tiếp trên `/cham-cong` (`NV004 - Nguyễn Thành Trung` ngày `02/12/2026` `11:30:00` -> `0p` sớm, `4h00`, `0.5 công`; test `11/12/2026` `13:00:00` -> `Giờ Vào`, `0p` sớm/muộn, `4h00`, `0.5 công`, rồi xóa dữ liệu test về sạch).

    - **Phiên 282: Khắc Phục Lỗi `Muộn 780p` Từ Mốc `00:00:00`, Tự Nhận Diện Đúng `Ca HC` Khi Quên Vào Sáng (`07:30`), & Chỉnh Thành `0.5 Công`**:
      - **Nguyên nhân gốc rễ**:
        1. `dbo.ca_lam_viec` lưu `Ca C2` với `first_half_end = 00:00:00`, `second_half_start = 00:00:00`. Nhánh `missedMorningOutTime` trước đây dùng `parseTimeStrToMinutes("00:00:00") = 0` nên tính `13:00 (780p) - 00:00 (0p) = Muộn 780p`.
        2. Khi `KT001 - Kế Toán 1` ngày `02/12/2026` (lịch tự động `LT1`) có 3 lượt `11:30`, `13:00`, `17:00`, hàm `getEmployeeShiftForDate` và `resolveEmployeeShift` chỉ truyền `inTime = 13:00` và `outTime = 17:00` mà không truyền `missedMorningOutTime = 11:30`, dẫn đến nhận diện nhầm `Ca C2 [13:00 - 17:00]` thay vì `Ca HC [07:30 - 17:00]`.
        3. Nhánh `missedMorningOutTime` trước đây cộng thêm `0.5 công` sáng từ `singlePunchCounted` thành `8h00` (`1.0 công`) dù nhân viên quên quẹt vào lúc `07:30`.
      - **Giải pháp kỹ thuật**:
        * `src/lib/cham-cong/quy-tac-tinh-cong.ts`: thêm `resolveValidHalfBoundary` (chặn mốc `"00:00:00"` giả trên ca ban ngày rơi về `effectiveShiftStartMins`) và chỉnh nhánh `missedMorningOutTime` chỉ tính `0.5 công` (`4h00`) cho phần buổi chiều đủ cặp (trừ khi có đơn nghỉ phép có lương buổi sáng đã duyệt).
        * `src/lib/dich-vu/dich-vu-phan-ca-lam-viec.ts`: truyền `missedMorningOutTime` vào `detectBestShift`, `detectShiftMismatch`, `resolveEmployeeShift` để ưu tiên ca 2 nửa hợp lệ (`Ca HC [07:30 - 17:00]`).
        * `src/lib/dich-vu/dich-vu-dong-bo-cham-cong.ts`, `src/lib/dich-vu/dich-vu-cham-cong-qr.ts`, `src/components/cham-cong/giao-dien-cham-cong-erp.tsx`: truyền `missedMorningOutTime` và hiển thị rõ **`Quên vào lúc 07:30`** + **`0.5 công`** (`4h00`) trên `Dữ liệu vào/ra` và `BC Chi tiết`.
      - **Nghiệm thu**: `npx vitest run` (`14/14` tệp, `153/153` test pass), `npx tsc --noEmit` (exit `0`), `npx eslint` (`0` lỗi), và xác minh trực tiếp `KT001 - Kế Toán 1` ngày `02/12/2026` trên `/cham-cong`.
      - **Chuẩn hóa hiển thị bảng & toàn bộ trạng thái quên quẹt theo mốc giờ (`Quên vào lúc HH:mm` / `Quên ra lúc HH:mm`)**: Gỡ pill phụ trong cột Thời Gian Vào và dòng `0.5 công` dưới `4h00` để bảng gọn đúng chuẩn; đồng bộ toàn bộ 7 nhánh quên chấm công tại `giao-dien-cham-cong-erp.tsx`, `dich-vu-dong-bo-cham-cong.ts` và `dich-vu-cham-cong-qr.ts` theo định dạng `Quên vào lúc HH:mm` / `Quên ra lúc HH:mm` (không còn nhãn chung chung `Quên quẹt ra` / `Quên quẹt vào` / `Quên quẹt vào chiều`). Xác minh lại bằng `vitest` (`153/153`), `tsc --noEmit` (exit `0`), `eslint` (`0` lỗi) và kiểm tra trực tiếp trên `KT001`, `NV006`, `NV004`, `NV010`.

    - **Phiên 283: Chuẩn Hóa Pill `Đúng ca` / `Đúng ca + Phép` / `Sai ca` Ở Cột `Tình trạng`, Hiển Thị Lỗi Chi Tiết Ở Cột `Báo lỗi Giờ ca & Xử lý`, & Sửa Lỗi Nhầm `Về quá sớm` Khi Tăng Ca Ngày Trên Ca Đêm**:
      - **Nguyên nhân gốc rễ**:
        1. `renderAttendanceNoteBadge` (`giao-dien-cham-cong-erp.tsx`) chỉ khớp cứng `trimmed === "Đúng giờ"`, nên chuỗi `"Đúng giờ + Phép (...)"` rơi về chữ thường không pill; đồng thời nhánh regex `Quên (vào|ra) lúc` đứng trước nhánh `Đúng ca` làm `Tình trạng` lặp lại nhãn quên quẹt.
        2. `detectShiftMismatch` (`src/lib/dich-vu/dich-vu-phan-ca-lam-viec.ts`) khi gặp trường hợp `isDaytimeOnNightShift` (quẹt ban ngày `07:00 → 17:30` hoặc `13:00 → 17:00` trên lịch ca đêm `CD [22:00 - 06:00]`) không rẽ sang nhánh `wrong_shift` mà rơi xuống bước 5 `outM < sEndM` đối chiếu với `06:00 + 24h` thành cảnh báo đỏ **`Về quá sớm`** (`750p`/`780p`), trong khi tính công lại tính là tăng ca ban ngày.
      - **Giải pháp kỹ thuật**:
        * Thêm nhánh `2b` trong `detectShiftMismatch` trả về `{ type: "wrong_shift", severity: "warning", title: "Ngoài giờ ca" }` cho ca làm việc hoàn toàn ngoài khung giờ ca (gồm `isDaytimeOnNightShift`).
        * Chuẩn hóa cột **`Tình trạng`** trong `BC Chi tiết` + `renderAttendanceNoteBadge` (ưu tiên `Sai ca` / `Đúng ca` trước nhánh `Quên vào/ra lúc`) để chỉ hiển thị thống nhất các pill **`Đúng ca`**, **`Đúng ca + Phép [CODE]`**, **`Sai ca`**, **`Sai ca + Phép [CODE]`**.
        * Nới rộng pill & cập nhật cột **`Báo lỗi Giờ ca & Xử lý`** hiển thị lỗi chi tiết (`Quên vào lúc 07:30`, `Quên ra lúc 11:30`, `Quên vào lúc 13:00`, `Quên ra lúc 06:00`, `Chưa ra lúc 06:00`, `Quên vào lúc 22:00, Sớm 765p`, `Muộn 30p, Sớm 60p`, `Ngoài giờ ca [CD]`).
      - **Nghiệm thu**: `npx vitest run` (`14/14` tệp, `153/153` test pass, gồm test mới cho `detectShiftMismatch` ban ngày trên `CD`), `npx tsc --noEmit` (exit `0`), `npx eslint` (`0` lỗi), và xác minh trực tiếp trên `NV010 - Ngô Quang Huy` & `KT001 - Kế Toán 1` tại `/cham-cong` (`BC Chi tiết`).

    - **Phiên 284: Chuẩn Hóa Nhãn Buổi Nghỉ "Chấm Công Vắng" Theo Nửa Ca Đêm (`Nửa ca đầu` / `Nửa ca sau` / `Cả ca đêm`)**:
      - **Bối cảnh & Thiết kế**: Giữ nguyên 100% giá trị lưu CSDL/Zod (`"Cả ngày" | "Buổi sáng" | "Buổi chiều"`) để tương thích ngược tuyệt đối với engine chấm công và dữ liệu SQL Server; chỉ chuẩn hóa tầng hiển thị & ghi chú theo ca của nhân viên.
      - **Giải pháp kỹ thuật**:
        * `src/lib/dich-vu/dich-vu-phan-ca-lam-viec.ts`: thêm `isOvernightSplitShift` và `formatLeaveSessionForShift` (tự nhận diện ca qua đêm như `CD [22:00 - 06:00]`, `C3 [18:00 - 02:30]` để chuyển nhãn hiển thị thành `Nửa ca đầu (22:00 - 02:00)`, `Nửa ca sau (02:00 - 06:00)`, `Cả ca đêm (22:00 - 06:00)` kèm gợi ý nửa ca còn lại; giữ nguyên `Buổi sáng` / `Buổi chiều` / `Cả ngày` cho ca ban ngày).
        * `src/components/cham-cong/giao-dien-cham-cong-erp.tsx`: áp dụng `formatLeaveSessionForShift` tại Modal **"Duyệt & Xử lý Chấm công vắng"** (badge ca `Ca [CD] 22:00 - 06:00`, nhãn 3 tùy chọn trong `<select>`, gợi ý nửa ca làm việc), danh sách thẻ nghỉ (`isSingleEmployee` & nhiều nhân viên), `processPunchesForDay` (`shiftNote`) và `BC Chi tiết` (`leaveSuffix`).
        * `src/lib/dich-vu/dich-vu-dong-bo-cham-cong.ts`: chuẩn hóa chuỗi `note` khi đồng bộ đơn nghỉ nửa ca đêm.
        * `src/lib/cham-cong/__tests__/quy-tac-tinh-cong-edge-cases.test.ts`: bổ sung test cho `isOvernightSplitShift` và `formatLeaveSessionForShift`.
      - **Nghiệm thu**: `npx vitest run` (`14/14` tệp, `156/156` test pass), `npx tsc --noEmit` (exit `0` sau khi dọn file cache lỗi `.next/dev/types/validator.ts`), `npx eslint` (`0` lỗi), và xác minh trực tiếp trên `/cham-cong` (`NV010 - Ngô Quang Huy` và `KT001 - Kế Toán 1`, `0` lỗi console/HTTP).

    - **Phiên 285: Sửa Lỗi Nhận Diện Nhầm `Ca C1` & Hiển Thị Sai `Quên ra lúc 11:30` Khi Có Đủ `[07:30 → 11:30]` Và Mở Lượt Chiều `[13:00 → ?]`**:
      - **Nguyên nhân gốc rễ**:
        1. `detectBestShift` / `resolveEmployeeShift` (`src/lib/dich-vu/dich-vu-phan-ca-lam-viec.ts`) trước đây chỉ nhận `timeIn` (`07:30`) và `timeOut` (`11:30`), bỏ qua lượt `Vào lượt 2` mở ở cuối ngày (`openExtraInTime = 13:00`), khiến chế độ tự động `LT1` khớp nhầm vào `Ca C1 [07:30 - 11:30]` thay vì `Ca HC [07:30 - 17:00]`.
        2. Nhánh `hasOpenExtraPair` tại `giao-dien-cham-cong-erp.tsx` gán cứng `Quên ra lúc ${shiftEndHHmm}` (lấy `11:30` của `C1`), dù nhân viên đã có giờ `Ra` là `11:30:00` và đang thiếu giờ `Ra` sau lượt `13:00:00`.
        3. `calculateUnifiedDayAttendance` (`src/lib/cham-cong/quy-tac-tinh-cong.ts`) và `BC Chi tiết` so sánh `11:30` với `17:00` thành `Về sớm 330p` thay vì đối chiếu `11:30` với `firstHalfEnd` của ca gãy.
      - **Giải pháp kỹ thuật**:
        * `src/lib/dich-vu/dich-vu-phan-ca-lam-viec.ts`: bổ sung `openExtraInTime` vào `detectBestShift`, `detectShiftMismatch` và `resolveEmployeeShift` để ưu tiên ca 2 nửa (`Ca HC [07:30 - 17:00]`) khi có đủ cặp sáng `[07:30 → 11:30]` + lượt vào chiều `[13:00]`, đồng thời trả cảnh báo `Quên ra lúc 17:00 ca [HC]` (hoặc `Quên ra cuối lượt` nếu giờ kết thúc ca `<= openExtraInTime`).
        * `src/lib/cham-cong/quy-tac-tinh-cong.ts`: khi có `openTrailingPair` trên ca tách 2 nửa, giữ nguyên `4h00` (`0.5 công`) từ cặp hoàn chỉnh và đối chiếu `earlyMinutes` của `11:30` theo `firstHalfEnd` (`0p`), kiểm tra muộn lượt 2 theo `secondHalfStart`.
        * `src/components/cham-cong/giao-dien-cham-cong-erp.tsx` & `src/lib/dich-vu/dich-vu-dong-bo-cham-cong.ts`: truyền `openExtraInTime`, cập nhật trạng thái `Dữ liệu vào/ra`, `BC Chi tiết` và ghi chú đồng bộ hiển thị **`Quên ra lúc 17:00`** (hoặc `Quên ra lượt 2` nếu ca không có mốc tan sau giờ vào lượt 2), tuyệt đối không hiện `Quên ra lúc 11:30` khi `11:30` đã quẹt hoặc `openExtraIn >= shiftEnd`.
        * `src/lib/cham-cong/__tests__/quy-tac-tinh-cong-edge-cases.test.ts`: bổ sung unit test cho `resolveEmployeeShift` & `calculateUnifiedDayAttendance` với `[07:30 -> 11:30, 13:00 -> null]`.
      - **Nghiệm thu**: `npx vitest run` (`14/14` tệp, `157/157` test pass), `npx tsc --noEmit` (exit `0`), `npx eslint` (`0` lỗi), và kiểm tra trực tiếp `[KT001] Kế Toán 1` ngày `05/12/2026` trên `/cham-cong` (`Dữ liệu vào/ra` & `BC Chi tiết`, `0` lỗi console/HTTP).


    - **Phiên 286: Khắc phục Toàn diện P0, P1-1 & P2-3 (Chấm công, Quỹ phép năm, Ca đêm +30%, OT đêm, Nhân sự/RBAC, EWA & Responsive `1020px`/`1440px`)**:
      - **Báo cáo & Quỹ phép năm (`P0-1`, `P1-1`)**: Tách `K`/`KL`/`RO` khỏi `Phép & Chế Độ (P)` và chống cộng đúp nửa ngày làm + nửa ngày phép tại `src/components/cham-cong/giao-dien-cham-cong-erp.tsx`; chuẩn hóa `quy-phep-nam.ts` (tích lũy 1 ngày/tháng, +1 ngày/5 năm thâm niên, tồn Q1 `<= 5`, loại trừ ngày lễ/OFF theo lịch) và áp dụng server-side tại `src/app/api/cham-cong/don-nghi-phep/route.ts` kèm UI `Chấm công vắng`.
      - **Ca đêm +30%, OT đêm & Đồng bộ STK/EWA (`P0-2`, `P0-3`)**: Bổ sung `computeNightWindowMinutes`, `nightHours` (`+30%` miễn thuế) và OT đêm `210%/270%/390%` xuyên suốt `quy-tac-tinh-cong.ts`, `dich-vu-dong-bo-cham-cong.ts`, `dong-co-quy-tac-thue.ts`, `dong-co-bang-luong-hang-loat.ts`, `tao-tu-cham-cong/route.ts`, `luu-bang-luong/route.ts`, `dich-vu-dong-bo-sqlserver.ts`, `/bang-luong-hang-loat` & `modal-phieu-luong.tsx`; siết chặt trần 70% EWA tại `api/tam-ung`; chuẩn hóa ca `HC` (`90` phút nghỉ, `singlePunchCounted: false`), `C2`, `CD`, `C3` và bảo mật + khóa kỳ tại `ca-lam-viec`/`ngay-le`/`khoa-ky`/`tinh-toan`.
      - **Quản trị Nhân sự, RBAC & UI (`P0-4`, `P0-5`, `P2-3`)**: Sửa `Chuyển bộ phận (1)` và `Thêm nhân viên` tại `giao-dien-quan-ly-erp.tsx`; bổ sung JSON fallback + sửa/đổi mật khẩu/khóa-mở khóa tại `/quan-tri/nguoi-dung` & `nguoi-dung/route.ts`; chống tràn ngang bảng trên `1020px`/`1440px`, khử `ERR_ABORTED` và giữ menu `Hệ thống` ở `1020px`.
      - **Kiểm thử**: Bổ sung `src/lib/tinh-thue/__tests__/luong-ca-dem-ot.test.ts` và `src/lib/cham-cong/__tests__/bao-cao-tong-hop.test.ts` (`npx vitest run` & `npx tsc --noEmit` xác minh sau chỉnh sửa cuối).
