"use client";
import { Button } from "@/shared/ui/button";
import Link from "next/link";

export default function CheckoutError({ reset }: { reset: () => void }) {
  return (
    <div className="pad grid gap-4">
      <p role="alert">Checkout is temporarily unavailable. Check your order before paying again.</p>
      <div className="row">
        <Button onClick={reset}>Try again</Button>
        <Link href="/account/orders">My orders</Link>
      </div>
    </div>
  );
}
