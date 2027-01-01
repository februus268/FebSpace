"use server";
import { api, ApiError, SESSION_COOKIE } from "@/lib/api";
import { afterLogin, loginIntent } from "./destination";
import { cookieOptions, startSession } from "./session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function authenticate(register: boolean, _previous: string, form: FormData) {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const fullName = String(form.get("fullName") ?? "").trim();
  if (!email.includes("@")) return "Enter a valid email address so we can find your FebSpace account.";
  if (register && (!fullName || password.length < 12))
    return "Enter your full name and choose a password with at least 12 characters before creating your account.";
  const endpoint = register ? "register" : "login";
  try {
    const data = await api<{ accessToken?: string; userId?: string }>(
      `auth/${endpoint}`,
      {
        method: "POST",
        auth: false,
        body: register ? { email, password, fullName } : { email, password },
      },
    );
    if (!register) {
      const token = data?.accessToken;
      if (typeof token !== "string" || !token)
        return "Could not start your session.";
      await startSession(token, form.has("remember"));
    }
  } catch (error) {
    if (error instanceof ApiError)
      return [400, 403, 409, 429, 503].includes(error.status)
        ? error.message
        : "Please check your details and try again.";
    return "The account service is unavailable. Please try again later.";
  }
  const next = loginIntent(new URLSearchParams(String(form.get("next") ?? "")));
  if (register) {
    (await cookies()).set("febspace_pending_email", email, {
      ...cookieOptions, path: "/check-email", maxAge: 20 * 60,
    });
    redirect("/check-email" + (next ? "?" + next : ""));
  }
  redirect(afterLogin(next));
}
export async function signOut() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
