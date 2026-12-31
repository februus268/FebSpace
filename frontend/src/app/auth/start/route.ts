import { loginIntent } from "@/modules/auth/destination";
import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookieOptions, VERIFIER_COOKIE } from "@/modules/auth/session";

export function GET(request: NextRequest) {
  const provider = request.nextUrl.searchParams.get("provider");
  if (provider !== "google" && provider !== "github")
    return new Response("Unknown sign-in provider", { status: 400 });

  const verifier = randomBytes(32).toString("base64url");
  const server = process.env.FEBSPACE_PUBLIC_API_URL || process.env.FEBSPACE_API_URL || "http://localhost:8080";
  const url = new URL(`/api/v1/auth/oauth/start/${provider}`, server);
  url.searchParams.set("challenge", createHash("sha256").update(verifier).digest("base64url"));
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "no-store");
  const next = loginIntent(request.nextUrl.searchParams);
  response.cookies.set(VERIFIER_COOKIE, verifier + "." + next, {
    ...cookieOptions,
    path: "/auth/callback",
    maxAge: 600,
  });
  return response;
}
