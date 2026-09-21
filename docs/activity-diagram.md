# Biểu đồ Hoạt động (Activity Diagrams)

Tài liệu này bao gồm các biểu đồ hoạt động thể hiện luồng quy trình của các chức năng chính trong hệ thống VietTaxHelper.

## 1. Quy trình tính Gross → Net

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[/Người dùng nhập Lương Gross, Vùng, Số người phụ thuộc/]
    B --> C{Xác thực dữ liệu nhập?}
    C -- Không hợp lệ --> B
    C -- Hợp lệ --> D[Tính Mức đóng Bảo hiểm xã hội, Y tế, Thất nghiệp]
    D --> E[Tính Tổng thu nhập chịu thuế]
    E --> F[Tính Các khoản giảm trừ: Bản thân, Người phụ thuộc]
    F --> G[Tính Thu nhập tính thuế]
    G --> H{Thu nhập tính thuế > 0?}
    H -- Không --> I[Thuế TNCN = 0]
    H -- Có --> J[Tính Thuế TNCN theo biểu thuế lũy tiến từng phần]
    J --> I
    I --> K[Tính Lương Net = Lương Gross - Bảo hiểm - Thuế TNCN]
    K --> L[/Hiển thị Bảng bóc tách kết quả cho người dùng/]
    L --> M([Kết thúc])
```

## 2. Quy trình dự phóng thuế năm

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Hệ thống lấy dữ liệu thu nhập các tháng đã qua]
    B --> C[/Người dùng nhập ước tính thu nhập các tháng còn lại/]
    C --> D[Tính tổng thu nhập cả năm]
    D --> E[Tính tổng các khoản giảm trừ cả năm]
    E --> F[Tính Thuế TNCN ước tính cả năm]
    F --> G[Tính tổng số thuế đã tạm nộp các tháng]
    G --> H{Thuế ước tính cả năm - Thuế đã nộp}
    H -- > 0 (Thiếu) --> I[Cảnh báo số thuế phải nộp thêm cuối năm]
    H -- < 0 (Thừa) --> J[Cảnh báo số thuế được hoàn trả cuối năm]
    H -- = 0 --> K[Thông báo số thuế cân bằng]
    I --> L[/Hiển thị biểu đồ lũy kế và báo cáo/]
    J --> L
    K --> L
    L --> M([Kết thúc])
```

## 3. Quy trình tạm ứng lương (EWA)

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[/Người dùng chọn chức năng EWA/]
    B --> C[/Nhập Lương cơ bản, Số ngày công tiêu chuẩn, Số ngày đã làm/]
    C --> D[Tính Lương thực tế đến hiện tại]
    D --> E[Tính các khoản trích lập tỷ lệ tương ứng]
    E --> F[Tính Lương Net thực tế đến thời điểm hiện tại]
    F --> G[Tính Hạn mức tạm ứng an toàn tối đa 70-80% Lương Net thực tế]
    G --> H[/Người dùng nhập Số tiền muốn tạm ứng/]
    H --> I{Số tiền <= Hạn mức?}
    I -- Không --> J[/Cảnh báo vượt quá hạn mức, yêu cầu nhập lại/]
    J --> H
    I -- Có --> K[Xác nhận tạm ứng]
    K --> L[Tạo Bảng bù trừ lương cuối tháng]
    L --> M([Kết thúc])
```

## 4. Quy trình đăng nhập và lưu dữ liệu

```mermaid
flowchart TD
    A([Bắt đầu]) --> B{Người dùng đã đăng nhập?}
    
    %% Guest Flow
    B -- Khách vãng lai --> C[Người dùng nhập dữ liệu]
    C --> D[Hệ thống xử lý tính toán]
    D --> E[Lưu kết quả vào LocalStorage trình duyệt]
    E --> F([Kết thúc])
    
    %% Auth Flow
    B -- Người dùng đăng ký --> G[/Chọn Đăng nhập Google OAuth/]
    G --> H[Chuyển hướng xác thực Google]
    H --> I{Xác thực thành công?}
    I -- Không --> J[/Hiển thị thông báo lỗi/]
    J --> G
    
    I -- Có --> K[Kiểm tra User trong Supabase DB]
    K --> L{Tồn tại?}
    L -- Không --> M[Tạo bản ghi User mới trong Database]
    M --> N
    L -- Có --> N[Lấy Token và Cấp quyền truy cập]
    N --> O[Đồng bộ dữ liệu từ LocalStorage lên Cloud nếu có]
    O --> P[Lưu dữ liệu mới vào Supabase DB qua API]
    P --> F
```
