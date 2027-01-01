"use client";

import { reportError } from "@/shared/Monitoring";
import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "./button";
import { StatePanel } from "./state-panel";

export function LoadError({ reset, title, description, orders }: {
  reset: () => void; title: string; description: string; orders?: boolean;
}) {
  const router = useRouter();
  useEffect(() => { reportError("RENDER_ERROR"); }, []);
  const [busy, start] = useTransition();
  return (
    <StatePanel type="error" title={title} description={description}
      href={orders ? "/account/orders" : "/"} label={orders ? "My orders" : "Home"}>
      <Button variant="default" loading={busy} onClick={() => start(() => {
        router.refresh();
        reset();
      })}>{busy ? "Retrying…" : "Try again"}</Button>
    </StatePanel>
  );
}
