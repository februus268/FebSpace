"use client";
import { T, Label, useVietnamese } from "@/shared/language";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { MailCheck, KeyRound } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { submitLink, type Mode } from "./link-actions";

export default function AccountLinkForm({ mode, title, configured }: {
  mode: Mode; title: string; configured?: boolean;
}) {
  const vi = useVietnamese();
  const [result, action, busy] = useActionState(submitLink.bind(null, mode), "");
  const [token, setToken] = useState("");
  const reset = mode === "reset-password";
  const redeem = reset || mode === "verify-email";
  const success = result === "success";
  useEffect(() => {
    if (!redeem || !location.hash) return;
    const value = location.hash.slice(1);
    history.replaceState(history.state, "", location.pathname);
    if (/^[A-Za-z0-9_-]{43}$/.test(value)) setToken(value);
  }, [redeem]);

  return (
    <Card className="mx-auto my-12 max-w-lg pad grid gap-6" data-mail-configured={configured}>
      {redeem && !success ? <KeyRound className="text-brand" size={32} /> : <MailCheck className="text-brand" size={32} />}
      <h1><Label text={title} /></h1>
      {success ? (
        <p role="status">{redeem
          ? (reset ? (vi ? "Đã đổi mật khẩu. Hãy đăng nhập bằng mật khẩu mới." : "Password updated. Log in with your new password.") : (vi ? "Email đã được xác thực. Bạn có thể đăng nhập." : "Email verified. You can now log in."))
          : (vi ? "Nếu tài khoản đủ điều kiện, hãy kiểm tra hộp thư và thư rác. Liên kết mới nhất chỉ dùng được một lần trong 20 phút." : "If your account is eligible, check your inbox and spam folder. The latest link works once for 20 minutes.")}</p>
      ) : configured === false ? (
        <p role="alert"><T en="Email is temporarily unavailable. Please try again later." vi="Dịch vụ email tạm gián đoạn. Vui lòng thử lại sau." /></p>
      ) : redeem && !token ? (
        <p><T en="Open the link in your latest email or request a new one." vi="Mở liên kết trong email mới nhất hoặc yêu cầu liên kết khác." /></p>
      ) : (
        <form action={action} className="grid gap-5">
          <p className="text-subtle">{redeem
            ? (reset ? (vi ? "Chọn mật khẩu mới có ít nhất 12 ký tự." : "Choose a new password with at least 12 characters.") : (vi ? "Nhập mật khẩu đã tạo khi đăng ký để xác nhận tài khoản." : "Enter the password you chose at sign-up to confirm your account."))
            : (vi ? "Nhập email đã đăng ký. Nếu đã dùng Google hoặc GitHub, hãy đăng nhập qua dịch vụ đó." : "Enter the email you used to sign up. For Google or GitHub accounts, sign in with your provider.")}</p>
          {redeem && <input type="hidden" name="token" value={token} />}
          <label className="grid gap-2">
            {redeem ? (reset ? (vi ? "Mật khẩu mới" : "New password") : (vi ? "Mật khẩu" : "Password")) : "Email"}
            <input required className="border rounded-xl px-4 h-[50px] w-full focus:border-brand"
              type={redeem ? "password" : "email"} name={redeem ? "password" : "email"}
              maxLength={redeem ? 72 : 320} minLength={reset ? 12 : undefined}
              autoComplete={redeem ? (reset ? "new-password" : "current-password") : "email"} />
          </label>
          {result && <p role="alert">{result}</p>}
          <Button variant="default" loading={busy}>{redeem ? <Label text={title} /> : mode === "forgot-password" ? (vi ? "Gửi liên kết đặt lại mật khẩu" : "Send reset link") : (vi ? "Gửi liên kết xác thực" : "Send verification link")}</Button>
        </form>
      )}
      {redeem && !success && <Link className="text-brand" href={reset ? "/forgot-password" : "/resend-verification"}><T en="Request a new link" vi="Yêu cầu liên kết mới" /></Link>}
      <Link href="/login" className="text-brand text-center"><T en="Back to login" vi="Quay lại đăng nhập" /></Link>
    </Card>
  );
}
