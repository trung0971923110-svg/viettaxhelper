# VietTaxHelper — Hệ Thống Quản Lý Chấm Công, Tính Lương & Thuế TNCN Doanh Nghiệp (2026)

**VietTaxHelper** là hệ thống phần mềm quản trị nhân sự, chấm công thông minh, tính lương doanh nghiệp và quyết toán Thuế Thu nhập cá nhân (TNCN) theo quy định pháp luật Việt Nam. Dự án được xây dựng nhằm tự động hóa trọn vẹn quy trình từ khâu **ghi nhận chấm công thực tế** ➔ **xử lý ca làm việc & ngày công** ➔ **tổng hợp bảng lương, bảo hiểm, tạm ứng & thuế** ➔ **chi trả và lưu vết kiểm toán**.

---

## Mục lục

1. [Bài toán thực tế & Công dụng của đề tài](#1-bài-toán-thực-tế--công-dụng-của-đề-tài)
2. [Các phân hệ chức năng chính](#2-các-phân-hệ-chức-năng-chính)
3. [Kiến trúc công nghệ sử dụng](#3-kiến-trúc-công-nghệ-sử-dụng)
4. [Phân quyền người dùng (RBAC)](#4-phân-quyền-người-dùng-rbac)
5. [Cấu trúc thư mục mã nguồn & Tài liệu phân tích](#5-cấu-trúc-thư-mục-mã-nguồn--tài-liệu-phân-tích)
6. [Hướng dẫn cài đặt & Chạy hệ thống](#6-hướng-dẫn-cài-đặt--chạy-hệ-thống)
7. [Kiểm thử & Xác minh chất lượng](#7-kiểm-thử--xác-minh-chất-lượng)

---

## 1. Bài toán thực tế & Công dụng của đề tài

Trong công tác quản trị nhân sự và kế toán tiền lương tại doanh nghiệp vừa và nhỏ, quy trình thủ công thường gặp các vấn đề:
- **Gian lận chấm công hộ**: Chấm công bằng thẻ từ hoặc chụp ảnh mã QR tĩnh gửi cho người khác quét hộ từ xa.
- **Nghiệp vụ chấm công phức tạp dễ sai sót**: Ca hành chính tách buổi (sáng/chiều), quên quẹt vào hoặc ra giữa ca, ca đêm làm việc qua 24h (`22:00 → 06:00` hôm sau), nhân viên được điều phối làm ca đột xuất ngoài lịch cố định, làm thêm giờ ban đêm/ngày nghỉ/ngày lễ.
- **Sai số tính lương & thuế**: Cộng trừ tiền lương bằng số thực dấu phẩy động dễ gây lệch đồng; tách nhầm phần tăng ca chịu thuế và miễn thuế; xử lý phức tạp các khoản phụ cấp, bảo hiểm bắt buộc, giảm trừ gia cảnh và thu hồi tạm ứng lương.

**Giải pháp của VietTaxHelper:**
- **Chấm công đa lớp chống gian lận**: Kết hợp **mã QR động xoay vòng nhanh** (ký mã hóa HMAC), **xác thực vị trí GPS & dải IP nội bộ**, **sinh trắc học khuôn mặt (FaceID kèm kiểm tra người thật Liveness)** và khóa chống quét trùng lặp.
- **Động cơ xử lý công thông minh**: Tự động ghép cặp vào/ra qua đêm, nhận diện quên quẹt sáng/trưa/chiều, tự động khớp đơn nghỉ phép nửa buổi với buổi đi làm thực tế, hỗ trợ **Ca bổ sung** tùy chỉnh khung giờ riêng và đánh giá hợp lệ khi quét trong khung giờ đó.
- **Tính lương & Thuế chính xác tuyệt đối với `Decimal.js`**: Toàn bộ phép tính tiền lương, làm thêm giờ OT, phụ cấp, bảo hiểm, thuế TNCN và tạm ứng lương đều dùng thư viện `decimal.js` nhằm triệt tiêu sai số làm tròn.
- **Kiểm soát nội bộ & Audit Trail**: Hỗ trợ **Chốt & Khóa công theo Tháng hoặc theo Ngày** (chuyển dữ liệu về trạng thái chỉ đọc để kế toán đối soát lương an toàn) và lưu nhật ký kiểm toán mọi thao tác chỉnh sửa.

---

## 2. Các phân hệ chức năng chính

### 2.1. Chấm công thông minh & Quản lý lịch làm việc (`/cham-cong`, `/quan-tri/diem-quet-qr`)
- **Quét mã QR động & Kiosk điểm danh**: Trình chiếu mã QR động tại điểm quét; nhân viên dùng điện thoại quét trực tiếp qua bộ giải mã đa tầng (`BarcodeDetector`, `jsQR`, `@zxing/library`), hỗ trợ kiểm tra GPS và FaceID.
- **4 màn hình nghiệp vụ trên Giao diện Quản trị Chấm công ERP**:
  1. **Dữ liệu vào/ra**: Xem chi tiết quẹt thẻ từng ngày theo cây cơ cấu phòng ban/nhân sự; hỗ trợ điều chỉnh giờ vào/ra (nhiều cặp sáng/chiều), xử lý ca đêm qua 24h, và cấu hình **Ca bổ sung** riêng ngoài lịch.
  2. **Chấm công vắng (`/cham-cong-vang`, `/don-xin-nghi`)**: Quản lý đơn nghỉ phép năm (`P`), công tác (`CT`), nghỉ ốm (`OM`), thai sản (`TS`), nghỉ không lương (`R0`/`KL`); hỗ trợ nghỉ nửa buổi sáng/chiều và chặn trùng lặp đơn.
  3. **Tổng hợp Báo cáo**: Chuyển đổi linh hoạt giữa báo cáo tổng hợp theo **Toàn bộ nhân sự** / **Phòng ban**, báo cáo chi tiết từng ngày của nhân viên và bộ lọc **Báo lỗi giờ ca**; hỗ trợ xuất file Excel.
  4. **Sắp xếp lịch trình & Khai báo ca**: Thiết lập ca chuẩn (`C1`, `C2`, `C3`, `CD`, `HC`), lịch làm việc tuần, phân công nhân sự và khai báo ngày lễ công ty.
- **Chốt & Khóa công**: Khóa hoặc mở khóa dữ liệu theo **Tháng (`YYYY-MM`)** hoặc theo **Ngày (`YYYY-MM-DD`)** kèm lý do kiểm toán.

### 2.2. Bảng lương hàng loạt & Phiếu lương (`/bang-luong-hang-loat`, `/phieu-luong`)
- **Tự động tổng hợp từ dữ liệu Chấm công**: Tính công thực tế, công phép hưởng lương, số giờ tăng ca ngày thường (150%), ngày nghỉ (200%), ngày lễ (300%).
- **Quản lý Phụ cấp 3 nhóm**:
  - *Nhóm miễn thuế*: Tiền ăn trưa (tính tỷ lệ theo ngày công thực tế), xăng xe, điện thoại, trang phục, hỗ trợ nhà ở.
  - *Nhóm chịu thuế*: Phụ cấp trách nhiệm/chức vụ, thâm niên (có đóng BHXH), nuôi con nhỏ, **Phụ cấp chuyên cần** (tự động trừ `50.000 đ/lần` đi muộn và `100.000 đ/ngày` nghỉ không phép, tối đa bằng mức phụ cấp).
  - *Nhóm làm thêm giờ OT*: Bóc tách phần trả theo giờ chuẩn (chịu thuế) và phần phụ trội tăng ca (miễn thuế TNCN theo quy định).
- **Bảo hiểm & Thuế TNCN**: Tự động tính BHXH, BHYT, BHTN, BHTNLĐ theo mức vùng và trần lương cơ sở; miễn trích đóng bảo hiểm nếu nghỉ không lương từ 14 ngày trở lên; tính thuế theo biểu lũy tiến 7 bậc hoặc khấu trừ 10% (thử việc/vãng lai/thời vụ); hỗ trợ xử lý nợ lương kỳ sau khi thực lĩnh âm.
- **Chốt bảng lương, Chi trả & Xuất Excel**: Lưu bảng lương vào SQL Server, xuất bảng lương tổng hợp, bảng chi trả chuyển khoản ngân hàng và in/xem Phiếu lương chi tiết.

### 2.3. Tạm ứng lương EWA (`/tam-ung-luong`)
- Nhân viên xem hạn mức tạm ứng dựa trên **số ngày công đã tích lũy thực tế** trong tháng, gửi yêu cầu ứng lương trước kỳ trả.
- Quản trị viên/Kế toán duyệt, giải ngân (hỗ trợ thu hồi 1 kỳ hoặc chia 2 tháng) và tự động khấu trừ vào thực lĩnh khi lập bảng lương.

### 2.4. Bộ công cụ Thuế TNCN & Trợ lý AI (`/tinh-thue-tncn`, `/du-phong-thue`, `/toi-uu-thue`, `/tro-ly-ai`)
- Tính lương Gross ⇄ Net, thuế thu nhập vãng lai (`/thue-vang-lai`), nhật ký thu nhập (`/nhat-ky-thu-nhap`), dự báo quyết toán thuế cả năm và gợi ý tối ưu giảm trừ gia cảnh/người phụ thuộc (`/nguoi-phu-thuoc`).
- Trợ lý AI hỏi đáp nghiệp vụ thuế – tiền lương và quét/phân tích phiếu lương (`/api/tri-tue-nhan-tao/tro-chuyen`, `/api/tri-tue-nhan-tao/quet-phieu-luong`).
- Tra cứu văn bản luật thuế và hướng dẫn quyết toán (`/thong-tin-luat-thue`, `/huong-dan`).

### 2.5. Cổng nhân viên di động & Quản trị hệ thống (`/`, `/quan-tri/*`, `/cai-dat`)
- **Giao diện Mobile-First (`/`)**: Tối ưu cho nhân viên dùng điện thoại để chấm công QR/FaceID, xem lịch sử công, phiếu lương cá nhân, tạm ứng EWA và nhận thông báo (`/thong-bao`).
- **Quản trị tổ chức & cấu hình (`/quan-ly-nhan-su`, `/quan-tri/nhan-vien`, `/quan-tri/to-chuc`, `/quan-tri/nguoi-dung`, `/cai-dat`)**: Quản lý hồ sơ nhân viên, phòng ban, phân quyền tài khoản, thiết lập tọa độ GPS văn phòng trên bản đồ và đồng bộ SQL Server (`/he-thong`).

---

## 3. Kiến trúc công nghệ sử dụng

| Thành phần | Công nghệ chính |
| :--- | :--- |
| **Giao diện (Frontend)** | Next.js `16.3.5` (App Router), React `19.2.8`, TypeScript `^5`, Tailwind CSS `^4` |
| **Quản lý trạng thái & Form** | Zustand `^5.0.15`, React Hook Form `^7.88.0`, Zod `^3.25.76` |
| **Tính toán tài chính** | `decimal.js` `^10.6.0` (chính xác số học thập phân cho lương, thuế, bảo hiểm) |
| **Biểu đồ & Biểu tượng** | Recharts `^3.10.1`, `@phosphor-icons/react`, `lucide-react`, Framer Motion |
| **QR & Sinh trắc học** | `qrcode.react`, `jsqr`, `@zxing/library`, `html5-qrcode`, Web Crypto / HMAC |
| **Xuất báo cáo & Email** | `exceljs` `^4.4.0`, `docx` `^9.16.0`, `nodemailer` `^10.0.12` |
| **Backend & Cơ sở dữ liệu** | Next.js API Routes, Proxy Middleware (`src/proxy.ts`), Microsoft SQL Server (`mssql` `^12.7.10`), kiến trúc Local-First JSON (`data/`) đồng bộ 2 chiều, hỗ trợ Supabase |
| **Kiểm thử & Đóng gói** | Vitest `^2.1.9`, ESLint `^9`, Docker & Docker Compose |

---

## 4. Phân quyền người dùng (RBAC)

Hệ thống kiểm soát truy cập ở cả tầng định tuyến (`src/proxy.ts`), tầng API Server và giao diện Client với 4 vai trò:

1. **`SUPER_ADMIN` / Quản trị viên (`ADMIN`)**: Toàn quyền quản lý hệ thống, cấu hình ca/lịch trình, điều chỉnh công, thiết lập Ca bổ sung, chốt/mở khóa kỳ công, duyệt tạm ứng, chi trả lương và phân quyền người dùng.
2. **`ACCOUNTANT` (Kế toán)**: Xem báo cáo công toàn công ty, lập và tính toán bảng lương hàng loạt, kiểm soát tạm ứng và xuất báo cáo tài chính/ngân hàng.
3. **`DEPARTMENT_HEAD` (Trưởng phòng)**: Quản lý chấm công, duyệt đơn nghỉ phép, điều phối Ca bổ sung và theo dõi báo cáo công trong phạm vi phòng ban phụ trách.
4. **`EMPLOYEE` (Nhân viên)**: Chấm công QR/FaceID, xem dữ liệu công và phiếu lương của riêng mình (chống truy cập chéo IDOR), gửi đơn xin nghỉ và yêu cầu tạm ứng lương.

---

## 5. Cấu trúc thư mục mã nguồn & Tài liệu phân tích

```text
viettaxhelper.website/
├── src/
│   ├── app/                        # Các trang giao diện (App Router) & REST API Routes
│   │   ├── api/                    # API chấm công, bảng lương, tạm ứng, nhân sự, AI, SQL sync...
│   │   ├── bang-luong-hang-loat/   # Trang tính lương doanh nghiệp hàng loạt
│   │   ├── cham-cong/              # Trang quản lý chấm công ERP tổng hợp
│   │   ├── tam-ung-luong/          # Trang quản lý tạm ứng lương EWA
│   │   ├── tinh-thue-tncn/         # Công cụ tính thuế TNCN & lương Gross/Net
│   │   └── quan-tri/               # Điểm quét QR Kiosk, quản lý nhân viên, tổ chức, người dùng
│   ├── components/                 # Các component UI (Chấm công, Bảng lương, Di động, Cài đặt, Chung)
│   ├── lib/
│   │   ├── cham-cong/              # Quy tắc tính công hợp nhất, ghép ca qua đêm, xác thực GPS
│   │   ├── dich-vu/                # Đồng bộ SQL Server, xử lý QR/FaceID, phân ca, nhân sự, email
│   │   ├── tinh-thue/              # Rule Engine tính lương, phụ cấp, bảo hiểm, biểu thuế TNCN
│   │   ├── tam-ung-luong/          # Đếm ngày công tích lũy, hạn mức & đối soát tạm ứng
│   │   ├── excel/                  # Xuất file Excel bảng lương & bảng công
│   │   └── xac-thuc/               # Ký phiên đăng nhập HMAC & kiểm tra phân quyền RBAC
│   ├── stores/                     # Zustand stores (cài đặt, lương, tạm ứng, dự báo thuế)
│   ├── types/                      # Định nghĩa TypeScript strict (Zero `any`)
│   └── proxy.ts                    # Middleware kiểm tra phiên đăng nhập & bảo vệ route
├── docs/                           # Tài liệu thiết kế & bảo vệ đồ án
│   ├── erd.md                      # Sơ đồ thực thể kết hợp (ERD)
│   ├── data-dictionary.md          # Từ điển dữ liệu chi tiết các bảng
│   ├── use-case-diagram.md         # Sơ đồ Use Case tổng quát & chi tiết
│   ├── sequence-diagram.md         # Sơ đồ tuần tự các luồng nghiệp vụ
│   ├── activity-diagram.md         # Sơ đồ hoạt động
│   ├── diagrams/                   # Sơ đồ kiến trúc & quy trình (.puml, .png)
│   └── noi-bo/                     # Tài liệu phân tích chức năng chi tiết từng module
├── data/                           # Dữ liệu Local-First JSON (company-data.json, company-info.json)
├── .env.example                    # File mẫu biến môi trường
├── docker-compose.yml              # Cấu hình chạy ứng dụng & SQL Server bằng Docker
└── package.json                    # Khai báo thư viện & kịch bản chạy
```

---

## 6. Hướng dẫn cài đặt & Chạy hệ thống

### Cách 1: Chạy trực tiếp trên máy (Node.js)

**Yêu cầu môi trường:**
- Node.js `>= 20` và `npm`
- *(Tùy chọn)* Microsoft SQL Server 2019+ (nếu chưa kết nối SQL Server, hệ thống tự động chạy dự phòng với dữ liệu Local-First trong thư mục `data/`).

**Các bước thực hiện:**

1. **Cài đặt thư viện:**
   ```bash
   npm install
   ```

2. **Cấu hình biến môi trường:**
   Sao chép file mẫu `.env.example` thành `.env.local` và điền thông tin kết nối SQL Server hoặc khóa bí mật tương ứng:
   ```bash
   cp .env.example .env.local
   ```
   Các nhóm biến chính trong `.env.example`:
   - `DB_SERVER`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`: Thông tin kết nối Microsoft SQL Server.
   - `SESSION_SECRET`, `ATTENDANCE_QR_SECRET`, `BIOMETRIC_SECRET`: Khóa bảo mật phiên đăng nhập, mã QR động và sinh trắc học.
   - `ENABLE_GPS_VERIFICATION`, `COMPANY_OFFICE_LAT`, `COMPANY_OFFICE_LNG`, `COMPANY_OFFICE_RADIUS_METERS`: Cấu hình kiểm soát vị trí GPS khi chấm công.
   - `GEMINI_API_KEY`, `SMTP_*`: Cấu hình tùy chọn cho Trợ lý AI và gửi email thông báo.

3. **Khởi chạy máy chủ phát triển:**
   ```bash
   npm run dev
   ```
   Truy cập trình duyệt tại địa chỉ: `http://localhost:3000` (hoặc `/dang-nhap` để đăng nhập).

   > **Lưu ý tạo bản build production:**
   > ```bash
   > npm run build
   > npm start
   > ```

### Cách 2: Chạy bằng Docker Compose

1. Tạo file `.env` từ `.env.example`:
   ```bash
   cp .env.example .env
   ```
2. Khởi chạy ứng dụng (kết nối SQL Server trên máy host):
   ```bash
   docker compose up -d --build
   ```
   *(Hoặc chạy kèm container SQL Server 2019 tích hợp sẵn: `docker compose --profile mssql up -d --build`)*

---

## 7. Kiểm thử & Xác minh chất lượng

Dự án có hệ thống kiểm thử đơn vị (Unit Tests) bằng Vitest bao phủ các nghiệp vụ lõi (tính lương `Decimal.js`, biểu thuế, phụ cấp và trừ chuyên cần, ghép ca qua đêm, Ca bổ sung, GPS geofencing, QR động, xác thực khuôn mặt và khử trùng lặp đơn nghỉ phép):

```bash
# Chạy toàn bộ bộ kiểm thử tự động (14 file kiểm thử, 150 test cases)
npm test

# Kiểm tra kiểu dữ liệu TypeScript nghiêm ngặt
npx tsc --noEmit

# Kiểm tra quy chuẩn mã nguồn ESLint
npm run lint
```

### Tài liệu tham khảo nhanh dành cho Giảng viên chấm đồ án
- Tổng quan phân tích chức năng các phân hệ: [docs/noi-bo/phan-tich-chuc-nang-tong-the-va-cac-module.md](docs/noi-bo/phan-tich-chuc-nang-tong-the-va-cac-module.md)
- Sơ đồ cơ sở dữ liệu (ERD) & Từ điển dữ liệu: [docs/erd.md](docs/erd.md) • [docs/data-dictionary.md](docs/data-dictionary.md)
- Sơ đồ Use Case, Tuần tự & Hoạt động: [docs/use-case-diagram.md](docs/use-case-diagram.md) • [docs/sequence-diagram.md](docs/sequence-diagram.md) • [docs/activity-diagram.md](docs/activity-diagram.md)
