import { afterLogin, loginIntent } from "@/modules/auth/destination";
import { NextRequest, NextResponse } from "next/server";
import { api } from "@/lib/api";
import { cookieOptions, startSession, VERIFIER_COOKIE } from "@/modules/auth/session";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const [verifier, query] = (request.cookies.get(VERIFIER_COOKIE)?.value ?? "").split(".");
  let destination = params.get("error") === "existing"
    ? "/login?error=existing"
    : "/login?error=oauth";

  if (!params.has("error") && code && verifier) {
    try {
      const { accessToken } = await api<{ accessToken: string }>("auth/oauth/exchange", {
        method: "POST",
        auth: false,
        body: { code, verifier },
      });
      await startSession(accessToken, true);
      const next = loginIntent(new URLSearchParams(query));
      destination = afterLogin(next);
    } catch {
      // A failed or expired exchange must never replace the current session.
    }
  }

  const response = new NextResponse(null, {
    status: 303,
    headers: {
      Location: destination,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
  response.cookies.set(VERIFIER_COOKIE, "", {
    ...cookieOptions,
    path: "/auth/callback",
    maxAge: 0,
  });
  return response;
}
