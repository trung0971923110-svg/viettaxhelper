# Biểu đồ Use Case (Use Case Diagram)

Dưới đây là biểu đồ Use Case của hệ thống VietTaxHelper, thể hiện sự tương tác giữa các tác nhân (Khách vãng lai, Người dùng đăng ký, Hệ thống) và các chức năng chính của ứng dụng.

```mermaid
graph LR
    %% Actors
    Guest(Khách vãng lai)
    User(Người dùng đăng ký)
    System(Hệ thống)

    %% Modules
    subgraph Gross/Net Calculator [1. Gross ⇄ Net Calculator]
        UC1[Tính lương Gross → Net]
        UC2[Tính lương Net → Gross]
        UC3[Xem bảng bóc tách thuế/BH]
    end

    subgraph Tax Forecasting [2. Dự phóng thuế năm]
        UC4[Nhập thu nhập hàng tháng]
        UC5[Xem biểu đồ lũy kế]
        UC6[Cảnh báo thuế thừa/thiếu]
    end

    subgraph Tax Optimization [3. Tối ưu thuế]
        UC7[Xem gợi ý tối ưu]
        UC8[Mô phỏng tiết kiệm]
        UC9[Xem checklist đăng ký NPT]
    end

    subgraph EWA [4. Ứng lương linh hoạt - EWA]
        UC10[Tính hạn mức tạm ứng]
        UC11[Theo dõi ngày công]
        UC12[Xem bảng bù trừ]
    end

    subgraph Income Journal [5. Nhật ký thu nhập]
        UC13[Lưu nhật ký thu nhập]
        UC14[Xuất báo cáo]
    end

    subgraph System Functions [6. Hệ thống]
        UC15[Xác thực Google OAuth]
        UC16[Mã hóa dữ liệu]
        UC17[Đồng bộ Supabase]
    end

    %% Relationships - Guest
    Guest --> UC1
    Guest --> UC2
    Guest --> UC3
    Guest --> UC10

    %% Relationships - User
    Guest <|-- User
    User --> UC4
    User --> UC5
    User --> UC6
    User --> UC7
    User --> UC8
    User --> UC9
    User --> UC11
    User --> UC12
    User --> UC13
    User --> UC14
    User --> UC15

    %% Relationships - System
    System --> UC6
    System --> UC7
    System --> UC15
    System --> UC16
    System --> UC17
    
    UC15 -.-> |include| UC16
    UC15 -.-> |include| UC17
```
