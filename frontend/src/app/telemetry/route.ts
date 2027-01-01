import { api, ApiError } from "@/lib/api";
import { NextRequest } from "next/server";
import { origin as storefront } from "@/lib/seo";

// Some edge proxies stream JSON without forwarding Content-Length.
async function readSample(request: NextRequest) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const buffer = new Uint8Array(256);
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value.length > buffer.length - length) {
      await reader.cancel();
      return null;
    }
    buffer.set(value, length);
    length += value.length;
  }
  return JSON.parse(new TextDecoder().decode(buffer.subarray(0, length)));
}

export async function POST(request: NextRequest) {
  // Same-origin browser POSTs may omit Origin when the referrer is suppressed.
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  if (site ? site !== "same-origin" : origin !== storefront && origin !== request.nextUrl.origin) {
    return new Response(null, { status: 403 });
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return new Response(null, { status: 415 });
  }
  const sample = await readSample(request).catch(() => null);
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
