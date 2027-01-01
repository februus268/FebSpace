// Only bind the catalog bucket. Never accept an R2 key or upstream host from the client.
const uuid = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const route = new RegExp(`^/media/(${uuid})/(thumbnail|medium|large|preview)$`);
const cover = new RegExp(`^/covers/${uuid}(?:/large[.]webp|[.](?:jpg|jpeg|png|webp))$`);
const preview = new RegExp(`^/previews/${uuid}[.](?:jpg|jpeg|png|webp|pdf)$`);
const types = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

function fail(status) {
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}

function serve(response, variant, result, head) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", variant === "preview" ? "private, no-store" : "private, max-age=0, must-revalidate");
  headers.set("X-Media-Cache", result);
  return new Response(head ? null : response.body, { status: response.status, headers });
}

async function lookup(id, variant, env, index = 0) {
  const response = await fetch("https://api.nvcongquyen.tech/api/v1/products?ids=" + id + "&limit=1", {
    headers: { "X-FebSpace-Key": env.FEBSPACE_SERVICE_KEY, Accept: "application/json" },
    signal: AbortSignal.timeout(12000),
    // Never follow a redirect carrying the service key. Reject 3xx below.
    redirect: "manual",
    cf: { cacheTtl: 0 },
  });
  if (!response.ok) throw new Error("catalog-" + response.status);
  const { data, status } = await response.json();
  if (status !== 200 || !Array.isArray(data)) throw new Error("Invalid catalog response");
  const product = data[0];
  if (product?.id !== id) return null;
  const isPreview = variant === "preview";
  const previews = Array.isArray(product.previewUrls)
    ? product.previewUrls
    : product.previewUrl ? [product.previewUrl] : [];
  const ref = isPreview ? previews[index] : product.coverImageUrl;
  if (!ref) return null;
  // Old absolute links are identifiers only. All reads use the bucket binding.
  const path = new URL(ref, "https://local.invalid").pathname;
  if (!(isPreview ? preview : cover).test(path)) return null;
  return path.slice(1).replace("/large.webp", "/" + variant + ".webp");
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname !== "febspace.nvcongquyen.tech") return fail(404);
    if (url.pathname === "/media/draft") return fetch(request);
    const match = route.exec(url.pathname);
    if (!match) return fail(404);
    if (!["GET", "HEAD"].includes(request.method)) return fail(405);
    if (!env.FEBSPACE_SERVICE_KEY || !env.MEDIA) return fail(503);

    const [, id, variant] = match;
    const rawIndex = url.searchParams.get("index");
    const index = rawIndex === null ? 0 : /^\d+$/.test(rawIndex) ? Number(rawIndex) : -1;
    if (variant === "preview" && (!Number.isInteger(index) || index < 0 || index >= 5)) return fail(404);
    const head = request.method === "HEAD";
    const revision = url.searchParams.get("v");
    url.search = "";
    if (variant === "preview") url.searchParams.set("index", String(index));
    if (/^\d{13}$/.test(revision ?? "")) url.searchParams.set("v", revision);
    const key = new Request(url.href);
    const cache = caches.default;
    const hit = await cache.match(key).catch(() => null);
    if (hit) return serve(hit, variant, "HIT", head);
    let stage = "catalog";
    try {
      const name = await lookup(id, variant, env, index);
      if (!name) return fail(404);
      stage = "storage";
      const object = await env.MEDIA.get(name);
      if (!object) return fail(404);
      stage = "response";
      const response = new Response(object.body, { headers: {
        "Content-Type": types[name.split(".").pop()],
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "same-origin",
        "X-Frame-Options": "SAMEORIGIN",
        "Cache-Control": "public, max-age=60",
      } });
      ctx.waitUntil(cache.put(key, response.clone()).catch(() => console.warn("Media cache write failed")));
      return serve(response, variant, "MISS", head);
    } catch (error) {
      // Route subrequests to this hostname go to the original Vercel handler.
      // Only transient failures fall back. Explicit denials and misses stay closed.
      const reason = /^catalog-\d{3}$/.test(error?.message) ? error.message : stage;
      console.warn("Media fallback", reason, error?.name);
      try {
        const origin = await fetch(request);
        if (!origin.ok) return fail(origin.status);
        return serve(origin, variant, "BYPASS", head);
      } catch {
        return fail(502);
      }
    }
  },
};
