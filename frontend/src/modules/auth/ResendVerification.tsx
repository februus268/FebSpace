"use client";

import { useActionState } from "react";
import { Button } from "@/shared/ui/button";
import { submitLink } from "./link-actions";

export default function ResendVerification({ email }: { email: string }) {
  const [result, action, busy] = useActionState(submitLink.bind(null, "resend-verification"), "");
  return (
    <form action={action}>
      <input type="hidden" name="email" value={email} />
      <Button type="submit" className="w-full" loading={busy}>
        {busy ? "Sending…" : "Resend verification email"}
      </Button>
      {result === "success" ? (
        <p className="mt-3 text-brand" role="status">Check your inbox again. Use the newest link to verify your email.</p>
      ) : result && <p className="mt-3 text-red-700" role="alert">{result}</p>}
    </form>
  );
}
