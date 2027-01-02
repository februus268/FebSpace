import "server-only";
import { cookies, headers as requestHeaders } from "next/headers";

export const SESSION_COOKIE = "febspace_session";

type ApiResponse<T> = {
  status: number;
  message: string;
  data: T;
  timestamp: string;
};

type ApiOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
};

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

async function request(
  path: string,
  { method = "GET", body, auth = true, signal }: ApiOptions = {},
  accept = "application/json",
): Promise<Response> {
  const server = process.env.FEBSPACE_API_URL || "http://127.0.0.1:8080";
  const base = new URL("/api/v1/", server);
  const url = new URL(path, base);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) {
    throw new TypeError("Invalid FebSpace API path.");
  }

  const key = process.env.FEBSPACE_SERVICE_KEY;
  if (!key || !/^[a-fA-F0-9]{64}$/.test(key)) {
    throw new Error("Missing or invalid FEBSPACE_SERVICE_KEY.");
  }
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error("FEBSPACE_API_URL must use HTTPS for remote servers.");
  }
  const headers = new Headers({ Accept: accept, "X-FebSpace-Key": key });
  if (method === "POST" && (path.startsWith("auth/") || path.startsWith("growth/visit/") || path === "contact" || path === "telemetry") && process.env.VERCEL) {
    const ip = (await requestHeaders()).get("x-vercel-forwarded-for")?.split(",")[0].trim();
    if (ip) headers.set("X-FebSpace-Client", ip);
  }
  const multipart = body instanceof FormData;
  if (body !== undefined && !multipart) headers.set("Content-Type", "application/json");
  if (auth) {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(url, {
    method,
    headers,
    body: multipart ? body : JSON.stringify(body),
    cache: "no-store",
    redirect: "error",
    signal: signal ?? AbortSignal.timeout(9000),
  });
}

// Server-side paths are relative to /api/v1/.
export async function api<T>(path: string, options?: ApiOptions): Promise<T> {
  const response = await request(path, options);
  const result: ApiResponse<T> | null = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, result?.message || "Request failed.");
  }
  if (!result || !Number.isInteger(result.status) || !("data" in result)) {
    throw new ApiError(502, "Invalid response from FebSpace.");
  }
  if (result.status < 200 || result.status >= 300) {
    throw new ApiError(result.status, result.message);
  }
  return result.data;
}

export function downloadReceipt(id: string) {
  return request(`orders/${id}/receipt`, {}, "application/pdf");
}

export function downloadOrder(id: string, version: string|null) {
  return request(`orders/${id}/download` + (version ? "?version="+version : ""), { signal: AbortSignal.timeout(120000) }, "application/octet-stream");
}

// Only relay bytes from the service. Do not forward origin URLs, cookies or upstream errors.
export async function mediaResponse(path: string, admin = false) {
  const upstream = await request(path, { auth: admin, signal: AbortSignal.timeout(60000) }, "*/*")
    .catch(() => null);
  const type = upstream?.headers.get("content-type")?.split(";")[0];
  if (upstream?.status !== 200 || !type || !["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(type)) {
    await upstream?.body?.cancel();
    return new Response(null, { status: upstream && upstream.status < 500 ? 404 : 502,
      headers: { "Cache-Control": "no-store" } });
  }
  return new Response(upstream.body, { headers: {
    "Content-Type": type,
    "Content-Disposition": "inline",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Frame-Options": "SAMEORIGIN",
    // Only successful, anonymous catalog reads are shared. Never serve stale media on errors.
    "Vercel-CDN-Cache-Control": admin ? "no-store" : "public, s-maxage=60",
    "Cache-Control": admin || path.split("?")[0].endsWith("/preview") ? "private, no-store" : "private, max-age=60",
  } });
}
