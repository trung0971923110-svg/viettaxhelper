# TÀI LIỆU CHI TIẾT: MODULE BẢNG LƯƠNG (PAYROLL MODULE)
**Hệ thống**: VietTaxHelper & ERP Enterprise  
**Thư mục lưu trữ**: `docs/noi-bo/module-bang-luong.md`  
**Phiên bản**: 2.0.0  
**Ngày cập nhật**: 20/10/2026  

---

## 1. GIỚI THIỆU & MỤC TIÊU NGHIỆP VỤ

Module Bảng lương là trung tâm tính toán và xử lý tài chính của hệ thống VietTaxHelper & ERP Enterprise. Module này tự động hóa toàn bộ quy trình từ khâu thu thập dữ liệu chấm công thực tế, tính toán lương thời gian, làm thêm giờ (OT), phụ cấp lương, các khoản trích nộp bảo hiểm bắt buộc, thuế Thu nhập cá nhân (TNCN) lũy tiến từng phần, khấu trừ tạm ứng lương (EWA) cho đến khi ra số tiền **Thực lĩnh (Final Take-Home Pay)** và phát hành phiếu lương cho người lao động.

### Mục tiêu cốt lõi:
- **Chính xác tuyệt đối**: Loại bỏ 100% sai số làm tròn số thực dấu phẩy động bằng thư viện `decimal.js`.
- **Tuân thủ pháp luật Việt Nam**: Cập nhật đầy đủ Luật Lao động 2019, Luật BHXH 2024, Luật Việc làm, Nghị quyết 954/2020/UBTVQH14 và Dự thảo cải cách Luật Thuế TNCN 2026.
- **Tự động hóa liên thông**: Kết nối trực tiếp với Module Chấm công và Module Tạm ứng lương EWA, không cần nhập liệu thủ công giữa các khâu.
- **Minh bạch tài chính**: Xuất bảng kê lương tổng hợp sang Excel chuẩn kế toán (`exceljs`) và gửi phiếu lương điện tử chi tiết qua Email cho từng nhân viên.

---

## 2. KIẾN TRÚC MÃ NGUỒN & CÁC THÀNH PHẦN LIÊN QUAN

### 2.1. File mã nguồn tính toán & API:
- **Động cơ tính toán hàng loạt**: [`src/lib/tinh-thue/dong-co-bang-luong-hang-loat.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/tinh-thue/dong-co-bang-luong-hang-loat.ts)
- **Động cơ quy tắc thuế & lương**: [`src/lib/tinh-thue/dong-co-quy-tac-thue.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/tinh-thue/dong-co-quy-tac-thue.ts)
- **Hằng số & Cấu hình thuế/BH**: [`src/lib/tinh-thue/hang-so-thue.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/tinh-thue/hang-so-thue.ts)
- **Xử lý phụ cấp**: [`src/lib/tinh-thue/tinh-phu-cap.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/tinh-thue/tinh-phu-cap.ts)
- **API Tạo bảng lương từ Chấm công**: [`src/app/api/bang-luong/tao-tu-cham-cong/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/bang-luong/tao-tu-cham-cong/route.ts)
- **API CRUD & Lịch sử Bảng lương**: [`src/app/api/bang-luong/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/bang-luong/route.ts)
- **API Chi trả & Gửi email**: [`src/app/api/bang-luong/chi-tra/route.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/api/bang-luong/chi-tra/route.ts)
- **Dịch vụ gửi Email phiếu lương**: [`src/lib/dich-vu/dich-vu-email.ts`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/lib/dich-vu/dich-vu-email.ts)

### 2.2. Giao diện người dùng (UI):
- **Trang Bảng lương hàng loạt**: [`src/app/bang-luong-hang-loat/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/bang-luong-hang-loat/page.tsx)
- **Trang Chi tiết Lương & Phiếu lương**: [`src/app/payroll/page.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/app/payroll/page.tsx)
- **Lịch sử lương thời gian thực**: [`src/components/dung-chung/lich-su-luong-thoi-gian-thuc.tsx`](file:///c:/Users/Admin/Desktop/viettaxhelper.website/src/components/dung-chung/lich-su-luong-thoi-gian-thuc.tsx)

---

## 3. CẤU TRÚC DỮ LIỆU CSDL SQL SERVER 2019

Bảng **`bang_luong`** trong CSDL `Viettaxhelper` chịu trách nhiệm lưu trữ lịch sử các bản ghi lương:

```sql
CREATE TABLE bang_luong (
    id NVARCHAR(50) PRIMARY KEY,
    user_id NVARCHAR(50) NULL,
    calculation_direction NVARCHAR(20) DEFAULT 'gross-to-net',
    gross_salary DECIMAL(18, 2) NOT NULL,
    net_salary DECIMAL(18, 2) NOT NULL,
    insurance_amount DECIMAL(18, 2) NOT NULL,
    tax_amount DECIMAL(18, 2) NOT NULL,
    dependents INT DEFAULT 0,
    region NVARCHAR(10) DEFAULT 'I',
    period NVARCHAR(20) DEFAULT 'H1_2026',
    note NVARCHAR(500) NULL,
    created_at DATETIME DEFAULT GETDATE()
);

-- Chỉ mục tối ưu truy vấn theo nhân viên và thời gian
CREATE INDEX idx_bang_luong_user_id ON bang_luong(user_id);
CREATE INDEX idx_bang_luong_created_at ON bang_luong(created_at DESC);
```

---

## 4. THUẬT TOÁN & CÔNG THỨC TÍNH TOÁN CHI TIẾT

Toàn bộ quy trình tính lương được thực thi tuần tự qua 7 bước bằng `Decimal`:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       QUY TRÌNH TÍNH LƯƠNG 7 BƯỚC                           │
│                                                                             │
│  [1. Ngày công & Đơn giá giờ]  ──>  hourlyRate = baseSalary / (stdDays * 8) │
│                                                                             │
│  [2. Bóc tách Overtime (OT)]    ──>  Ngày thường (150%), Nghỉ (200%), Lễ (300%)│
│                                      (Phân tách phần chịu thuế vs miễn thuế)│
│                                                                             │
│  [3. Tổng thu nhập Gross]      ──>  Gross = Lương công + Phụ cấp + Tổng OT  │
│                                                                             │
│  [4. Bảo hiểm bắt buộc]        ──>  BHXH (8%), BHYT (1.5%), BHTN (1%)       │
│                                      (Áp trần 46.8tr và trần lương vùng)     │
│                                                                             │
│  [5. Giảm trừ gia cảnh]        ──>  Bản thân (11tr/15.5tr) + NPT (4.4tr/6.2tr)│
│                                                                             │
│  [6. Thuế TNCN lũy tiến]       ──>  Biểu 7 bậc hiện hành hoặc 5 bậc dự thảo │
│                                                                             │
│  [7. Lương NET & THỰC LĨNH]    ──>  NET = Gross - BH - Thuế                 │
│                                      THỰC LĨNH = NET - Khấu trừ Tạm ứng EWA │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Bước 1: Tính toán ngày công và đơn giá lương giờ
- Số ngày công chuẩn trong tháng: `standardWorkDays` (thường là 26 ngày).
- Tổng số giờ làm việc chuẩn: `standardWorkHours = standardWorkDays * 8`.
- Đơn giá lương 1 giờ:
  $$\text{hourlyRate} = \frac{\text{baseSalary}}{\text{standardWorkDays} \times 8}$$

### Bước 2: Bóc tách làm thêm giờ (OT) và phần miễn thuế TNCN
Theo Điều 98 Bộ luật Lao động và Điều 9 Thông tư 111/2013/TT-BTC, phần tiền lương làm thêm giờ cao hơn tiền lương làm việc ban ngày được **miễn thuế TNCN**:
- **OT Ngày thường (150%)**:
  - Tiền trả NLĐ: $\text{otNormalHours} \times \text{hourlyRate} \times 1.5$
  - Phần chịu thuế (100%): $\text{otNormalHours} \times \text{hourlyRate} \times 1.0$
  - Phần miễn thuế (50%): $\text{otNormalHours} \times \text{hourlyRate} \times 0.5$
- **OT Ngày nghỉ cuối tuần (200%)**:
  - Tiền trả NLĐ: $\text{otWeekendHours} \times \text{hourlyRate} \times 2.0$
  - Phần chịu thuế (100%): $\text{otWeekendHours} \times \text{hourlyRate} \times 1.0$
  - Phần miễn thuế (100%): $\text{otWeekendHours} \times \text{hourlyRate} \times 1.0$
- **OT Ngày nghỉ lễ, Tết (300%)**:
  - Tiền trả NLĐ: $\text{otHolidayHours} \times \text{hourlyRate} \times 3.0$
  - Phần chịu thuế (100%): $\text{otHolidayHours} \times \text{hourlyRate} \times 1.0$
  - Phần miễn thuế (200%): $\text{otHolidayHours} \times \text{hourlyRate} \times 2.0$

### Bước 3: Tính tổng thu nhập Gross
$$\text{grossSalary} = \text{baseSalary} + \text{taxableAllowances} + \text{nonTaxableAllowances} + \text{totalOTAmount}$$

### Bước 4: Bảo hiểm bắt buộc và các mức trần
1. **Trần đóng BHXH & BHYT**: Tối đa 20 lần mức lương cơ sở.
   - Hiện hành: $2.340.000đ \times 20 = \mathbf{46.800.000đ}$
   - Căn cứ đóng: $\text{baseForBhxhBhyt} = \min(\text{insuranceBase}, 46.800.000đ)$
2. **Trần đóng BHTN**: Tối đa 20 lần mức lương tối thiểu vùng theo địa bàn doanh nghiệp.
   - Vùng I: $5.310.000đ \times 20 = \mathbf{106.200.000đ}$
   - Vùng II: $4.730.000đ \times 20 = \mathbf{94.600.000đ}$
   - Vùng III: $4.140.000đ \times 20 = \mathbf{82.800.000đ}$
   - Vùng IV: $3.700.000đ \times 20 = \mathbf{74.000.000đ}$
3. **Phần trích nộp**:
   - **Người lao động đóng (10.5%)**:
     $$\text{totalInsuranceEmployee} = (\text{baseForBhxhBhyt} \times 8\%) + (\text{baseForBhxhBhyt} \times 1.5\%) + (\text{baseForBhtn} \times 1\%)$$
   - **Doanh nghiệp đóng (21.5% - 22%)**:
     $$\text{totalInsuranceEmployer} = (\text{baseForBhxhBhyt} \times 17.5\%) + (\text{baseForBhxhBhyt} \times 3\%) + (\text{baseForBhtn} \times 1\%) + (\text{baseForBhxhBhyt} \times 0.5\%)$$

### Bước 5: Giảm trừ gia cảnh
- **Thu nhập chịu thuế**:
  $$\text{taxableIncome} = \max(0, \text{grossSalary} - (\text{nonTaxableAllowances} + \text{otExemptAmount}))$$
- **Tổng mức giảm trừ**:
  $$\text{totalDeductions} = \text{personalDeduction} + (\text{dependentsCount} \times \text{dependentDeduction})$$
  *(Hiện hành: 11.000.000đ cho bản thân + 4.400.000đ/người phụ thuộc)*
- **Thu nhập tính thuế**:
  $$\text{assessableIncome} = \max(0, \text{taxableIncome} - \text{totalInsuranceEmployee} - \text{totalDeductions})$$

### Bước 6: Áp biểu thuế lũy tiến từng phần
Thuế TNCN được tính lũy tiến theo từng bậc thu nhập tính thuế:
- Bậc 1 (đến 5 triệu): 5%
- Bậc 2 (trên 5 đến 10 triệu): 10%
- Bậc 3 (trên 10 đến 18 triệu): 15%
- Bậc 4 (trên 18 đến 32 triệu): 20%
- Bậc 5 (trên 32 đến 52 triệu): 25%
- Bậc 6 (trên 52 đến 80 triệu): 30%
- Bậc 7 (trên 80 triệu): 35%

### Bước 7: Tính Lương NET và Số tiền Thực lĩnh cuối cùng
$$\text{netSalary} = \text{grossSalary} - \text{totalInsuranceEmployee} - \text{pitAmount}$$
$$\mathbf{finalTakeHome} = \max(0, \text{netSalary} - \text{advanceAmount})$$

---

## 5. VÍ DỤ TÍNH TOÁN MINH HỌA THỰC TẾ

**Thông tin nhân viên NV004 (Kỹ sư phần mềm)**:
- Lương cơ bản: 30.000.000 đ
- Phụ cấp ăn trưa miễn thuế: 730.000 đ
- Phụ cấp trách nhiệm chịu thuế: 2.000.000 đ
- Người phụ thuộc: 1 người (4.400.000 đ)
- Địa bàn: Vùng I (Hà Nội/TP.HCM)
- Làm thêm giờ: 10 giờ ngày thường (150%)
- Đã nhận tạm ứng EWA trong tháng: 3.000.000 đ

**Các bước tính toán chi tiết**:
1. Đơn giá giờ: $30.000.000 / (26 \times 8) = 144.230,77\text{ đ/h}$.
2. Tiền OT 10 giờ:
   - Tổng tiền OT: $10 \times 144.230,77 \times 1.5 = 2.163.462\text{ đ}$.
   - Chịu thuế (100%): $1.442.308\text{ đ}$.
   - Miễn thuế (50%): $721.154\text{ đ}$.
3. Thu nhập Gross:
   $$\text{Gross} = 30.000.000 + 730.000 + 2.000.000 + 2.163.462 = \mathbf{34.893.462\text{ đ}}$$
4. Bảo hiểm NLĐ (10.5% trên lương 30tr < trần 46.8tr):
   - BHXH (8%): 2.400.000 đ
   - BHYT (1.5%): 450.000 đ
   - BHTN (1%): 300.000 đ
   - Tổng BH: $\mathbf{3.150.000\text{ đ}}$.
5. Giảm trừ và Thu nhập tính thuế:
   - Thu nhập chịu thuế: $34.893.462 - (730.000 + 721.154) = 33.442.308\text{ đ}$.
   - Giảm trừ gia cảnh: $11.000.000 + 4.400.000 = 15.400.000\text{ đ}$.
   - Thu nhập tính thuế: $33.442.308 - 3.150.000 - 15.400.000 = \mathbf{14.892.308\text{ đ}}$.
6. Thuế TNCN lũy tiến:
   - Bậc 1 (5tr × 5%): 250.000 đ
   - Bậc 2 (5tr × 10%): 500.000 đ
   - Bậc 3 (4.892.308 × 15%): 733.846 đ
   - Tổng thuế TNCN: $\mathbf{1.483.846\text{ đ}}$.
7. Lương NET & Thực lĩnh:
   - Lương NET: $34.893.462 - 3.150.000 - 1.483.846 = \mathbf{30.259.616\text{ đ}}$.
   - **THỰC LĨNH CHUYỂN KHOẢN**: $30.259.616 - 3.000.000\text{ (EWA)} = \mathbf{27.259.616\text{ đ}}$.

---

## 6. PHÂN QUYỀN & BẢO MẬT TRUY CẬP

- **Kế toán (`ACCOUNTANT`) / Admin (`ADMIN / SUPER_ADMIN`)**:
  - Được quyền kích hoạt tính toán lương hàng loạt từ dữ liệu chấm công.
  - Xem danh sách bảng lương toàn thể công ty, chỉnh sửa điều chỉnh phụ cấp/thưởng.
  - Bấm nút "Phê duyệt & Giải ngân chi trả" và xuất file Excel kế toán.
- **Nhân viên (`EMPLOYEE`)**:
  - Server-side check chặn hoàn toàn việc xem bảng lương của người khác (IDOR protection).
  - Nhân viên chỉ được xem và tải về **Phiếu lương cá nhân** của chính mình thông qua giao diện Mobile hoặc Web.
