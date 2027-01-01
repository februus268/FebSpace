"use client";
import { T } from "@/shared/language";

import { useActionState } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { resendOrder } from "./actions";

export default function ResendButton({ id }: { id: string }) {
  const [message, action, busy] = useActionState(() => resendOrder(id), "");
  return (
    <form action={action} className="grid gap-2 max-w-60">
      <Button loading={busy}><Mail size={16} /> <T en="Resend email" vi="Gửi lại email" /></Button>
      {message && <p className="note" role="status">{message}</p>}
    </form>
  );
}
