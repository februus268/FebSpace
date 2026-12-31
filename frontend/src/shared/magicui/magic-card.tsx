"use client";

import type { PointerEvent, ReactElement } from "react";
import { Card } from "@/shared/ui/card";
import styles from "./magic-card.module.css";

// Keep the link or article as the only card element, including its focus outline.
export function MagicCard({ children }: { children: ReactElement }) {
  function track(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === "touch" || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    const card = event.currentTarget;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
    card.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
  }

  return (
    <Card asChild className={styles.card} onPointerMove={track}>
      {children}
    </Card>
  );
}
