"use client";
import { useState, useActionState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Eye, EyeOff, Check } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { authenticate } from "./actions";
import { loginIntent } from "./destination";
import { email } from "@/shared/brand";

const field =
  "h-[50px] border rounded-xl px-4 text-[17px] block w-full tracking-[-.14px] placeholder:text-subtle focus:border-brand";
export default function AuthForm({ register }: { register: boolean }) {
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
    else if (!register && params.get("registered") === "1")
      notify("Your account is ready. Log in to continue.");
  }, [register]);
  return (
    <form
      action={action}
      className="w-full max-w-[480px] font-medium leading-5 min-w-0"
    >
      <input type="hidden" name="next" value={next} />
      <h1 className="sm:text-[38px] leading-[1.2]">
        {register ? "Create your account" : "Log in"}
      </h1>
      <p className="mt-[6px] text-[17px] font-normal leading-6 tracking-[-.14px] text-subtle">
        {register ? "Already have one? " : "New to FebSpace? "}
        <Link
          className="text-brand font-medium hover:underline"
          href={(register ? "/login" : "/register") + (next ? "?" + next : "")}
        >
          {register ? "Log in" : "Create an account"}
        </Link>
      </p>
      <div className="grid grid-cols-2 gap-3 mt-8">
        {["Google", "GitHub"].map((name) => (
          <Button key={name} asChild className="h-[50px] gap-2.5">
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
      <div className="flex items-center gap-4 h-[65px] text-[13px] text-subtle font-normal before:flex-1 before:border-t before:border-line after:flex-1 after:border-t after:border-line">
        or use your email
      </div>
      <div className="grid gap-[18px]">
        {register && (
          <label className="grid gap-2">
            Full name
            <input
              name="fullName"
              className={field}
              placeholder="Your full name"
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
            <span className="note leading-[17px] font-normal">
              Your receipts and download links go here.
            </span>
          )}
        </label>
        <div>
          <div className="between mb-2">
            <label htmlFor="password">Password</label>
            {!register && email && (
              <button
                type="button"
                className="text-brand hover:underline"
                onClick={() =>
                  notify(
                    "For help resetting your password, contact " + email + ".",
                  )
                }
              >
                Forgot password?
              </button>
            )}
          </div>
          <div className="relative">
            <input
              name="password"
              id="password"
              required
              minLength={register ? 12 : undefined}
              maxLength={register ? 100 : undefined}
              autoComplete={register ? "new-password" : "current-password"}
              className={field + " pr-12 font-normal"}
              placeholder={register ? "Create a password" : "Your password"}
              type={visible ? "text" : "password"}
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              aria-pressed={visible}
              className="absolute top-0 right-0 size-[50px] grid place-items-center text-subtle"
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {register && (
            <p className="note leading-[17px] font-normal mt-2">
              At least 12 characters. A short sentence works well.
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
            Keep me logged in
          </label>
        )}
      </div>
      {(error || note) && (
        <p role="status" className="text-subtle my-2 text-[13px]">
          {error || note}
        </p>
      )}
      <Button
        variant="default"
        type="submit"
        disabled={busy}
        className="mt-[26px] text-base font-semibold w-full h-[54px]"
      >
        {busy ? "Please wait…" : register ? "Create Account" : "Log In"}
      </Button>
      {register && (
        <p className="text-[13px] text-subtle text-center font-normal mt-3.5 leading-5">
          By creating an account you accept the{" "}
          <Link className="text-ink font-medium" href="/policies#section1">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link className="text-ink font-medium" href="/policies#section4">
            Privacy Policy
          </Link>
          .
        </p>
      )}
    </form>
  );
}
