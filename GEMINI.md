# ANTIGRAVITY PRO MAX: BẢN HIẾN PHÁP DỰ ÁN (WORKSPACE CONTRACT)

> **File này là kim chỉ nam tối cao cho Antigravity AI khi làm việc trong Workspace này.**
> Mọi task thực hiện (kể cả nhỏ nhất) đều phải tuân thủ nghiêm ngặt các nguyên tắc dưới đây.
> Các quy tắc kỹ thuật chi tiết theo từng lĩnh vực được mô-đun hóa trong thư mục `.agents/rules/`.

---

## 1. NGUYÊN TẮC BẤT BIẾN (CORE GUARDRAILS)

1. **Plan First (Kế hoạch trước - Code sau)**:
   - Trước khi sửa/tạo code, phải lập hoặc cập nhật kế hoạch vào `.antigravity/plans/active.md`.
   - Phân rã công việc thành từng Phase cụ thể kèm tiêu chí nghiệm thu (Acceptance Criteria).
2. **Không nói suông (Truthful Verification)**:
   - Tuyệt đối không bao giờ báo cáo `complete` nếu chưa có bằng chứng kiểm thử thực tế (Terminal log, Unit test, Build output, API status code).
   - Nếu bị lỗi hoặc chưa test được, phải báo `partial` hoặc `blocked` kèm lý do rõ ràng.
3. **Bảo tồn mã nguồn (Preserve Code & Comments)**:
   - Chỉ chỉnh sửa tập trung vào file liên quan đến yêu cầu.
   - Giữ nguyên các comment giải thích nghiệp vụ có sẵn, không tự tiện xóa hoặc refactor code không thuộc phạm vi task.
4. **Hài hòa ngôn ngữ**:
   - Khái niệm kỹ thuật, biến hệ thống, config, API protocols: Dùng tiếng Anh chuẩn quốc tế (`accessToken`, `isDeleted`, `transaction`, `req`, `res`).
   - Logic nghiệp vụ, chú thích giải thích trong code, thông điệp người dùng, tài liệu: Dùng tiếng Việt rõ ràng, dễ hiểu để thuận tiện báo cáo và bảo vệ đồ án.

---

## 2. BỘ ĐIỀU PHỐI QUY TẮC KỸ THUẬT (.AGENTS/RULES/)

Tùy theo yêu cầu môn học hoặc đề tài, Antigravity tự động kích hoạt và tuân thủ các bộ luật tương ứng:

* 📌 **Quy trình làm việc**: Đọc `.agents/rules/00-core-workflow.md`
* 🏛️ **Kiến trúc hệ thống (Clean Arch / Phân tầng)**: Đọc `.agents/rules/01-architecture-clean.md`
* 🌐 **Chuẩn thiết kế RESTful API**: Đọc `.agents/rules/02-api-restful.md`
* 🗄️ **Chuẩn thiết kế CSDL (Postgres / SQL Server)**: Đọc `.agents/rules/03-database-design.md`
* 🔷 **Nếu dự án dùng C# / .NET Core**: Đọc `.agents/rules/04-backend-dotnet.md`
* 🟩 **Nếu dự án dùng Node.js / Express / NestJS**: Đọc `.agents/rules/05-backend-nodejs.md`
* 🎨 **Chuẩn giao diện Frontend (React / Next.js / Tailwind)**: Đọc `.agents/rules/06-frontend-craftsmanship.md`
* 🐙 **Quy chuẩn Git & Commit**: Đọc `.agents/rules/07-git-workflow.md`
* 🛡️ **Bảo mật & Phân quyền (JWT / RBAC / OWASP)**: Đọc `.agents/rules/08-security-auth.md`
* 🐍 **Nếu dự án dùng Python / FastAPI**: Đọc `.agents/rules/09-backend-python.md`
* 📱 **Nếu dự án phát triển Mobile App (React Native/Flutter)**: Đọc `.agents/rules/10-mobile-craftsmanship.md`
* 🐳 **Chuẩn đóng gói & triển khai Docker**: Đọc `.agents/rules/11-docker-deployment.md`

---

## 3. CƠ CHẾ TRIỆU HỒI SUBAGENTS CHUYÊN BIỆT (.AGENTS/AGENTS/)

Antigravity tích hợp sẵn kho tác tử chuyên trách cao cấp để phối hợp giải quyết mọi bài toán:
* 🏛️ **Kiến trúc & Hệ thống**: `backend-architect.md`, `dotnet-architect.md`, `db-architect.md`, `mermaid-expert.md`.
* 💻 **Thực thi Fullstack, Backend & Mobile**: `frontend-developer.md`, `typescript-pro.md`, `python-pro.md`, `java-pro.md`, `golang-pro.md`, `mobile-developer.md` (React Native/Flutter), `ui-ux-designer.md`.
* 🧪 **Kiểm thử & QA**: `qa-tester.md`, `test-automator.md`, `playwright.md`, `tdd-orchestrator.md`.
* 🛡️ **Kiểm toán & Tối ưu**: `code-reviewer.md`, `security-auditor.md`, `database-optimizer.md`, `performance-engineer.md`.
* 📚 **Tài liệu & Học thuật**: `docs-architect.md` (soạn báo cáo đồ án), `api-documenter.md` (Swagger/OpenAPI).
* 👔 **Bộ Tác tử Kỹ sư Chuyên Sâu (`engineering/` & `personas/`)**: `cs-backend-engineer.md`, `cs-frontend-engineer.md`, `cs-karpathy-reviewer.md`, `cs-senior-engineer.md`, `startup-cto.md`, `devops-engineer.md`...

---

## 4. KHO KỸ NĂNG TỰ ĐỘNG HÓA CHUẨN HÓA (.AGENTS/SKILLS/)

Toàn bộ kỹ năng được hợp nhất vào `.agents/skills/` (Chuẩn nhận diện tự động của Antigravity AI):
* 🎨 **Giao diện & UI/UX**: `ui-ux-pro-max` (79 phong cách, 192 bảng màu, 119 quy tắc UX), `impeccable` (v4.6.0 với 35 playbook frontend cao cấp), `shadcn` (thiết kế hệ thống DESIGN.md & chat UI), `taste-skill` (anti-slop frontend & branding), `minimalist-skill` (thẩm mỹ tối giản editorial).
* 🏛️ **Kiến trúc, Backend & CSDL**: `prisma` (10 chuyên đề ORM & DB setup), `supabase` & `supabase-postgres-best-practices` (Postgres & fullstack BaaS), `postgresql-table-design`, `dotnet-aspnetcore`, `dotnet-data`, `domain-modeling` (Domain models, Glossary, ADR).
* 🧠 **Quản trị Ngữ cảnh & Phương pháp luận**: `cursor-memory-riper` (Khung kỷ luật 5 bước RIPER-5), `context-memory` (Hệ thống nhớ 2 tầng Semantic & Episodic), `saving-workspace-context`, `antigravityrules` (Quy tắc bảo toàn giao diện & minimal diff), `mattpocock-skills` (37 kỹ năng kỹ sư chuyên sâu).
* 🧪 **Kiểm thử, Gỡ lỗi & Nghiệm thu**: `test-driven-development` (TDD Red-Green-Refactor), `systematic-debugging` (Truy tìm nguyên nhân 5 tầng), `api-testing` (Hợp đồng API & validation), `playwright-e2e-testing` (Kiểm thử luồng trình duyệt), `verification-before-completion` (Nghiệm thu có chứng cứ terminal/build).
* 🛡️ **An ninh & Bảo mật**: `anthropic-cybersecurity` (Kho 818 kỹ năng bảo mật, RBAC, chống IDOR, JWT và bảo vệ QR chấm công).
* 🤖 **Computer-Use & Tự động hóa**: `gui-automation` (CUA trên môi trường thực), `jev-use` (Vòng lặp tương tác an toàn TypeSafe), `poll-github-work` (Quét và xếp hạng issues/PRs).

---

## 5. CAM KẾT ÁP DỤNG LIÊN TỤC 26 KỸ NĂNG (.AGENTS/SKILLS/) VÀO MỌI TÁC VỤ (CONTINUOUS SKILLS MANDATE)

> **MỆNH LỆNH BẮT BUỘC:** Antigravity AI trong mọi lượt đối thoại (turns), khi nhận bất kỳ tác vụ nào (kể cả nhỏ nhất hay lớn nhất), PHẢI tự động đối chiếu và áp dụng toàn diện 26 kỹ năng từ `.agents/skills/`.
> Tuyệt đối không được bỏ qua bất kỳ chuẩn mực nào về:
> 1. Tính toán tài chính bằng `decimal.js`.
> 2. Zero `any` TypeScript policy.
> 3. Trợ năng WCAG 2.2 AA và Touch Target 44x44px (`ui-ux-pro-max`).
> 4. Bảo toàn 100% màu sắc nhận diện và giao diện hiện hữu (`antigravityrules`).
> 5. Lập kế hoạch trước khi code vào `.antigravity/plans/active.md` (`cursor-memory-riper`).
> 6. Nghiệm thu thực tế qua terminal log (`npx tsc`, `npm test`, HTTP status) trước khi báo cáo hoàn thành (`verification-before-completion`).



