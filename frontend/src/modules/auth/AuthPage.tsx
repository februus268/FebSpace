import { vietnamese } from "@/lib/language";
import { T } from "@/shared/language";
import { Logo, email } from "@/shared/brand";
import Link from "next/link";
import LoginArt from "./LoginArt";
import RegisterArt from "./RegisterArt";
import AuthForm from "./AuthForm";

export default async function AuthPage({ register = false }: { register?: boolean }) {
  const vi = await vietnamese();
  return (
    <div data-standalone className="pt-4">
      <div className="grid gap-5 min-[960px]:grid-cols-[31fr_32fr]">
        <section className="order-last min-[960px]:order-first border rounded-[20px] bg-white p-2 flex flex-col">
          <div className="flex-1 bg-soft rounded-xl grid items-center">
            {register ? <RegisterArt /> : <LoginArt />}
          </div>
          <div className="px-4 py-6 sm:p-8">
            <h2 className="text-[28px] sm:text-[32px] leading-10">
              {register ? (
                <>
                  <T en="Keep every document" vi="Lưu mọi tài liệu" />
                  <br />
                  <T en="in one place" vi="ở một nơi" />
                </>
              ) : (
                <>
                  <T en="Your documents are" vi="Tài liệu của bạn" />
                  <br />
                  <T en="where you left them" vi="luôn sẵn sàng" />
                </>
              )}
            </h2>
            <p className="mt-3 text-subtle text-base leading-6">
              {register
                ? (vi ? "Lưu tài liệu, phiên bản mới và biên nhận trong một tài khoản." : "One account holds your files, their new versions and your receipts.")
                : (vi ? "Đăng nhập để tải tài liệu, nhận bản cập nhật và xem đơn hàng." : "Log in to get your files, new versions and past orders.")}
            </p>
          </div>
        </section>
        <section className="border bg-white rounded-[20px] grid place-items-center px-5 sm:px-9 py-10 min-[960px]:min-h-[720px]">
          <AuthForm register={register} />
        </section>
      </div>
      <footer className="mt-16 min-h-[104px] py-7 border-t row flex-wrap text-subtle font-medium gap-x-7 gap-y-4">
        <div className="text-ink sm:mr-5">
          <Logo />
        </div>
        <span>© {new Date().getFullYear()} FebSpace</span>
        <nav className="row flex-wrap gap-x-7 lg:ml-auto">
          <Link href="/shop"><T en="Shop" vi="Cửa hàng" /></Link>
          <Link href="/track-order"><T en="Track an order" vi="Tra cứu đơn hàng" /></Link>
          <Link href="/policies"><T en="Policies &amp; legal" vi="Chính sách" /></Link>
          {email && <a href={"mailto:" + email}>{email}</a>}
        </nav>
      </footer>
    </div>
  );
}
