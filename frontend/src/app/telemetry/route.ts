import { api, ApiError } from "@/lib/api";
import { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  const length = Number(request.headers.get("content-length"));
  if (request.headers.get("origin") !== request.nextUrl.origin ||
      request.headers.get("content-type") !== "application/json" ||
      !Number.isInteger(length) || length < 1 || length > 256) {
    return new Response(null, { status: 400 });
  }
  const sample = await request.json().catch(() => null);
  if (!sample || !["home","shop","product","account","checkout","auth","other"].includes(sample.page) ||
      !["LCP","INP","CLS","TTFB","FCP","JS_ERROR","REJECTION","RENDER_ERROR"].includes(sample.metric) ||
      !Number.isFinite(sample.value) || sample.value < 0 || sample.value > 120000) {
    return new Response(null, { status: 400 });
  }
  const { page, metric, value } = sample;
  try {
    await api("telemetry", { method: "POST", auth: false, body: { page, metric, value }, signal: AbortSignal.timeout(4000) });
    return new Response(null, { status: 204 });
  } catch (error) {
    return new Response(null, { status: error instanceof ApiError && error.status === 429 ? 429 : 503 });
  }
}
