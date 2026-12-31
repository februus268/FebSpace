import { Logo, email } from "@/shared/brand";
import Link from "next/link";
import LoginArt from "./LoginArt";
import RegisterArt from "./RegisterArt";
import AuthForm from "./AuthForm";

export default function AuthPage({ register = false }: { register?: boolean }) {
  return (
    <div data-standalone className="pt-4">
      <div className="grid gap-5 min-[960px]:grid-cols-[31fr_32fr]">
        <section className="order-last min-[960px]:order-first border rounded-[20px] bg-white p-[7px] flex flex-col">
          <div className="flex-1 bg-soft rounded-xl grid items-center">
            {register ? <RegisterArt /> : <LoginArt />}
          </div>
          <div className="px-4 py-6 sm:pt-8 sm:pb-[35px] sm:px-8">
            <h2 className="text-[28px] sm:text-[32px] leading-[38px]">
              {register ? (
                <>
                  Keep every document
                  <br />
                  in one place
                </>
              ) : (
                <>
                  Your documents are
                  <br />
                  where you left them
                </>
              )}
            </h2>
            <p className="mt-3 text-subtle text-[17px] leading-[25px] tracking-[-.14px]">
              {register
                ? "One account holds your files, their new versions and your receipts."
                : "Log in to get your files, new versions and past orders."}
            </p>
          </div>
        </section>
        <section className="border bg-white rounded-[20px] grid place-items-center px-5 sm:px-9 py-10 min-[960px]:min-h-[786px]">
          <AuthForm register={register} />
        </section>
      </div>
      <footer className="mt-[62px] min-h-[104px] py-7 border-t row flex-wrap text-subtle font-medium gap-x-7 gap-y-4">
        <div className="text-ink sm:mr-5">
          <Logo />
        </div>
        <span>© 2026 FebSpace</span>
        <nav className="row flex-wrap gap-x-7 lg:ml-auto">
          <Link href="/shop">Shop</Link>
          <Link href="/track-order">Track an order</Link>
          <Link href="/policies">Policies &amp; Legal</Link>
          {email && <a href={"mailto:" + email}>{email}</a>}
        </nav>
      </footer>
    </div>
  );
}
