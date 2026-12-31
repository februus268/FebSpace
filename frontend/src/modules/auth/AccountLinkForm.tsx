"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { MailCheck, KeyRound } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { submitLink, type Mode } from "./link-actions";

export default function AccountLinkForm({ mode, title, configured }: {
  mode: Mode; title: string; configured?: boolean;
}) {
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
      <h1>{title}</h1>
      {success ? (
        <p role="status">{redeem
          ? (reset ? "Password updated. Log in with your new password." : "Email verified. You can now log in.")
          : "If your account is eligible, check your inbox and spam folder. The latest link works once for 20 minutes."}</p>
      ) : configured === false ? (
        <p role="alert">Email is temporarily unavailable. Please try again later.</p>
      ) : redeem && !token ? (
        <p>Open the link in your latest email or request a new one.</p>
      ) : (
        <form action={action} className="grid gap-5">
          <p className="text-subtle">{redeem
            ? (reset ? "Choose a new password with at least 12 characters." : "Enter the password you chose at sign-up to confirm your account.")
            : "Enter the email you used to sign up. For Google or GitHub accounts, sign in with your provider."}</p>
          {redeem && <input type="hidden" name="token" value={token} />}
          <label className="grid gap-2">
            {redeem ? (reset ? "New password" : "Password") : "Email"}
            <input required className="border rounded-xl px-4 h-[50px] w-full focus:border-brand"
              type={redeem ? "password" : "email"} name={redeem ? "password" : "email"}
              maxLength={redeem ? 72 : 320} minLength={reset ? 12 : undefined}
              autoComplete={redeem ? (reset ? "new-password" : "current-password") : "email"} />
          </label>
          {result && <p role="alert">{result}</p>}
          <Button variant="default" loading={busy}>{redeem ? title : mode === "forgot-password" ? "Send reset link" : "Send verification link"}</Button>
        </form>
      )}
      {redeem && !success && <Link className="text-brand" href={reset ? "/forgot-password" : "/resend-verification"}>Request a new link</Link>}
      <Link href="/login" className="text-brand text-center">Back to login</Link>
    </Card>
  );
}
