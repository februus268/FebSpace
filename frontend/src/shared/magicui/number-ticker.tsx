"use client";

import { useEffect, useRef } from "react";
import { useInView, useReducedMotion, useSpring } from "motion/react";

const formatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function NumberTicker({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  const count = useSpring(value, { damping: 32, stiffness: 240 });

  useEffect(() => {
    if (!visible || reduced || value < 2) {
      count.jump(value);
      if (ref.current) ref.current.textContent = formatter.format(value);
      return;
    }

    const unsubscribe = count.on("change", latest => {
      if (ref.current) ref.current.textContent = formatter.format(latest);
    });
    count.jump(0);
    count.set(value);
    return unsubscribe;
  }, [visible, reduced, value, count]);

  // Render the final number on the server and announce it only once.
  return (
    <span className="inline-grid tabular-nums">
      <span className="col-start-1 row-start-1 opacity-0">{formatter.format(value)}</span>
      <span aria-hidden ref={ref} className="col-start-1 row-start-1">{formatter.format(value)}</span>
    </span>
  );
}
