"use server";

import { cookies } from "next/headers";
import { api, ApiError, SESSION_COOKIE } from "@/lib/api";

export type Mode = "forgot-password" | "resend-verification" | "reset-password" | "verify-email";

export async function submitLink(mode: Mode, _: string, data: FormData) {
  if (!["forgot-password", "resend-verification", "reset-password", "verify-email"].includes(mode))
    return "Invalid request.";
  const redeem = mode === "verify-email" || mode === "reset-password";
  const token = String(data.get("token") ?? "");
  const password = String(data.get("password") ?? "");
  const email = String(data.get("email") ?? "").trim();
  if (redeem && !/^[A-Za-z0-9_-]{43}$/.test(token)) return "Open the link in your latest email.";
  if (mode === "reset-password" && (password.length < 12 || Buffer.byteLength(password) > 72))
    return "Use at least 12 characters and at most 72 UTF-8 bytes.";
  try {
    await api("auth/" + mode, {
      auth: false, method: "POST", body: redeem ? { token, password } : { email },
    });
    if (mode === "reset-password") (await cookies()).delete(SESSION_COOKIE);
    return "success";
  } catch (error) {
    if (error instanceof ApiError && [400, 429, 503].includes(error.status)) return error.message;
    return "Account service unavailable. Please try again later.";
  }
}
