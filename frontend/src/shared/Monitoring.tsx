"use client";

import { useReportWebVitals } from "next/web-vitals";
import { useEffect } from "react";

function group(path: string) {
  const first = path.split("/")[1];
  if (!first) return "home";
  if (["shop","product","account","checkout"].includes(first)) return first;
  if (first === "orders") return "checkout";
  if (["login","register","verify-email","forgot-password","reset-password"].includes(first)) return "auth";
  return "other";
}

// Never transmit a URL, user ID, error message, stack, or DOM text.
function send(metric: string, value: number, path: string) {
  if (navigator.doNotTrack === "1" || path.startsWith("/admin")) return;
  void fetch("/telemetry", {
    method: "POST", headers: { "Content-Type": "application/json" }, credentials: "omit",
    referrerPolicy: "no-referrer", keepalive: true,
    body: JSON.stringify({ metric, value, page: group(path) }),
  }).catch(() => {});
}

const initialPath = typeof window === "undefined" ? "" : window.location.pathname;
function report({name, value}: {name: string; value: number}) {
  if (["LCP","INP","CLS","TTFB","FCP"].includes(name)) send(name, value, initialPath);
}

const sent = new Set<string>();
export function reportError(type: "JS_ERROR" | "REJECTION" | "RENDER_ERROR") {
  const key = type + group(location.pathname);
  if (sent.has(key)) return;
  sent.add(key);
  send(type, 1, location.pathname);
}

export default function Monitoring() {
  useReportWebVitals(report);
  useEffect(() => {
    const onError = () => reportError("JS_ERROR");
    const onRejection = () => reportError("REJECTION");
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
