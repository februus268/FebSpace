"use client";
import { T } from "@/shared/language";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/shared/ui/button";
import { useToast } from "@/shared/ui/toast";
import { money, type Product } from "./data";
import { setSaved } from "./detail-actions";

export type PurchaseProps = {
  item: Product;
  saved: boolean | null;
  guest: boolean;
  owned?: string;
  pending: boolean;
};

export function PurchaseBar({ item, saved, guest, owned, pending }: PurchaseProps) {
  const [active, setActive] = useState(saved);
  const [busy, start] = useTransition();
  const notify = useToast();
  function toggle() {
    start(async () => {
      const ok = await setSaved(item.id, !active);
      if (!ok) return notify("Could not update wishlist. Please try again.", "error");
      setActive(!active);
      notify(active ? "Removed from wishlist" : "Added to wishlist");
    });
  }
  return (
    <div className="purchase-bar flex flex-wrap items-center gap-2 sm:gap-3 sm:mt-6 sm:border-t sm:pt-5">
      <strong className="text-xl sm:text-[32px] sm:w-full font-semibold tracking-tight tabular-nums">
        {money(item.price)}
      </strong>
      <Button asChild variant="default" className="flex-1 min-w-28 h-12 px-2 sm:text-base whitespace-normal leading-4 text-center">
        {owned ? (
          <a href={`/account/orders/${owned}/download`} download><T en="Download" vi="Tải xuống" /></a>
        ) : (
          <Link href={"/checkout?buy=" + item.id}>
            <T en={pending ? "Resume payment" : item.price ? "Buy now" : "Get document"} vi={pending ? "Thanh toán" : item.price ? "Mua ngay" : "Nhận tài liệu"} />
          </Link>
        )}
      </Button>
      {guest ? (
        <Button asChild size="icon" className="size-12">
          <Link href={"/login?product=" + item.id} aria-label="Log in to save to wishlist">
            <Heart size={18} />
          </Link>
        </Button>
      ) : active !== null && (
        <Button size="icon" className="size-12" onClick={toggle} disabled={busy}
          aria-label={active ? "Remove from wishlist" : "Add to wishlist"} aria-pressed={active}>
          <Heart size={18} fill={active ? "currentColor" : "none"} />
        </Button>
      )}
    </div>
  );
}
