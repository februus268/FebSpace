# FebSpace · Yêu cầu sản phẩm

*Personal Digital Storefront & Automated PayOS Revenue Ledger*

## Mục tiêu

Một chủ cửa hàng tuyển chọn tài liệu miễn phí để khách khám phá chất lượng nội dung và bán các ấn phẩm tự biên soạn. Người mua trả tiền một lần cho từng sản phẩm và có thể trở lại thư viện để tải bản gốc.

## Người dùng và phạm vi

| Vai trò | Khả năng |
| --- | --- |
| Khách chưa đăng nhập | Xem danh mục đã xuất bản, ảnh bìa, bản xem trước và giá |
| CUSTOMER đang hoạt động | Nhận miễn phí, mua, xem đơn riêng, tải lại tài liệu đã sở hữu |
| ADMIN duy nhất | Soạn nội dung, xuất bản, lưu trữ, xem doanh thu và đối soát thanh toán |

Đăng ký công khai luôn tạo CUSTOMER. Chủ cửa hàng cấp quyền ADMIN qua quy trình vận hành riêng. Tài khoản LOCKED không thể tạo đơn hoặc xin liên kết tải mới.

## Danh mục

Mỗi sản phẩm thuộc TECH, ACADEMIC, TEMPLATE hoặc CAREER. Admin lưu bản gốc vào kho riêng và cung cấp ảnh bìa cùng bản xem trước tách biệt. Admin chỉ phát hành nội dung có quyền phân phối. DRAFT chỉ hiển thị trong quản trị. PUBLISHED cho phép mua. ARCHIVED ngừng nhận đơn mới và giữ quyền của người đã mua.

## Hành trình mua

1. Khách chọn sản phẩm. Nếu đã sở hữu, giao diện hiển thị **Tải xuống**. Nếu có đơn chờ còn hạn, khách tiếp tục thanh toán đơn đó.
2. **Nhận miễn phí** áp dụng khi giá bằng 0. Hệ thống tạo đơn COMPLETED và cấp quyền trong cùng yêu cầu, không chờ QR.
3. **Mua ngay** áp dụng khi giá dương. Hệ thống chốt giá VNĐ nguyên ở máy chủ, tạo đơn và thanh toán PENDING rồi yêu cầu QR PayOS. Thời hạn mặc định là 15 phút.
4. Webhook hợp lệ xác nhận tiền vào. Hệ thống cập nhật thanh toán, hoàn tất đơn và ghi doanh thu trong một giao dịch. Trang trở về sau thanh toán chỉ yêu cầu đọc lại trạng thái.
5. Khi hết hạn, đơn chờ chuyển CANCELLED và khách được mua lại. Khoản tiền báo về muộn cần đối soát thủ công.
6. Mỗi lần tải, máy chủ kiểm tra quyền và ký URL đọc bản gốc có hạn 5 phút. Bộ đếm đo số lần cấp link thành công.

## Tiêu chí nghiệm thu

| Tình huống | Kết quả mong đợi |
| --- | --- |
| Nhận ấn phẩm 0 ₫ hai lần | Chỉ có một quyền sở hữu, không có thanh toán hoặc bút toán |
| Hai lần bấm mua song song | Tối đa một đơn PENDING hoặc COMPLETED cho cặp khách và sản phẩm |
| Admin đổi giá khi khách đang quét QR | Đối chiếu với giá đã chốt trong đơn |
| Chữ ký sai, sai tiền, sai tiền tệ hoặc sai mã | Không cấp quyền, không ghi doanh thu |
| Webhook thành công gửi lại | Phản hồi thành công cho giao dịch trùng khớp, số dư không tăng lần hai |
| Hai đơn cùng thanh toán | Số dư cuối của bút toán trước bằng số dư đầu của bút toán sau |
| Người khác đoán được UUID đơn | Không lấy được file, đường dẫn kho hay thông tin cá nhân |
| Đơn bị hủy hoặc QR đã quá hạn | Không tự mở khóa, cho phép tạo đơn mới sau khi hủy |

## Giới hạn phiên bản đầu

Mỗi đơn gồm một sản phẩm. Hoàn tiền tại cổng và thu hồi quyền sau hoàn tiền cần quy trình vận hành riêng. Chỉ số theo dõi gồm lượt nhận miễn phí, tỷ lệ đơn trả phí hoàn tất, lượt cấp link và tổng doanh thu ròng.
