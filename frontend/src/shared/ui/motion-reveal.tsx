"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

// Keep the server-rendered content visible even before hydration.
export function MotionReveal({ children, className }: { children: ReactNode; className: string }) {
  return (
    <motion.div
      className={className}
      data-entrance=""
      initial={{ opacity: 0.85, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
