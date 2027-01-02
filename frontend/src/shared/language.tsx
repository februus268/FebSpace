"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext } from "react";

const Language = createContext<"vi" | "en">("vi");
export function useVietnamese() {
  return useContext(Language) === "vi";
}
export function T({ en, vi }: { en: string; vi: string }) {
  return useVietnamese() ? vi : en;
}

export function LanguageSwitch() {
  const router = useRouter();
  const vi = useVietnamese();
  return (
    <button type="button" className="ml-auto h-11 px-2 text-sm font-medium text-subtle hover:text-brand"
      aria-label={vi ? "Switch to English" : "Chuyển sang tiếng Việt"}
      onClick={() => {
        document.cookie = "febspace_lang=" + (vi ? "en" : "vi") + "; Path=/; Max-Age=31536000; SameSite=Lax";
        // Keep one-use verification tokens and partially filled forms in memory.
        router.refresh();
      }}>
      {vi ? "EN" : "VI"}
    </button>
  );
}

export function LanguageProvider({value,children}:{value:"vi"|"en";children:React.ReactNode}) {
  return <Language.Provider value={value}>{children}</Language.Provider>;
}

const labels: Record<string,string> = {
  "Not recorded":"Chưa ghi nhận", "Not yet":"Chưa có", "Create new VietQR":"Tạo mã VietQR mới",
  "Enter your name.":"Nhập họ tên.", "Enter a valid email address.":"Nhập địa chỉ email hợp lệ.",
  "Choose a support topic.":"Chọn chủ đề hỗ trợ.", "Enter your message.":"Nhập nội dung tin nhắn.",
  "Enter FS- followed by the eight characters from your order code.":"Nhập FS- và tám ký tự trong mã đơn hàng.",
  "No matching order for this account. Check your order code.":"Không tìm thấy đơn trong tài khoản này. Hãy kiểm tra mã đơn.",
  "Order tracking is available to customer accounts only.":"Chỉ tài khoản khách hàng mới tra cứu được đơn hàng.",
  "Unable to load your order. Please try again later.":"Không tải được đơn hàng. Hãy thử lại sau.",
  "Study notes":"Ôn tập", "Technology":"Công nghệ", "Templates":"Biểu mẫu", "Career":"Nghề nghiệp",
  "All documents":"Tất cả tài liệu", "All prices":"Mọi mức giá", "Free":"Miễn phí", "Paid":"Trả phí",
  "Category":"Danh mục", "Price":"Giá", "Sort by":"Sắp xếp", "Newest":"Mới nhất", "Most downloaded":"Tải nhiều nhất",
  "Lowest price":"Giá tăng dần", "Highest price":"Giá giảm dần", "Shop by category":"Danh mục tài liệu",
  "All categories":"Tất cả danh mục", "Latest documents":"Tài liệu mới", "View all":"Xem tất cả",
  "Overview":"Tổng quan", "Contents":"Nội dung", "Reviews":"Đánh giá", "FAQ":"FAQ",
  "Email & referrals":"Email và giới thiệu", "Profile":"Hồ sơ", "My orders":"Đơn hàng", "My library":"Thư viện", "Wishlist":"Đã lưu", "Recently viewed":"Đã xem gần đây",
  "Document":"Tài liệu", "Delivery":"Nhận tài liệu", "My orders & library":"Đơn hàng và thư viện", "Last updated":"Cập nhật", "License":"Giấy phép",
  "Where is my download link?":"Tôi nhận tài liệu ở đâu?",
  "We email you a link to your order. Sign in to download the document and PDF receipt from My orders.":"Email có liên kết đến đơn hàng. Đăng nhập để tải tài liệu và biên nhận PDF trong mục Đơn hàng.",
  "Can I get a refund?":"Tôi có thể được hoàn tiền không?",
  "Once the order link has been emailed, the purchase is final unless the file is corrupted.":"Sau khi gửi liên kết đơn hàng qua email, FebSpace chỉ xem xét hoàn tiền nếu tệp bị hỏng.",
  "Can I use a document in client work?":"Tôi có thể dùng tài liệu cho khách hàng không?",
  "Personal use only. Contact us before using a document in client work.":"Giấy phép chỉ dành cho cá nhân. Hãy liên hệ trước khi dùng cho khách hàng.",
  "How do I get a new version?":"Tôi nhận bản cập nhật bằng cách nào?",
  "Download the latest version from My orders at no extra cost.":"Tải bản mới nhất miễn phí trong Đơn hàng.",
  "Which payment methods work?":"Thanh toán bằng cách nào?",
  "Instant VietQR bank transfer via PayOS.":"Chuyển khoản ngân hàng bằng VietQR qua PayOS.",
  "How do I get my document?":"Tôi nhận tài liệu ở đâu?", "Can I download it again?":"Tôi có thể tải lại không?",
  "Yes. Sign in with the account you used for your order and open My orders.":"Có. Đăng nhập bằng tài khoản đã mua rồi mở Đơn hàng.",
  "Can I share my copy?":"Tôi được chia sẻ tài liệu không?",
  "Order Support":"Hỗ trợ đơn hàng", "License Upgrade":"Nâng cấp giấy phép", "Custom Request":"Yêu cầu riêng",
  "Document published":"Tài liệu đã đăng", "Documents published":"Tài liệu đã đăng",
  "Automatic order emails":"Email xác nhận tự động", "Lifetime updates":"Cập nhật trọn đời",
  "Full name":"Họ và tên", "Sign-in method":"Cách đăng nhập", "Member since":"Ngày tham gia",
  "Pending":"Chờ thanh toán", "Completed":"Hoàn tất", "Cancelled":"Đã hủy", "Refunded":"Đã hoàn tiền",
  "Order placed":"Đã đặt đơn", "Order completed":"Đã hoàn tất", "Payment received":"Đã nhận tiền", "Order link emailed":"Đã gửi liên kết đơn hàng",
  "Reset your password":"Đặt lại mật khẩu", "Forgot password?":"Quên mật khẩu?",
  "Verify your email":"Xác thực email", "Reset password":"Đặt lại mật khẩu", "Forgot password":"Quên mật khẩu",
  "Resend verification email":"Gửi lại email xác thực", "Create VietQR":"Tạo mã VietQR", "Get free document":"Nhận tài liệu",
  "Retry payment setup":"Thử tạo lại thanh toán", "Pay the new price":"Thanh toán theo giá mới",
};
export function Label({text}:{text:string}) {
  return <>{useVietnamese() && Object.hasOwn(labels,text) ? labels[text] : text}</>;
}
