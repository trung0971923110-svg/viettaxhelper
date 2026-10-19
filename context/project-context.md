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
