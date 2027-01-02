# FebSpace · Đặc tả API v1

*Personal Digital Storefront & Automated PayOS Revenue Ledger*

Đây là hợp đồng triển khai cho ứng dụng. Tiền là số nguyên VNĐ, thời gian ISO 8601 có múi giờ, ID là UUID. Đường dẫn dưới đây có tiền tố `/api/v1`. Gửi JSON và `Authorization: Bearer <token>` cho các route yêu cầu đăng nhập. Phân trang theo `limit` mặc định 20, tối đa 100 và `offset` mặc định 0.

Các API nghiệp vụ chỉ nhận yêu cầu từ máy chủ Next.js có header `X-FebSpace-Key` hợp lệ. Thiếu hoặc sai khóa sẽ trả 404, kể cả khi có JWT. “Công khai” trong bảng nghĩa là khách chưa đăng nhập có thể dùng qua giao diện. Chỉ các bước chuyển hướng OAuth Google/GitHub và POST webhook PayOS có kiểm tra chữ ký được miễn khóa này.

## Tài khoản và danh mục

| Phương thức và đường dẫn | Quyền | Hành vi |
| --- | --- | --- |
| POST /auth/register | Công khai | Nhận email, password, fullName. Trả 200 với data null. Chỉ tạo tài khoản sau khi xác minh email và mật khẩu trong 20 phút |
| GET /auth/oauth/start/{provider} | Công khai | Nhận challenge, chuyển hướng đến Google hoặc GitHub |
| POST /auth/oauth/exchange | Công khai | Đổi code dùng một lần và verifier lấy accessToken trong vòng 60 giây |
| POST /auth/login | Công khai | Nhận email và password. Trả 200 cùng accessToken |
| GET /users/me | Đăng nhập | Lấy tài khoản đang hoạt động theo JWT. Trả id, fullName, email, role, provider và createdAt |
| GET /products | Công khai | Tài liệu PUBLISHED. Hỗ trợ limit, offset, q, category, price (free/paid), sort (newest/popular/low/high) và ids (tối đa 100 UUID cách nhau bằng dấu phẩy) |
| GET /products/{slug} | Công khai | Chi tiết công khai hoặc 404 |
| GET /admin/products | ADMIN | Danh sách tài liệu gồm cả bản nháp và tài liệu lưu trữ |
| POST /admin/documents | ADMIN | Multipart tạo hoặc cập nhật theo id, tệp PDF, ZIP hoặc FIG tối đa 25 MB |
| POST /admin/products | ADMIN | Tạo tài liệu, trả 201 và ID |
| PUT /admin/products/{id} | ADMIN | Cập nhật thông tin, giá, khóa kho và trạng thái |
| GET /admin/products/{id} | ADMIN | Xem thông tin nội bộ kể cả bản nháp |

Ví dụ dữ liệu quản trị khi xuất bản sản phẩm miễn phí

```json
{
  "title": "Bộ đề cương SQL",
  "slug": "de-cuong-sql",
  "description": "Bài tập ôn tập có lời giải",
  "category": "ACADEMIC",
  "price": 0,
  "coverImageUrl": "https://cdn.example.org/sql.webp",
  "previewUrl": "https://cdn.example.org/sql-preview-1.webp",
  "previewUrls": [
    "https://cdn.example.org/sql-preview-1.webp",
    "https://cdn.example.org/sql-preview-2.webp"
  ],
  "storageKey": "private/sql-v1.pdf",
  "status": "PUBLISHED"
}
```

Preview công khai nhận một PDF hoặc tối đa năm ảnh. `previewUrl` tiếp tục là phần tử đầu tiên để tương thích; `previewUrls` chứa toàn bộ ảnh. Ảnh tải lên được chuyển sang WebP trước khi lưu vào R2. Các loại hợp lệ gồm TECH, ACADEMIC, TEMPLATE, CAREER. Trạng thái gồm DRAFT, PUBLISHED, ARCHIVED. Không trả storageKey trong phản hồi công khai. Kiểm tra quyền ADMIN ở máy chủ.

## Đơn hàng và thư viện

| Phương thức và đường dẫn | Quyền | Hành vi |
| --- | --- | --- |
| POST /orders | CUSTOMER | Nhận duy nhất productId. Trả 201 khi tạo mới hoặc 200 khi tiếp tục đơn còn hiệu lực |
| GET /orders | CUSTOMER | Đơn của người đăng nhập, mới nhất trước. Có tên tài liệu hiện tại (productTitle) và cờ hoàn tiền (refunded). Hỗ trợ limit và offset |
| GET /orders/track/{code} | CUSTOMER | Tra cứu mã FS-XXXXXXXX của chính người đăng nhập. Trả thời điểm tạo, thanh toán, hoàn thành và gửi email nếu có. Trả 404 nếu không tìm thấy hoặc thuộc tài khoản khác |
| GET /orders/{id} | Chủ đơn | Trả trạng thái hiện tại và thời hạn để client kiểm tra sau khi quét QR |
| GET /orders/product/{productId} | CUSTOMER | Đơn chờ hoặc đã hoàn thành của người đăng nhập, trả null nếu chưa có |
| GET /orders/payment/{code} | Chủ đơn | Tra cứu đơn bằng orderCode của PayOS sau khi quay về |
| GET /orders/{id}/download | Chủ sở hữu | Trả tệp đính kèm, Cache-Control no-store |

Ví dụ phản hồi khi nhận miễn phí

```json
{
  "id": "0b666644-4ce7-4610-b10e-a1b125c56201",
  "orderCode": "FS0001",
  "status": "COMPLETED",
  "amount": 0,
  "payment": null
}
```

Ví dụ phản hồi khi mua tài liệu trả phí

```json
{
  "id": "57198668-a29b-40a4-a049-dc4d5346200d",
  "orderCode": "FS0002",
  "amount": 59000,
  "status": "PENDING",
  "expiresAt": "2026-12-29T15:15:00Z",
  "payment": {
    "status": "PENDING",
    "payosOrderCode": 260001,
    "checkoutUrl": "https://pay.example.org/link",
    "qrCode": "<chuỗi QR do PayOS trả về>"
  }
}
```

Bỏ qua mọi giá do client cung cấp. Khi đơn đã hoàn tất, hiển thị nút tải thay cho QR. Máy chủ xác thực quyền khi tải từng tệp. Từ chối tài khoản bị khóa, đơn của người khác, đơn chưa hoàn tất hoặc đã hoàn tiền.

## PayOS và đối soát

**POST /payments/webhook** nhận payload gốc của PayOS, gồm code, success, data và signature. Không yêu cầu token người dùng. Xác thực HMAC-SHA256 theo [hướng dẫn PayOS](https://payos.vn/docs/tich-hop-webhook/kiem-tra-du-lieu-voi-signature/) với checksum key phía server. Chỉ chấp nhận thanh toán thành công với data.code bằng `00`, data.currency bằng `VND` và data.amount khớp đơn của data.orderCode.

Dùng data.reference duy nhất để chống xử lý lặp. Lưu payload gốc dạng TEXT khi xác nhận. Không công khai payload hoặc khóa bí mật. Trả 200 sau khi commit hoặc khi xác nhận được sự kiện trùng khớp. Chuyển khoản đến muộn hay tham chiếu xung đột cần đối soát. Không mở khóa bằng redirect.

| Phương thức và đường dẫn | Quyền | Kết quả |
| --- | --- | --- |
| GET /admin/orders | ADMIN | Đơn, tài liệu, khách hàng, trạng thái, mã PayOS và mã giao dịch |
| GET /admin/customers | ADMIN | Danh sách khách hàng và số đơn |
| GET /admin/revenue | ADMIN | Doanh thu từng ngày và tài liệu bán chạy theo month dạng YYYY-MM, múi giờ Việt Nam |
| GET /admin/ledger | ADMIN | Danh sách bút toán có dấu, mã đơn, số dư đầu và cuối, mô tả và thời gian |
| GET /admin/ledger/balance | ADMIN | Tổng doanh thu ròng hiện tại, mặc định 0 |

## Quy ước lỗi

Lỗi có dạng `{"code":"ORDER_EXPIRED","message":"Đơn hàng đã hết hạn"}`. Dùng 400 cho dữ liệu không hợp lệ, 401 cho xác thực hoặc chữ ký sai, 403 cho thiếu quyền, 404 cho tài nguyên không hiển thị, 409 cho trạng thái xung đột hoặc lệch tiền và 503 cho lỗi cổng tạm thời. Không trả lỗi SQL nội bộ.

## Phase 3 · API cửa hàng

Các đường dẫn dùng tiền tố và khóa máy chủ ở đầu tài liệu. `{id}` là UUID tài liệu. Dữ liệu nằm trong `data`.

| Phương thức và đường dẫn | Quyền | Hành vi |
| --- | --- | --- |
| GET /me/wishlist | CUSTOMER | Danh sách yêu thích phân trang, mới thêm trước |
| PUT hoặc DELETE /me/wishlist/{id} | CUSTOMER | Lưu hoặc bỏ lưu, không tạo bản trùng |
| PUT /me/recent/{id} | CUSTOMER | Ghi nhận lượt xem, đưa tài liệu lên đầu, tối đa 20 mục mỗi người |
| GET hoặc DELETE /me/recent | CUSTOMER | Xem hoặc xóa lịch sử của mình |
| PUT /me/reviews/{id} | CUSTOMER | Tạo hoặc sửa đánh giá của chủ đơn hoàn tất chưa hoàn tiền. Nhận `rating` từ 1 đến 5 và `body` dạng văn bản thuần, tối đa 1.500 ký tự |
| DELETE /me/reviews/{id} | CUSTOMER | Xóa đánh giá của mình |
| GET /products/{id}/reviews | Công khai | `reviewCount`, `ratingValue` và `items` phân trang, ẩn thông tin người mua |
| GET /products/{id}/related | Công khai | Tài liệu cùng nhóm, xếp theo lượt tải rồi ngày tạo, mặc định 4, tối đa 100 |
| GET /products/{id}/seo | Công khai | `canonical`, `title`, `description` và `jsonLd` cho trang chi tiết |
| GET /products/seo/index | Công khai | URL, slug và thời điểm cập nhật các tài liệu đã xuất bản, tối đa 100 mỗi trang |
| POST /admin/vouchers | ADMIN | Nhận `code` dài 3–32 ký tự A–Z, 0–9, dấu gạch ngang hoặc gạch dưới, `percentOff` từ 1 đến 99, `maxUses` nguyên dương và `expiresAt` ISO 8601 trong tương lai |
| GET /admin/vouchers | ADMIN | Liệt kê mã và số lượt giữ chỗ, đã dùng |
| DELETE /admin/vouchers/{code} | ADMIN | Ngừng nhận mã cho đơn mới, giữ lịch sử |
| POST /me/vouchers/preview | CUSTOMER | Nhận `productId` và `code`. Trả giá gốc và giá sau giảm. Xem trước không giữ lượt |
| POST /orders | CUSTOMER | Có thể thêm `voucherCode` bên cạnh `productId` khi tạo đơn. Backend tính tiền, trả chi tiết giảm giá trong `voucher` |
| GET /admin/analytics?days=30 | ADMIN | Thống kê 1–365 ngày. Đơn theo ngày tạo, doanh thu ròng theo bút toán, giảm giá theo đơn hoàn tất. Yêu thích, đánh giá và tài liệu xuất bản là số hiện tại |

Mỗi đơn trả phí dùng tối đa một mã. Số tiền giảm làm tròn xuống đến đồng. Đơn chờ thanh toán giữ một lượt đến khi bị hủy hoặc hoàn tất. Đơn hoàn tất tiêu thụ lượt kể cả khi hoàn tiền. Tiếp tục đơn cũ giữ nguyên mã. Đổi mã trên đơn chờ thanh toán trả 409. Thanh toán dùng số tiền do máy chủ tính.

Frontend cần ghi lịch sử khi người dùng thực sự mở tài liệu để tránh tính các lần tải trước. Khi nối SEO, dùng URL từ origin của `OAUTH2_REDIRECT_URI`, xuất metadata và JSON-LD đã escape an toàn trong HTML, tạo sitemap và robots trên tên miền frontend. Không công khai khóa dịch vụ hoặc trỏ bot tới máy chủ API.
