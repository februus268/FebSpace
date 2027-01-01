import { vietnamese } from "@/lib/language";
import { T } from "@/shared/language";
import { cookies } from "next/headers";
import Link from "next/link";
import { MailOpen } from "lucide-react";
import { loginIntent } from "@/modules/auth/destination";
import ResendVerification from "@/modules/auth/ResendVerification";
import { Card } from "@/shared/ui/card";

export const metadata = {
  title: "Check your email — FebSpace",
  robots: { index: false },
};

export default async function CheckEmail({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const vi = await vietnamese();
  const email = (await cookies()).get("febspace_pending_email")?.value;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  const next = loginIntent(params);
  const query = next ? "?" + next : "";

  return (
    <Card className="mx-auto my-8 sm:my-16 max-w-lg px-5 py-9 sm:p-12 text-center">
      <div className="mx-auto grid size-16 place-items-center rounded-full bg-blue-50 text-brand">
        <MailOpen size={32} aria-hidden />
      </div>
      <h1 className="mt-5 text-3xl sm:text-4xl">{email ? (vi ? "Kiểm tra email của bạn" : "Check your email") : (vi ? "Tạo tài khoản" : "Create an account")}</h1>
      <p className="mt-4 text-base leading-6 text-subtle">
        {email
          ? <><T en="Open the verification link sent to" vi="Mở liên kết xác thực được gửi đến" /> <strong className="block text-ink font-semibold [overflow-wrap:anywhere]">{email}</strong></>
          : (vi ? "Hoàn tất đăng ký để nhận email xác thực." : "Complete signup to receive a verification email.")}
      </p>
      {email && (
        <>
          <p className="mt-4 text-base leading-6">
            <T en="Enter the password you just created to finish signing up. The link expires in 20 minutes." vi="Nhập mật khẩu vừa tạo để hoàn tất đăng ký. Liên kết hết hạn sau 20 phút." />
          </p>
          <div className="mt-7 border-t pt-6">
            <p className="mb-4 text-subtle"><T en="No email yet? Check your spam folder." vi="Chưa nhận email? Hãy kiểm tra thư rác." /></p>
            <ResendVerification email={email} />
          </div>
        </>
      )}
      <div className="mt-6 grid gap-4">
        <Link className="text-brand hover:underline" href={"/login" + query}><T en="Already verified? Log in" vi="Đã xác thực? Đăng nhập" /></Link>
        <Link className="text-subtle underline underline-offset-4" href={"/register" + query}>
          {email ? (vi ? "Dùng email khác" : "Use a different email") : (vi ? "Tạo tài khoản" : "Create an account")}
        </Link>
      </div>
    </Card>
  );
}
