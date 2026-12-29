# FebSpace frontend

Chạy với Node.js 22 và npm trong thư mục `frontend`.

```sh
npm ci
npm run dev
```

Mở http://localhost:3000. Dùng `npm run typecheck` để kiểm tra kiểu, `npm run build` và `npm start` để chạy bản production. Next.js dùng Webpack để tương thích với môi trường phát triển hạn chế cổng nội bộ.

## Cấu trúc

Một ứng dụng Next.js App Router, một quy trình build và triển khai. Các route trong `src/app` ghép layout với màn hình do module nghiệp vụ quản lý.

| Module | Phạm vi |
| --- | --- |
| catalog | Trang chủ, /shop, /product?id=0, dữ liệu sản phẩm và định dạng giá |
| cart | Trạng thái giỏ hàng qua CartProvider và useCart |
| account | /account, tra cứu đơn, thư viện và Addresses dùng chung với checkout |
| checkout | /checkout cho giỏ hàng hoặc /checkout?buy=0 cho một sản phẩm |
| content | /about và /policies |

Các module chỉ sử dụng hợp đồng dữ liệu hoặc thành phần được xuất từ module khác. Đặt thành phần chung không phụ thuộc nghiệp vụ trong `src/shared`. Bìa và minh họa trong `public/art` được tách từ SVG thiết kế.

## Dữ liệu mẫu

- Giá USD, thống kê, đồng hồ đếm ngược và danh mục trong `src/modules/catalog/data.ts` phục vụ giao diện mẫu. Khi tích hợp backend, lấy giá VND và trạng thái đơn từ máy chủ.
- Mặc định có hai sản phẩm trong giỏ. Giỏ lưu trong localStorage, địa chỉ lưu trong sessionStorage. Chỉ nhập thông tin giả lập.
- Thử mã STUDENT10, tra đơn FS-1048 với linh.tran@example.com. Tài khoản không có xác thực thật. Trang tải xuống chỉ cung cấp ảnh xem trước.
- Không thực hiện giao dịch, không gửi thư tự động. Biểu mẫu liên hệ mở ứng dụng thư với địa chỉ mẫu. Cần thay địa chỉ và URL mạng xã hội trước khi phát hành.
