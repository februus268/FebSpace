import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/api";

// Display hints only. Spring verifies the JWT on every protected API call.
export async function getSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { email, exp, role } = JSON.parse(
      Buffer.from(token.split(".")[1], "base64url").toString("utf8"),
    );
    if (typeof email === "string" && Number.isFinite(exp) && exp * 1000 > Date.now())
      return { email, role };
  } catch {
    return null;
  }
  return null;
}

export const VERIFIER_COOKIE = "febspace_oauth_verifier";

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const;

export async function startSession(token: string, remember: boolean) {
  if (typeof token !== "string" || !token) throw new Error("Missing session token");
  (await cookies()).set(SESSION_COOKIE, token, {
    ...cookieOptions,
    maxAge: remember ? 86400 : undefined,
  });
}
