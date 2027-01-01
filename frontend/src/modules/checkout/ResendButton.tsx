"use client";

import { useActionState, useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { T } from "@/shared/language";
import { Button } from "@/shared/ui/button";
import { resendOrder } from "./actions";

export default function ResendButton({ id }: { id: string }) {
  const [seconds, setSeconds] = useState(0);
  const [result, action, busy] = useActionState(async () => {
    const status = await resendOrder(id);
    if (status === "queued") setSeconds(60);
    return status;
  }, "");
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  return (
    <form action={action} className="grid gap-2 max-w-60">
      <Button loading={busy} disabled={seconds > 0}>
        <Mail size={16} /> <T en="Resend order link" vi="Gửi lại liên kết" />
        {seconds > 0 && <span>({seconds}s)</span>}
      </Button>
      {result && <p className="note" role="status">
        {result === "queued" ? <T en="Order link queued for email." vi="Đã lên lịch gửi liên kết qua email." />
          : result === "limited" ? <T en="Too many requests. Try again later." vi="Đã đạt giới hạn gửi. Hãy thử lại sau." />
          : result === "unavailable" ? <T en="Order unavailable or email already queued." vi="Đơn không khả dụng hoặc email đang chờ gửi." />
          : <T en="Unable to resend. Please try again." vi="Chưa thể gửi lại. Hãy thử lại sau." />}
      </p>}
    </form>
  );
}
