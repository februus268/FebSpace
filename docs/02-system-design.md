# FebSpace · Thiết kế hệ thống

*Personal Digital Storefront & Automated PayOS Revenue Ledger*

## Kiến trúc đích

```mermaid
flowchart LR
    Browser[Khách hàng và Admin] --> UI[Next.js App Router]
    UI --> API[Spring Boot / Java 21]
    API --> Catalog[Danh mục và tài khoản]
    API --> Checkout[Đơn hàng và thanh toán]
    API --> Library[Thư viện]
    Catalog --> SQL[sqlc / JDBC]
    Checkout --> SQL
    Library --> SQL
    SQL --> DB[(PostgreSQL 19)]
    Flyway --> DB
    API --> Cache[(Redis 7)]
    Checkout -->|Tạo QR| PayOS
    PayOS -->|Webhook ký HMAC| Checkout
    Library -->|Ký URL có hạn| Storage[Kho file riêng]
    Browser -->|GET qua URL đã ký| Storage
```

Spring Boot chạy dưới dạng một ứng dụng. Redis hỗ trợ cache danh mục và giới hạn tần suất. PostgreSQL quyết định quyền tải, trạng thái giao dịch và doanh thu. Next.js dùng TypeScript, Tailwind CSS và shadcn/ui. Bộ điều khiển, dịch vụ PayOS và kho file là các thành phần cần tích hợp ở tầng ứng dụng.

## ERD

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    PRODUCTS ||--o{ ORDERS : contains
    ORDERS ||--o| PAYMENTS : requires
    ORDERS ||--o{ LEDGER_TRANSACTIONS : references
    PAYMENTS o|--o| LEDGER_TRANSACTIONS : credits
    USERS {
        uuid id PK
        varchar email UK
        text password_hash
        varchar full_name
        varchar role
        varchar status
        timestamptz created_at
        timestamptz updated_at
    }
    PRODUCTS {
        uuid id PK
        varchar title
        varchar slug UK
        text description
        varchar category
        bigint price
        text cover_image_url
        text preview_url
        text storage_key
        int download_count
        varchar status
        timestamptz created_at
        timestamptz updated_at
    }
    ORDERS {
        uuid id PK
        varchar order_code UK
        uuid user_id FK
        uuid product_id FK
        bigint amount
        varchar status
        timestamptz expires_at
        timestamptz completed_at
        timestamptz created_at
    }
    PAYMENTS {
        uuid id PK
        uuid order_id FK,UK
        varchar transaction_ref UK
        bigint payos_order_code UK
        bigint amount
        varchar status
        text raw_webhook_payload
        timestamptz paid_at
        timestamptz created_at
    }
    LEDGER_TRANSACTIONS {
        uuid id PK
        uuid payment_id FK,UK
        uuid order_id FK
        varchar entry_type
        bigint amount
        bigint balance_before
        bigint balance_after
        varchar description
        timestamptz created_at
    }
```

Một index duy nhất có điều kiện trên `(user_id, product_id)` bao phủ PENDING và COMPLETED. CANCELLED được giữ để đối soát. Đơn 0 ₫ không có payment. Hai mã đơn có mục đích riêng. `order_code` là chuỗi hiển thị, `payos_order_code` là mã số gửi cổng thanh toán.

## Vòng đời đơn hàng

```mermaid
stateDiagram-v2
    [*] --> COMPLETED : Giá bằng 0
    [*] --> PENDING : Giá dương
    PENDING --> COMPLETED : Webhook hợp lệ trong hạn
    PENDING --> CANCELLED : Hết hạn
    COMPLETED --> [*]
    CANCELLED --> [*]
```

## Ranh giới giao dịch

1. Tạo đơn từ giá sản phẩm đã xuất bản và tài khoản ACTIVE. Nếu giá dương, gọi `CreatePayment` trên cùng kết nối trước khi commit. Chỉ yêu cầu PayOS tạo QR sau commit. Khi gặp lỗi mạng, đối chiếu bằng mã PayOS trước khi thử lại. Nếu đơn đã tồn tại, đọc đơn hiện có.
2. Xác thực webhook bằng [quy tắc chữ ký PayOS](https://payos.vn/docs/tich-hop-webhook/kiem-tra-du-lieu-voi-signature/). Kiểm tra dữ liệu đã ký, mã thành công, VND, mã đơn và số tiền. Dùng `data.reference` làm `transaction_ref`. Lúc tạo payment, trường này còn NULL.
3. Trong một giao dịch READ COMMITTED, khóa đơn trước thanh toán. Chạy `MarkPaymentSucceeded`, `CompleteOrder` và `CreateLedgerEntry` với SALE_REVENUE. Mỗi lệnh phải trả đúng một dòng. Nếu thiếu dòng hoặc lỗi, rollback toàn bộ. Gửi xác nhận sau commit. Với webhook lặp, kiểm tra lại trạng thái, mã tham chiếu, mã đơn và số tiền đã lưu trước khi trả thành công.
4. `CancelExpiredOrders` hủy các đơn quá hạn và đánh dấu thanh toán chờ là FAILED cùng lúc. Đơn đã hoàn tất không thể bị hủy. Lên lịch tác vụ ở tầng ứng dụng.
5. Khi tải tài liệu, backend xác minh người dùng sở hữu đơn COMPLETED chưa hoàn tiền rồi truyền tệp từ bucket R2 riêng tư qua API. Email đính kèm bản gốc và biên nhận PDF. API danh mục không trả khóa lưu trữ hay URL tải tài liệu gốc.

## Sổ cái

Bút toán SALE_REVENUE nhận số tiền dương từ thanh toán SUCCEEDED của đúng đơn COMPLETED. Bút toán REFUND ghi âm toàn bộ khoản bán trước đó sau khi xác nhận hoàn tại cổng. Trường `payment_id` chỉ gắn với khoản bán để duy trì tính duy nhất. Dòng hoàn liên kết qua `order_id` và có index giới hạn một lần hoàn mỗi đơn. Việc hoàn không đổi trạng thái cuối của đơn. Tầng cấp quyền phải loại đơn đã hoàn tiền.

Trigger trước INSERT tuần tự hóa việc tính số dư bằng khóa giao dịch PostgreSQL. Số dư đầu tiên bằng 0. Mỗi dòng sau dùng số dư cuối gần nhất, cộng số tiền có dấu và nhận mốc thời gian tăng dần. Trigger chặn UPDATE, DELETE và TRUNCATE. Khi triển khai, tách tài khoản sở hữu schema khỏi tài khoản ứng dụng và chỉ cấp SELECT, INSERT trên sổ cái cho ứng dụng.

## Triển khai dữ liệu

Flyway sử dụng schema mặc định của PostgreSQL (thường là `public`) trong cơ sở dữ liệu `febspace_db` theo cấu hình mặc định. Bảng lịch sử Flyway là metadata ngoài năm bảng nghiệp vụ. Không áp V1 mới lên lịch sử migration cũ. Việc nhập dữ liệu lịch sử cần quy trình ánh xạ riêng.
