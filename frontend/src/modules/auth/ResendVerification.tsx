"use client";
import { T, useVietnamese } from "@/shared/language";

import { useActionState } from "react";
import { Button } from "@/shared/ui/button";
import { submitLink } from "./link-actions";

export default function ResendVerification({ email }: { email: string }) {
  const vi = useVietnamese();
  const [result, action, busy] = useActionState(submitLink.bind(null, "resend-verification"), "");
  return (
    <form action={action}>
      <input type="hidden" name="email" value={email} />
      <Button type="submit" className="w-full" loading={busy}>
        {busy ? (vi ? "Đang gửi…" : "Sending…") : (vi ? "Gửi lại email xác thực" : "Resend verification email")}
      </Button>
      {result === "success" ? (
        <p className="mt-3 text-brand" role="status"><T en="Check your inbox again. Use the newest link to verify your email." vi="Kiểm tra lại hộp thư và sử dụng liên kết mới nhất." /></p>
      ) : result && <p className="mt-3 text-red-700" role="alert">{result}</p>}
    </form>
  );
}
