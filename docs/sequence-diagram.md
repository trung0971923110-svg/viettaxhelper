# Biểu đồ Tuần tự (Sequence Diagrams)

Tài liệu này bao gồm các biểu đồ tuần tự cho các chức năng cốt lõi của VietTaxHelper, thể hiện sự tương tác giữa các đối tượng và module trong hệ thống theo thời gian.

## 1. Luồng Tính Gross → Net

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant UI as Giao diện (UI)
    participant Engine as TaxEngine
    participant InsCalc as InsuranceCalc
    participant TaxCalc as TaxBrackets
    
    User->>UI: Nhập Gross, Vùng, Số NPT
    UI->>Engine: Yêu cầu tính toán(Gross, Vùng, NPT)
    
    Engine->>InsCalc: getInsuranceAmount(Gross, Vùng)
    InsCalc-->>Engine: Trả về [BHXH, BHYT, BHTN]
    
    Engine->>Engine: Tổng thu nhập chịu thuế = Gross
    Engine->>Engine: Giảm trừ = Giảm trừ bản thân + (NPT * Mức NPT)
    Engine->>Engine: Thu nhập tính thuế = TNTT - Giảm trừ - Bảo hiểm
    
    alt Thu nhập tính thuế > 0
        Engine->>TaxCalc: calculateTax(Thu nhập tính thuế)
        TaxCalc-->>Engine: Trả về Số tiền thuế TNCN
    else Thu nhập tính thuế <= 0
        Engine->>Engine: Thuế TNCN = 0
    end
    
    Engine->>Engine: Lương Net = Gross - Bảo hiểm - Thuế TNCN
    Engine-->>UI: Trả về Result(Net, Bóc tách chi tiết)
    UI-->>User: Hiển thị biểu đồ và bảng kết quả
```

## 2. Luồng Đăng nhập và Đồng bộ Dữ liệu

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant AuthUI as Giao diện Đăng nhập
    participant Storage as LocalStorage
    participant AuthSupabase as Supabase Auth
    participant DB as Supabase DB
    
    User->>AuthUI: Click "Đăng nhập với Google"
    AuthUI->>AuthSupabase: Request OAuth Authentication
    AuthSupabase-->>AuthUI: Trả về Google Login URL
    AuthUI-->>User: Redirect to Google
    User->>AuthUI: Xác thực thành công tại Google
    AuthUI->>AuthSupabase: Trao đổi OAuth Token
    AuthSupabase-->>AuthUI: Trả về Session & JWT
    
    AuthUI->>DB: Kiểm tra User Profile
    DB-->>AuthUI: User Profile (Tồn tại / Mới)
    
    AuthUI->>Storage: Lấy dữ liệu tạm (Offline data)
    Storage-->>AuthUI: Trả về danh sách dữ liệu (nếu có)
    
    opt Nếu có dữ liệu offline
        AuthUI->>DB: Đồng bộ/Lưu dữ liệu lên Cloud
        DB-->>AuthUI: Trạng thái đồng bộ
        AuthUI->>Storage: Xóa dữ liệu tạm đã đồng bộ
    end
    
    AuthUI-->>User: Cập nhật giao diện Đã đăng nhập
```

## 3. Luồng Tạm ứng lương EWA

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant UI as Giao diện EWA
    participant Engine as EWA_Calculator
    participant DB as Supabase DB
    
    User->>UI: Nhập Lương cơ bản, Số ngày làm, Tạm ứng
    UI->>Engine: Yêu cầu tính hạn mức(Lương CB, Ngày làm)
    Engine->>Engine: Tính Lương thực tế (Pro-rated)
    Engine->>Engine: Trừ dự phòng bảo hiểm/thuế tạm tính
    Engine-->>UI: Trả về Hạn mức an toàn (Max 70%)
    
    UI-->>User: Hiển thị Hạn mức
    User->>UI: Xác nhận ứng tiền (<= Hạn mức)
    
    UI->>DB: Lưu yêu cầu tạm ứng (EwaRecord)
    DB-->>UI: Xác nhận lưu thành công
    UI->>Engine: Tính bảng bù trừ cuối tháng
    Engine-->>UI: Trả về Bảng bù trừ chi tiết
    UI-->>User: Hiển thị thông báo thành công và chi tiết bù trừ
```

## 4. Luồng Tính Dự phóng Thuế Năm

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant UI as Giao diện Dự phóng
    participant Engine as ForecastEngine
    participant DB as Supabase DB
    
    User->>UI: Truy cập công cụ Dự phóng
    UI->>DB: Lấy dữ liệu thu nhập 12 tháng (đã lưu)
    DB-->>UI: Trả về Mảng thu nhập các tháng
    UI-->>User: Hiển thị lưới 12 tháng
    
    User->>UI: Điều chỉnh thu nhập các tháng tương lai
    UI->>Engine: requestForecast(IncomeData[1..12])
    
    loop Từng tháng (1..12)
        Engine->>Engine: Tính lương Net, Bảo hiểm, Thuế từng tháng
    end
    
    Engine->>Engine: Tổng hợp thu nhập cả năm
    Engine->>Engine: Tính quyết toán thuế cuối năm
    Engine->>Engine: So sánh Tổng Thuế Đã Nộp vs Thuế Quyết Toán
    
    Engine-->>UI: Trả về Báo cáo dự phóng & Cảnh báo (Thừa/Thiếu)
    UI-->>User: Hiển thị Biểu đồ và Kết luận
```
