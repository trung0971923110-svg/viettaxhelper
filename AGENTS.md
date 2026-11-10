<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# VietTaxHelper & ERP Enterprise Agent Guidelines

Tài liệu này tổng hợp toàn bộ các quy chuẩn cốt lõi từ kho kỹ năng chuẩn `.agents/skills/` (bao gồm: `mattpocock-skills`, `ui-ux-pro-max`, `shadcn`, `impeccable`, `anthropic-cybersecurity`, `prisma`, `saving-workspace-context`, `context-memory`). Mọi Agent AI, Developer và Contributor tham gia dự án BẮT BUỘC phải tuân thủ nghiêm ngặt các quy tắc dưới đây.

---

## 1. QUY TẮC CỐT LÕI BẮT BUỘC (MANDATORY PROJECT RULES)

### 1.1. Tính toán Tài chính & Tiền lương: Bắt buộc dùng `decimal.js`
- **Nguyên tắc**: Tuyệt đối KHÔNG sử dụng phép toán dấu phẩy động nguyên bản của JavaScript (`+`, `-`, `*`, `/`) cho các trường dữ liệu liên quan đến tiền bạc, lương thưởng, thuế và bảo hiểm.
- **Phạm vi áp dụng**:
  - Lương cơ bản, phụ cấp chịu thuế, phụ cấp miễn thuế.
  - Làm thêm giờ (OT ngày thường 150%, ngày nghỉ 200%, ngày lễ 300%) và phần OT được miễn thuế TNCN.
  - Các khoản bảo hiểm bắt buộc theo luật Việt Nam: BHXH (8% NLĐ, 17.5% DN), BHYT (1.5% NLĐ, 3% DN), BHTN (1% NLĐ, 1% DN), BHTNLĐ (0.5% DN).
  - Thuế Thu nhập cá nhân (TNCN) biểu luỹ tiến 7 bậc (5%, 10%, 15%, 20%, 25%, 30%, 35%) theo luật hiện hành và các nghị quyết điều chỉnh mức giảm trừ gia cảnh (11tr/tháng cho bản thân, 4.4tr/tháng cho người phụ thuộc).
  - Tạm ứng lương EWA (Earned Wage Access) và số tiền thực lĩnh chuyển khoản cuối cùng (`finalTakeHome`).
- **Thực thi**: Toàn bộ nghiệp vụ tính lương phải thông qua engine `src/lib/tinh-thue/dong-co-quy-tac-thue.ts` sử dụng `Decimal` và các phương thức `.plus()`, `.minus()`, `.times()`, `.dividedBy()`, `.round()`.

### 1.2. Kiến trúc Giao diện Phân tách: Mobile-First cho Nhân viên & Desktop cho Quản trị
- **Giao diện Nhân viên (`role: EMPLOYEE`)**:
  - Thiết kế ưu tiên tuyệt đối cho điện thoại di động (Mobile-First).
  - Sử dụng **Bottom Navigation Bar** cố định ở cạnh dưới màn hình với tối đa 4–5 tab chính (Chấm công, Lịch làm/Phiếu lương, Yêu cầu tạm ứng EWA, Thông báo/Cá nhân).
  - Ẩn hoàn toàn thanh Sidebar cồng kềnh của bản desktop trên màn hình điện thoại.
  - Touch targets tối thiểu **44x44px**, khoảng cách giữa các phần tử tương tác tối thiểu **8px**.
- **Giao diện Quản trị & Kế toán (`role: ADMIN / MANAGER / ACCOUNTANT`)**:
  - Giữ bố cục Desktop chuyên nghiệp, tối ưu hiển thị dữ liệu lớn.
  - Cột trái: Cây cơ cấu phòng ban & nhân sự (`AttendanceEmployeeTree`), thanh điều hướng quản trị.
  - Cột phải: KPI Dashboard tổng hợp quỹ lương & thuế đa chỉ số, bảng dữ liệu biểu mẫu dày đặc cuộn ngang/dọc mượt mà.

### 1.3. Tiêu chuẩn TypeScript Strict: Tuyệt đối cấm kiểu `any` (Zero `any` Policy)
- Toàn bộ codebase `src/**/*.ts*` không được chứa kiểu dữ liệu `any`.
- Nếu chưa rõ kiểu dữ liệu trả về từ bên ngoài (API, JSON parse), bắt buộc dùng `unknown` kết hợp type guards, Zod schema validation, hoặc generics.
- Định nghĩa rõ ràng các `interface` / `type` cho mọi payload, props, state và response.

### 1.4. Quy tắc Bất biến: Giữ nguyên 100% Hệ thống Màu sắc (Strict Color System Preservation)
- **Nguyên tắc**: Trong tất cả các thao tác phát triển và tái cấu trúc về sau, BẮT BUỘC giữ nguyên 100% màu sắc hiện tại của dự án:
  - Giữ nguyên toàn bộ màu chữ, màu số, và màu badge/pill của từng thẻ KPI, từng cột dữ liệu, và từng module chức năng như cũ.
  - Tông màu nhận diện nghiệp vụ:
    - `Emerald` / `Teal`: Tài chính, Thực lĩnh, Live ERP, Chấm công hợp lệ.
    - `Blue`: Ca làm việc, Lương NET, Excel export.
    - `Amber`: Lịch trình, Cảnh báo, BH NLĐ (10.5%), Tạm ứng lương EWA.
    - `Purple`: Thuế TNCN, Sắp xếp/Báo cáo.
    - `Red`: Tạm ứng khấu trừ, Lỗi/Cảnh báo đỏ.
  - Khi người dùng yêu cầu chỉnh sửa giao diện: CHỈ thay đổi layout, bố cục, kích thước, gom nhóm nút hoặc trải nghiệm UX, TUYỆT ĐỐI KHÔNG tự ý thay đổi màu sắc, không tự tiện đổi mã màu hex/token sang gam màu khác.

### 1.5. Quy tắc Sửa đổi Giao diện & Mã nguồn Nghiêm ngặt (`antigravityrules`)
- **Phạm vi tác vụ (Scope Constraint)**:
  - Chỉ sửa đúng component, khối giao diện hoặc phần tử logic được người dùng yêu cầu cụ thể.
  - Tuyệt đối KHÔNG tự ý tái cấu trúc (refactor), viết lại hoặc sửa đổi bất kỳ hàm, logic, thẻ HTML hoặc CSS/Tailwind class nào khác xung quanh.
- **Bảo toàn giao diện (Design System Preservation)**:
  - GIỮ NGUYÊN 100% typography (font chữ, cỡ chữ `text-xs`, `text-sm`, `text-base`, `text-lg`...), màu sắc chữ (`text-...`), màu nền (`bg-...`) và phong cách thiết kế hiện tại trừ khi có yêu cầu đổi cụ thể.
  - Giữ nguyên các class tiện ích, responsive (`sm:`, `md:`, `lg:`) và logic state đang chạy ổn định.
- **Nguyên tắc trả kết quả (Minimal Diff)**:
  - Chỉ chỉnh sửa tối thiểu số dòng code cần thiết (Minimal diff).
  - Trước khi sửa, bắt buộc định vị và xác nhận chính xác phần tử đích sẽ can thiệp để tránh tác động lan sang các khối khác.

---

## 2. QUY CHUẨN TYPESCRIPT & THIẾT KẾ DOMAIN (`mattpocock-skills`)

- **Domain Modeling & Glossary**:
  - Nhất quán từ vựng nghiệp vụ kế toán - nhân sự Việt Nam: `salaryGross`, `salaryNet`, `finalTakeHome`, `pitAmount` (Thuế TNCN), `advanceAmount` (Tạm ứng EWA), `overtimeHours`, `dependentsCount`.
  - Tránh các thuật ngữ mơ hồ hoặc trùng lặp giữa các module.
- **Discriminated Unions**:
  - Sử dụng Discriminated Unions để mô hình hóa trạng thái (ví dụ: `AttendanceState = { status: 'idle' } | { status: 'loading' } | { status: 'success'; data: AttendanceRecord } | { status: 'error'; message: string }`).
- **Explicit Return Types & Generics**:
  - Các hàm tính toán tài chính, API handler và utility function phải có kiểu trả về tường minh.

---

## 3. TIÊU CHUẨN GIAO DIỆN, SPACING & COMPONENT (`ui-ux-pro-max-skill` & `shadcn`)

- **Hệ thống Spacing & Grid**:
  - Tuân thủ lưới 4px / 8px của Tailwind CSS (`gap-2`, `gap-4`, `p-3`, `p-6`).
  - Container và card bo góc đồng bộ (`rounded-2xl` hoặc `rounded-3xl` cho container lớn, `rounded-xl` cho control/button).
- **Hệ màu & Độ tương phản**:
  - Độ tương phản chữ và nền đạt chuẩn WCAG AA (tối thiểu 4.5:1).
  - Tông màu chủ đạo: Emerald / Teal cho tài chính & chấm công hợp lệ; Amber cho cảnh báo; Red cho lỗi & khấu trừ tạm ứng; Blue/Purple cho thuế & bảo hiểm.
  - Sử dụng semantic tokens và CSS variables, không hardcode mã hex rải rác trong JSX.
- **Biểu tượng (Icons)**:
  - Chỉ sử dụng vector icons chuẩn từ `@phosphor-icons/react` hoặc `lucide-react`. Tuyệt đối không dùng emoji thay thế cho biểu tượng chức năng.
- **Component Pattern (Radix UI / shadcn)**:
  - Không nhồi nhét props quá sâu; ưu tiên composition (`children`, sub-components).
  - Mọi trường nhập liệu phải có `<label>` liên kết, placeholder gợi ý rõ ràng và dòng báo lỗi ngay sát chân trường dữ liệu.

---

## 4. QUY CHUẨN XỬ LÝ EDGE CASE, LOADING & ERROR STATES (`impeccable`)

- **Giao diện phòng thủ (Defensive UI / Hardening)**:
  - Text overflow: Luôn thêm `truncate` hoặc `line-clamp` cho họ tên nhân viên, phòng ban, ghi chú. Mọi cột flex hoặc grid phải có `min-w-0` để ngăn vỡ layout.
  - Số liệu tiền tệ: Định dạng thống nhất qua hàm `formatVND()` (`tabular-nums`, font monospace cho các con số tài chính để căn chỉnh thẳng hàng).
  - Không phụ thuộc vào dữ liệu hoàn hảo: Luôn kiểm thử với chuỗi cực dài, chuỗi rỗng, số tiền 0đ, danh sách rỗng (Empty state), và danh sách hàng nghìn dòng.
- **4 Trạng thái bắt buộc của mỗi màn hình**:
  1. **Loading state**: Hiển thị Skeleton hoặc Spinner tinh gọn khi đang nạp dữ liệu.
  2. **Empty state**: Hiển thị icon mờ, thông điệp rõ ràng và nút kêu gọi hành động (CTA) cụ thể (ví dụ: *"Chưa có dữ liệu. Bấm Nạp mẫu test"*).
  3. **Error state**: Báo lỗi cụ thể, có icon cảnh báo và nút "Thử lại" (Retry).
  4. **Success / Active state**: Hiển thị dữ liệu trọn vẹn, có badge trạng thái (Live ERP, Đồng bộ thời gian thực).

---

## 5. BẢO MẬT PHÂN QUYỀN (RBAC) & BẢO VỆ API QUÉT QR (`anthropic-cybersecurity-skills`)

- **Role-Based Access Control (RBAC)**:
  - Hệ thống hỗ trợ 4 vai trò chính: `ADMIN`, `ACCOUNTANT`, `MANAGER`, `EMPLOYEE`.
  - Mọi API route (`/api/*`) đều phải kiểm tra và xác thực quyền hạn ở phía Server (Server-side check), không chỉ dựa vào logic ẩn/hiện nút ở giao diện Client.
  - Chống lỗ hổng BOLA / IDOR (Broken Object Level Authorization): Nhân viên chỉ được phép xem/tải bảng lương và thông tin cá nhân của chính mình, trừ khi tài khoản có quyền `ADMIN` hoặc `ACCOUNTANT`.
- **Bảo mật Điểm danh & Quét mã QR**:
  - Token trong mã QR chấm công phải là mã động (Dynamic QR Token), có thời hạn sống ngắn (TTL ngắn, ví dụ xoay vòng mỗi 30–60 giây).
  - Token phải được ký số / băm mật mã và có cơ chế chống tấn công phát lại (Replay Attack Protection).
  - API ghi nhận chấm công phải xác thực tính hợp lệ của token, vị trí địa lý (GPS geofencing) hoặc dải mạng Wi-Fi công ty nếu được cấu hình.
- **OWASP Top 10 API Security**:
  - Validate toàn bộ dữ liệu đầu vào bằng Zod schema trước khi thực hiện logic nghiệp vụ.
  - Rate limiting và ghi log nhật ký kiểm toán cho các tác vụ quan trọng (phê duyệt tạm ứng, sửa công, chốt bảng lương).

---

## 6. QUY TẮC CƠ SỞ DỮ LIỆU & TRUY VẤN PRISMA / SUPABASE (`prisma`)

- **Chỉ mục (Indexing)**:
  - Bắt buộc đánh index cho toàn bộ các khóa ngoại (`employee_id`, `company_id`, `department_id`) và các trường thường xuyên lọc/sắp xếp (`month`, `status`, `created_at`, `timestamp`).
- **Giao dịch an toàn (Transactions)**:
  - Các thao tác cập nhật số dư, phê duyệt tạm ứng EWA, khấu trừ lương và chốt kỳ công phải thực thi trong transaction (`prisma.$transaction`) để bảo đảm tính toàn vẹn ACID.
- **Tối ưu truy vấn**:
  - Không dùng `SELECT *` bừa bãi khi chỉ cần một vài trường; sử dụng `select` để giảm tải băng thông.
  - Luôn áp dụng phân trang (`skip`, `take`) cho các bảng dữ liệu lịch sử vào/ra và bảng lương hàng loạt.

---

## 7. CƠ CHẾ LƯU NGỮ CẢNH DỰ ÁN DÀI HẠN (`saving-workspace-context` & `AI_Contex_Memory`)

- **Lưu trữ tri thức dự án**:
  - Các quyết định kiến trúc quan trọng, tài liệu domain và quy chuẩn mới phải được cập nhật vào `AGENTS.md`, `.cursorrules` hoặc thư mục `context/`.
  - Sử dụng cơ chế ghi nhớ 2 lớp:
    1. *Semantic Facts*: Các quy tắc bất biến của dự án (ví dụ: dùng `decimal.js`, Mobile-First cho NV).
    2. *Episodic Context*: Nhật ký các thay đổi, tính năng vừa hoàn thành theo từng phiên làm việc.

---

## 8. NGUYÊN TẮC BẮT BUỘC LUÔN ÁP DỤNG 26 SKILLS VÀO MỌI TÁC VỤ (CONTINUOUS SKILLS ENFORCEMENT)

- **Cam kết thực thi vĩnh viễn (Iron Rule)**:
  - Mọi yêu cầu từ người dùng (User Request) trong bất kỳ phiên làm việc nào ĐỀU BẮT BUỘC phải đối chiếu và áp dụng các kỹ năng tương ứng từ kho `.agents/skills/` và hệ thống Agent Skills toàn cục:
  1. **Khi lập trình Frontend / UI / UX**: Luôn kích hoạt các chuẩn từ `ui-ux-pro-max`, `shadcn`, `taste-skill`, `impeccable`, `minimalist-skill` (chống vỡ layout, responsive mobile-first 44x44px, độ tương phản WCAG 2.2 AA, không dùng emoji thay icon, xử lý đầy đủ 4 trạng thái: Loading, Empty, Error, Success, số tiền định dạng `tabular-nums font-mono`).
  2. **Khi lập trình Logic, Tính toán & Domain**: Áp dụng quy chuẩn `mattpocock-skills` (Zero `any`, Discriminated Unions, Generics, Type Narrowing), `domain-modeling` (đồng bộ Glossary, ADR) và Luật tính lương tài chính bắt buộc dùng `decimal.js`.
  3. **Khi thiết kế luồng giải quyết bài toán phức tạp**: Áp dụng quy trình kỷ luật 5 bước của `cursor-memory-riper` (Research -> Innovate -> Plan -> Execute -> Review), không tự ý sửa đổi ngoài phạm vi kế hoạch.
  4. **Khi thao tác Cơ sở dữ liệu, API & Supabase**: Áp dụng `prisma`, `supabase`, `supabase-postgres-best-practices`, `postgresql-table-design`, `dotnet-aspnetcore`, `dotnet-data` (Index khóa ngoại, ACID transactions, server-side RBAC auth, RLS policies, chống IDOR).
  5. **Khi hoàn thành tính năng hoặc phiên làm việc**: Tự động lưu và cập nhật tri thức dự án thông qua `saving-workspace-context`, `context-memory` và `context/project-context.md`.
  6. **Khi sửa đổi giao diện hoặc logic bất kỳ**: Tuân thủ nghiêm ngặt `antigravityrules` (Chỉ sửa đúng phần tử được yêu cầu, giữ nguyên 100% typography/màu sắc/layout xung quanh, tối thiểu số dòng sửa đổi minimal diff).
  7. **Khi bảo mật & xác thực**: Kích hoạt `anthropic-cybersecurity` (818 chuyên đề an ninh, RBAC server-side, phòng chống BOLA/IDOR, bảo vệ Dynamic QR Attendance Token chống Replay Attack).
  8. **Khi gỡ lỗi, điều tra lỗi & kiểm thử**: Kích hoạt `systematic-debugging` (điều tra 5 tầng gốc rễ), `test-driven-development` (TDD Red-Green-Refactor), `api-testing` (schema contract validation) và `playwright-e2e-testing`.
  9. **Khi tự động hóa & tương tác màn hình**: Áp dụng `gui-automation` và `jev-use` để kiểm thử giao diện thực tế và tương tác TypeSafe.
  10. **Khi quản lý công việc tồn đọng**: Dùng `poll-github-work` để xếp hạng và giải quyết issues/PRs theo thứ tự ưu tiên.
  11. **Khi nghiệm thu hoàn thành task**: Kích hoạt `verification-before-completion` (nghiệm thu có chứng cứ thực tế từ terminal log: `npx tsc --noEmit` exit 0, `npm test` passed, HTTP status code 200 trước khi xác nhận hoàn thành).

---

### Danh bạ 26 Kỹ năng Chuẩn hóa tại `.agents/skills/`:
| Phân nhóm | Tên kỹ năng (.agents/skills/) | Phạm vi nghiệp vụ bắt buộc kích hoạt |
| :--- | :--- | :--- |
| **Giao diện & Trải nghiệm (UI/UX)** | `ui-ux-pro-max`<br>`impeccable`<br>`shadcn`<br>`taste-skill`<br>`minimalist-skill` | Thiết kế giao diện, WCAG 2.2 AA, touch target 44x44px, layout chống che khuất, design token, 4 lifecycle states, typography sắc nét. |
| **Logic & Ngôn ngữ lập trình** | `mattpocock-skills`<br>`domain-modeling`<br>`antigravityrules` | Chuẩn TypeScript nghiêm ngặt (Zero any), mô hình hóa miền nghiệp vụ VN, bảo toàn 100% giao diện & minimal diff. |
| **Kiến trúc, CSDL & Backend** | `prisma`<br>`supabase`<br>`supabase-postgres-best-practices`<br>`postgresql-table-design`<br>`dotnet-aspnetcore`<br>`dotnet-data` | Quản trị CSDL Postgres/Prisma/SQL Server, RLS, ACID transaction, tối ưu hóa index, Clean Architecture. |
| **An ninh & Bảo mật** | `anthropic-cybersecurity` | Kiểm soát phân quyền RBAC server-side, chống IDOR, bảo vệ Dynamic QR Token chấm công, an toàn API theo OWASP. |
| **Phương pháp luận & Bộ nhớ** | `cursor-memory-riper`<br>`context-memory`<br>`saving-workspace-context`<br>`poll-github-work` | Khung kỷ luật RIPER-5 (Plan First), bộ nhớ dài hạn 2 tầng, lưu tri thức dự án và sắp xếp thứ tự ưu tiên. |
| **Kiểm thử & Nghiệm thu** | `systematic-debugging`<br>`test-driven-development`<br>`api-testing`<br>`playwright-e2e-testing`<br>`gui-automation`<br>`jev-use`<br>`verification-before-completion` | Tìm nguyên nhân gốc rễ 5 tầng, TDD, test API contract, test E2E browser, kiểm thử GUI thực tế, nghiệm thu có bằng chứng terminal log. |

