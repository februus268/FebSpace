"use client";
import { useState, useEffect } from "react";
export function Countdown() {
  const [seconds, set] = useState(225369);
  useEffect(() => {
    const timer = setInterval(() => set((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="grid grid-cols-4 gap-2.5">
      {["days", "hours", "min", "sec"].map((label, i) => (
        <div className="bg-soft rounded-xl py-2 text-center" key={label}>
          <b className="text-lg">
            {String(
              Math.floor(seconds / [86400, 3600, 60, 1][i]) %
                [100, 24, 60, 60][i],
            ).padStart(2, "0")}
          </b>
          <p className="note">{label}</p>
        </div>
      ))}
    </div>
  );
}
