"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "./button";

export function QueryForm({ action, label, children, className, primary }: {
  action: string; label: string; children: React.ReactNode; className: string; primary?: boolean;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <form method="get" action={action} className={className} onSubmit={event => {
      event.preventDefault();
      if (busy) return;
      const params = new URLSearchParams();
      new FormData(event.currentTarget).forEach((value, key) => {
        if (typeof value === "string" && value.trim()) params.append(key, value.trim());
      });
      const url = action + (params.size ? "?" + params : "");
      start(() => {
        if (url === location.pathname + location.search) router.refresh();
        else router.push(url);
      });
    }}>
      {children}
      <Button type="submit" loading={busy} variant={primary ? "default" : "outline"}>{label}</Button>
    </form>
  );
}
