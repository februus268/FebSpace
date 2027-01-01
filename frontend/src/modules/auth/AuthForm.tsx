"use client";
import { T, useVietnamese } from "@/shared/language";
import { useState, useActionState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Eye, EyeOff, Check } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { authenticate } from "./actions";
import { loginIntent } from "./destination";


const field =
  "h-12 border rounded-xl px-4 text-base block w-full placeholder:text-subtle focus:border-brand";
export default function AuthForm({ register }: { register: boolean }) {
  const vi = useVietnamese();
  const [visible, setVisible] = useState(false),
    [next, setNext] = useState(""),
    [note, notify] = useState(""),
    [error, action, busy] = useActionState(authenticate.bind(null, register), "");
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setNext(loginIntent(params));
    if (params.get("error") === "role")
      notify("Your account permissions changed. Log in again to open the admin dashboard.");
    else if (params.get("error") === "session")
      notify("Your session is no longer active. Please log in again.");
    else if (params.get("error") === "existing")
      notify("This email already has an account. Use your original sign-in method.");
    else if (params.get("error") === "oauth")
      notify("Sign-in was cancelled or failed. Try again with a verified email.");
  }, [register]);
  return (
    <form
      action={action}
      className="w-full max-w-[480px] font-medium leading-5 min-w-0"
    >
      <input type="hidden" name="next" value={next} />
      <h1 className="sm:text-[38px] leading-[1.2]">
        {register ? (vi ? "Tạo tài khoản" : "Create your account") : (vi ? "Đăng nhập" : "Log in")}
      </h1>
      <p className="mt-2 text-base font-normal leading-6 text-subtle">
        {register ? (vi ? "Đã có tài khoản? " : "Already have one? ") : (vi ? "Bạn mới đến FebSpace? " : "New to FebSpace? ")}
        <Link
          className="text-brand font-medium hover:underline"
          href={(register ? "/login" : "/register") + (next ? "?" + next : "")}
        >
          {register ? (vi ? "Đăng nhập" : "Log in") : (vi ? "Tạo tài khoản" : "Create an account")}
        </Link>
      </p>
      <div className="grid grid-cols-2 gap-3 mt-8">
        {["Google", "GitHub"].map((name) => (
          <Button key={name} asChild className="h-12 gap-2 px-2">
            <a href={`/auth/start?provider=${name.toLowerCase()}${next ? "&" + next : ""}`}>
              <Image
                src={"/art/" + name.toLowerCase() + ".svg"}
                alt=""
                width={18}
                height={18}
              />
              {name}
            </a>
          </Button>
        ))}
      </div>
      <div className="flex items-center gap-4 h-16 text-[13px] text-subtle font-normal before:flex-1 before:border-t before:border-line after:flex-1 after:border-t after:border-line">
        <T en="or use your email" vi="hoặc dùng email" />
      </div>
      <div className="grid gap-5">
        {register && (
          <label className="grid gap-2">
            <T en="Full name" vi="Họ và tên" />
            <input
              name="fullName"
              className={field}
              placeholder={vi ? "Họ và tên" : "Your full name"}
              required
              maxLength={100}
              autoComplete="name"
            />
          </label>
        )}
        <label className="grid gap-2">
          Email
          <input
            name="email"
            className={field}
            placeholder="you@example.com"
            required
            type="email"
            autoComplete={register ? "email" : "username"}
            inputMode="email"
          />
          {register && (
            <span className="note leading-5 font-normal">
              <T en="We’ll send verification and order links here." vi="Liên kết xác thực và liên kết đơn hàng sẽ được gửi tới địa chỉ này." />
            </span>
          )}
        </label>
        <div>
          <div className="between mb-2">
            <label htmlFor="password"><T en="Password" vi="Mật khẩu" /></label>
            {!register && <Link className="text-brand hover:underline" href="/forgot-password"><T en="Forgot password?" vi="Quên mật khẩu?" /></Link>}
          </div>
          <div className="relative">
            <input
              name="password"
              id="password"
              required
              minLength={register ? 12 : undefined}
              maxLength={register ? 72 : undefined}
              autoComplete={register ? "new-password" : "current-password"}
              className={field + " pr-12 font-normal"}
              placeholder={register ? (vi ? "Tạo mật khẩu" : "Create a password") : (vi ? "Mật khẩu của bạn" : "Your password")}
              type={visible ? "text" : "password"}
            />
            <button
              type="button"
              aria-label={visible ? (vi ? "Ẩn mật khẩu" : "Hide password") : (vi ? "Hiện mật khẩu" : "Show password")}
              aria-pressed={visible}
              className="absolute top-0 right-0 size-12 grid place-items-center text-subtle"
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {register && (
            <p className="note leading-5 font-normal mt-2">
              <T en="At least 12 characters. A short sentence works well." vi="Dùng ít nhất 12 ký tự. Bạn có thể dùng một câu ngắn." />
            </p>
          )}
        </div>
        {!register && (
          <label className="row cursor-pointer w-fit">
            <input
              className="peer sr-only"
              name="remember"
              type="checkbox"
              defaultChecked
            />
            <span className="size-5 grid place-items-center rounded-md border text-white peer-checked:bg-brand peer-checked:border-brand peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2">
              <Check size={14} />
            </span>
            <T en="Keep me logged in" vi="Duy trì đăng nhập" />
          </label>
        )}
      </div>
      {(error || note) && (
        <p role="alert"
          className="my-3 rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm leading-5 text-red-800">
          {error || note}
        </p>
      )}
      <Button
        variant="default"
        type="submit"
        loading={busy}
        className="mt-6 text-base font-semibold w-full h-12"
      >
        {busy ? (vi ? "Vui lòng đợi…" : "Please wait…") : register ? (vi ? "Tạo tài khoản" : "Create account") : (vi ? "Đăng nhập" : "Log in")}
      </Button>
      {register && (
        <p className="text-[13px] text-subtle text-center font-normal mt-4 leading-5">
          <T en="By creating an account you accept the" vi="Khi tạo tài khoản, bạn đồng ý với" />{" "}
          <Link className="text-ink font-medium" href="/policies#section1">
            <T en="Terms of Service" vi="Điều khoản sử dụng" />
          </Link>{" "}
          <T en="and" vi="và" />{" "}
          <Link className="text-ink font-medium" href="/policies#section4">
            <T en="Privacy Policy" vi="Chính sách riêng tư" />
          </Link>
          .
        </p>
      )}
    </form>
  );
}
