# TÀI LIỆU CHI TIẾT: MODULE CÔNG CỤ THUẾ (TAX TOOLS MODULE)
**Hệ thống**: VietTaxHelper & ERP Enterprise  
**Thư mục lưu trữ**: `docs/noi-bo/module-cong-cu-thue.md`  
**Phiên bản**: 2.0.0  
**Ngày cập nhật**: 20/10/2026  

---

## 1. GIỚI THIỆU & MỤC TIÊU NGHIỆP VỤ

Module Công cụ thuế (Tax Tools Module) là cấu phần mang đậm bản sắc chuyên môn của VietTaxHelper. Module này không chỉ dừng lại ở việc tính toán số thuế phải nộp đơn thuần mà còn là **hệ chuyên gia tư vấn, tối ưu hóa chi phí thuế thu nhập cá nhân (TNCN)** và phân tích tác động tài chính khi chính sách thuế thay đổi giữa luật hiện hành và dự thảo cải cách 2026.

### Mục tiêu cốt lõi:
- **Tính toán chuẩn xác 2 chiều**: Cung cấp công cụ quy đổi Gross sang Net và Net sang Gross chuẩn mực từng đồng cho cả người lao động và bộ phận nhân sự khi đàm phán hợp đồng.
- **So sánh chính sách đa kỳ**: Mô phỏng trực quan phần tiền chênh lệch giữa Luật Thuế TNCN hiện hành (Nghị quyết 954) và Dự thảo Luật Thuế TNCN sửa đổi (dự kiến áp dụng 2026).
- **Tối ưu hóa thu nhập hợp pháp**: Đưa ra các khuyến nghị cơ cấu gói lương thưởng, bóc tách các khoản phụ cấp được miễn thuế theo quy định pháp luật để tối đa hóa thu nhập thực nhận của người lao động mà không làm tăng chi phí doanh nghiệp.

---

## 2. KIẾN TRÚC MÃ NGUỒN & CÁC THÀNH PHẦN LIÊN QUAN

### 2.1. Động cơ tính toán & Dịch vụ luật:
- **Động cơ quy tắc thuế**: [`src/lib/tinh-thue/dong-co-quy-tac-thue.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/tinh-thue/dong-co-quy-tac-thue.ts)
- **Động cơ tối ưu hóa thuế**: [`src/lib/tinh-thue/dong-co-toi-uu-thue.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/tinh-thue/dong-co-toi-uu-thue.ts)
- **Hằng số biểu thuế & trần bảo hiểm**: [`src/lib/tinh-thue/hang-so-thue.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/tinh-thue/hang-so-thue.ts)
- **Thuật toán bóc tách phụ cấp**: [`src/lib/tinh-thue/tinh-phu-cap.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/tinh-thue/tinh-phu-cap.ts)
- **Cơ sở dữ liệu văn bản pháp luật thuế**: [`src/lib/dich-vu/dich-vu-van-ban-luat.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/dich-vu/dich-vu-van-ban-luat.ts)

### 2.2. Giao diện người dùng (UI):
- **Trang Tính thuế TNCN & Quy đổi Gross - Net**: [`src/app/tinh-thue-tncn/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/tinh-thue-tncn/page.tsx)
- **Trang Động cơ Tối ưu thuế**: [`src/app/toi-uu-thue/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/toi-uu-thue/page.tsx)
- **Trang Tính thuế Thu nhập Vãng lai 10%**: [`src/app/thue-vang-lai/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/thue-vang-lai/page.tsx)
- **Trang Dự phòng thuế & Kế hoạch ngân sách**: [`src/app/du-phong-thue/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/du-phong-thue/page.tsx)
- **Trang Thư viện Văn bản Luật Thuế**: [`src/app/thong-tin-luat-thue/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/thong-tin-luat-thue/page.tsx)
- **Trang Hướng dẫn Đăng ký NPT & Quyết toán**: [`src/app/huong-dan/dang-ky-npt/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/huong-dan/dang-ky-npt/page.tsx) và [`src/app/huong-dan/quyet-toan/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/huong-dan/quyet-toan/page.tsx)

---

## 3. SO SÁNH SONG SONG 2 KHUNG CHÍNH SÁCH THUẾ

Hệ thống cho phép người dùng chuyển đổi linh hoạt giữa 2 kỳ áp dụng: `H1_2026` (Luật hiện hành) và `H2_2026` (Dự thảo sửa đổi):

| Chỉ tiêu chính sách | Luật hiện hành (`H1_2026` - NQ 954) | Dự thảo sửa đổi (`H2_2026` - Đề xuất) |
| :--- | :--- | :--- |
| **Giảm trừ bản thân** | **11.000.000 đ/tháng** (132 tr/năm) | **15.500.000 đ/tháng** (186 tr/năm) |
| **Giảm trừ người phụ thuộc** | **4.400.000 đ/tháng/người** (52.8 tr/năm) | **6.200.000 đ/tháng/người** (74.4 tr/năm) |
| **Số bậc biểu thuế** | **7 bậc** luỹ tiến | **5 bậc** rút gọn |
| **Lương cơ sở đóng BH** | 2.340.000 đ $\rightarrow$ Trần BHXH: **46.800.000 đ** | 2.530.000 đ $\rightarrow$ Trần BHXH: **50.600.000 đ** |

### 3.1. Chi tiết Biểu thuế 7 bậc hiện hành vs Biểu thuế 5 bậc đề xuất:
- **Biểu thuế 7 bậc hiện hành (Nghị quyết 954/2020/UBTVQH14)**:
  - Bậc 1: Thu nhập tính thuế đến 5 triệu $\rightarrow$ Thuế suất 5% (Trừ nhanh: 0đ)
  - Bậc 2: Trên 5 đến 10 triệu $\rightarrow$ Thuế suất 10% (Trừ nhanh: 250.000đ)
  - Bậc 3: Trên 10 đến 18 triệu $\rightarrow$ Thuế suất 15% (Trừ nhanh: 750.000đ)
  - Bậc 4: Trên 18 đến 32 triệu $\rightarrow$ Thuế suất 20% (Trừ nhanh: 1.650.000đ)
  - Bậc 5: Trên 32 đến 52 triệu $\rightarrow$ Thuế suất 25% (Trừ nhanh: 3.250.000đ)
  - Bậc 6: Trên 52 đến 80 triệu $\rightarrow$ Thuế suất 30% (Trừ nhanh: 5.850.000đ)
  - Bậc 7: Trên 80 triệu $\rightarrow$ Thuế suất 35% (Trừ nhanh: 9.850.000đ)

- **Biểu thuế 5 bậc rút gọn (Dự thảo Luật Thuế TNCN sửa đổi 2026)**:
  - Bậc 1: Thu nhập tính thuế đến 10 triệu $\rightarrow$ Thuế suất 5% (Trừ nhanh: 0đ)
  - Bậc 2: Trên 10 đến 30 triệu $\rightarrow$ Thuế suất 10% (Trừ nhanh: 500.000đ)
  - Bậc 3: Trên 30 đến 60 triệu $\rightarrow$ Thuế suất 20% (Trừ nhanh: 3.500.000đ)
  - Bậc 4: Trên 60 đến 100 triệu $\rightarrow$ Thuế suất 30% (Trừ nhanh: 9.500.000đ)
  - Bậc 5: Trên 100 triệu $\rightarrow$ Thuế suất 35% (Trừ nhanh: 14.500.000đ)

---

## 4. THUẬT TOÁN QUY ĐỔI 2 CHIỀU GROSS $\leftrightarrow$ NET

Toàn bộ thuật toán được xây dựng bằng `Decimal` trong [`src/lib/tinh-thue/dong-co-quy-tac-thue.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/tinh-thue/dong-co-quy-tac-thue.ts):

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       THUẬT TOÁN QUY ĐỔI 2 CHIỀU                            │
│                                                                             │
│  [GROSS ──> NET]                                                            │
│   Gross ──> Trừ BH (10.5%) ──> Trừ Giảm trừ ──> Tính Thuế ──> Ra NET        │
│                                                                             │
│  [NET ──> GROSS]                                                            │
│   Net ──> Quy đổi Thu nhập quy đổi ──> Tính ngược Thu nhập tính thuế        │
│        ──> Cộng lại Giảm trừ gia cảnh ──> Giải phương trình tìm Gross       │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 4.1. Chi tiết thuật toán Net sang Gross (Quy đổi ngược):
1. **Xác định thu nhập làm căn cứ quy đổi**:
   $$\text{convertedIncome} = \text{netSalary} - \text{totalDeductions}$$
2. **Xác định bậc thuế tương ứng** dựa trên bảng quy đổi thu nhập tính thuế theo Thông tư 111/2013/TT-BTC.
3. **Tính ngược Thu nhập tính thuế (TNTT)**:
   $$\text{taxableIncome} = \frac{\text{convertedIncome} - \text{quickDeduction}}{1 - \text{taxRate}}$$
4. **Giải phương trình tìm Gross**:
   Hệ thống xác định xem mức lương Gross có vượt trần đóng BHXH (46.8tr) hay không:
   - Nếu $\text{Gross} \le 46.8\text{ triệu}$: $\text{Gross} = \frac{\text{taxableIncome} + \text{totalDeductions}}{1 - 0.105}$.
   - Nếu $\text{Gross} > 46.8\text{ triệu}$: Mức bảo hiểm cố định ở mức trần ($46.8\text{tr} \times 9.5\% + \min(\text{Gross}, \text{bhtnCap}) \times 1\%$). Khi đó cộng bù phần cố định để tìm ra Gross chính xác.

---

## 5. ĐỘNG CƠ TỐI ƯU HÓA THUẾ (TAX OPTIMIZATION ENGINE)

Động cơ [`src/lib/tinh-thue/dong-co-toi-uu-thue.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/tinh-thue/dong-co-toi-uu-thue.ts) phân tích cơ cấu chi trả thu nhập và đề xuất các giải pháp hợp pháp theo luật:

### 5.1. Bóc tách các khoản phụ cấp không chịu thuế TNCN theo Thông tư 111:
- **Tiền ăn giữa ca / ăn trưa**: Miễn thuế tối đa **730.000 đ/tháng** (theo Thông tư 26/2016/TT-BLĐTBXH). Phần vượt trên 730k mới phải tính vào thu nhập chịu thuế.
- **Tiền trang phục / đồng phục**: Miễn thuế tối đa **5.000.000 đ/người/năm** (khoảng 416.000 đ/tháng). Nếu công ty cấp bằng hiện vật thì được miễn toàn bộ.
- **Tiền điện thoại & Xăng xe công tác**: Được miễn thuế nếu quy định rõ mức khoán chi trong Quy chế tài chính hoặc Hợp đồng lao động của công ty.
- **Tiền làm thêm giờ ban đêm**: Phần chênh lệch trả cao hơn so với làm ban ngày được miễn thuế TNCN 100%.

### 5.2. Bảng phân tích lợi ích tối ưu hóa:
Giả sử một nhân viên nhận mức lương cứng 30.000.000 đ:
- **Phương án 1 (Không tối ưu)**: Nhận toàn bộ 30tr làm lương cơ bản $\rightarrow$ Thu nhập chịu thuế: 30tr $\rightarrow$ Thuế TNCN phải nộp cao hơn.
- **Phương án 2 (Tối ưu hóa cơ cấu)**: Lương cơ bản 27tr + Phụ cấp ăn trưa 730k + Phụ cấp điện thoại 1.5tr + Trang phục 416k $\rightarrow$ Thu nhập chịu thuế giảm đi 2.646.000 đ $\rightarrow$ Tiết kiệm được từ **396.000 đ đến 529.000 đ tiền thuế mỗi tháng** cho nhân viên mà tổng chi phí doanh nghiệp bỏ ra hoàn toàn không đổi!

---

## 6. THUẾ THU NHẬP VÃNG LAI (10%) CHO HỢP ĐỒNG DỊCH VỤ

Module [`src/app/thue-vang-lai/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/thue-vang-lai/page.tsx) xử lý nghiệp vụ cho lao động thời vụ, cộng tác viên, chuyên gia thuê ngoài:
- **Căn cứ pháp lý**: Điểm i Khoản 1 Điều 25 Thông tư 111/2013/TT-BTC.
- **Quy tắc khấu trừ**: Các tổ chức, cá nhân trả tiền công, tiền thù lao cho cá nhân cư trú không ký HĐLĐ (hoặc ký dưới 3 tháng) có tổng mức trả thu nhập từ **2.000.000 đ/lần trở lên** thì phải khấu trừ thuế theo mức **10%** trên thu nhập trước khi trả cho cá nhân.
- **Quy đổi Net sang Gross vãng lai**:
  $$\text{Gross} = \frac{\text{Net}}{1 - 0.1} = \frac{\text{Net}}{0.9}$$
- **Điều kiện Cam kết mẫu 08/CK-TNCN**: Nếu cá nhân chỉ có duy nhất thu nhập tại một nơi và ước tính tổng thu nhập chịu thuế sau khi trừ gia cảnh chưa đến mức phải nộp thuế thì được làm bản cam kết để tạm thời không bị khấu trừ 10%.
