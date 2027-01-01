import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./index.mjs";

const id = "12345678-1234-4321-8123-123456789abc";
const host = "https://febspace.nvcongquyen.tech";
const product = { id, coverImageUrl: "https://cdn.example/covers/" + id + "/large.webp", previewUrl: "/previews/" + id + ".pdf" };

function setup(t, data = [product]) {
  const cache = new Map();
  globalThis.caches = { default: {
    async match(key) { return cache.get(key.url)?.clone(); },
    async put(key, response) { cache.set(key.url, response); },
  } };
  const catalog = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.redirect, "manual");
    assert.equal(new URL(url).searchParams.get("ids"), id);
    assert.equal(options.headers["X-FebSpace-Key"], "test");
    assert.equal(options.headers.Cookie, undefined);
    return Response.json({ status: 200, data });
  });
  const get = t.mock.fn(async name => ({ body: name }));
  const request = (variant, method = "GET") => worker.fetch(
    new Request(host + "/media/" + id + "/" + variant, { method, headers: { Cookie: "test=1" } }),
    { MEDIA: { get }, FEBSPACE_SERVICE_KEY: "test" }, { waitUntil() {} },
  );
  return { request, catalog, get, cache };
}

test("versions and sizes are distinct, hits skip the catalog and R2", async t => {
  const { request, catalog, get } = setup(t);
  const cover = "medium?v=1798774653927";
  const first = await request(cover);
  assert.equal(first.headers.get("X-Media-Cache"), "MISS");
  assert.equal(await first.text(), "covers/" + id + "/medium.webp");
  assert.equal((await request(cover)).headers.get("X-Media-Cache"), "HIT");
  assert.equal((await request(cover, "HEAD")).body, null);
  assert.equal(catalog.mock.callCount(), 1);
  assert.equal(get.mock.callCount(), 1);
  assert.equal((await request("medium?v=1798774653928")).headers.get("X-Media-Cache"), "MISS");
  const pdf = await request("preview");
  assert.equal(pdf.headers.get("Content-Type"), "application/pdf");
  assert.equal(pdf.headers.get("Cache-Control"), "private, no-store");
  assert.equal(await pdf.text(), "previews/" + id + ".pdf");
});

test("unpublished, mismatched or private objects never enter the cache", async t => {
  const rows = [];
  const { request, get, cache } = setup(t, rows);
  assert.equal((await request("medium")).status, 404);
  rows.push({ ...product, id: "another" });
  assert.equal((await request("preview")).status, 404);
  rows[0] = { ...product, previewUrl: "/documents/" + id + ".pdf" };
  assert.equal((await request("preview")).status, 404);
  assert.equal((await request("original")).status, 404);
  assert.equal((await request("large", "POST")).status, 405);
  assert.equal(get.mock.callCount(), 0);
  assert.equal(cache.size, 0);
});

test("preview indices select the corresponding published image and reject out-of-range pages", async t => {
  const previews = [
    "/previews/12345678-1234-4321-8123-123456789abc.webp",
    "/previews/87654321-4321-4321-8123-abcdefabcdef.webp",
  ];
  const { request, get } = setup(t, [{ ...product, previewUrls: previews }]);

  assert.equal(await (await request("preview?index=0")).text(),
    "previews/12345678-1234-4321-8123-123456789abc.webp");
  assert.equal(await (await request("preview?index=1")).text(),
    "previews/87654321-4321-4321-8123-abcdefabcdef.webp");
  assert.equal((await request("preview?index=5")).status, 404);
  assert.equal(get.mock.callCount(), 2);
});

test("missing objects and service errors stay uncached", async t => {
  const { request, get, cache, catalog } = setup(t);
  get.mock.mockImplementationOnce(async () => null);
  assert.equal((await request("preview")).status, 404);
  get.mock.mockImplementationOnce(async () => { throw Error("unavailable"); });
  catalog.mock.mockImplementation(async url => {
    if (typeof url === "string") return Response.json({ status: 200, data: [product] });
    assert.equal(new URL(url.url).hostname, "febspace.nvcongquyen.tech");
    assert.equal(url.headers.has("X-FebSpace-Key"), false);
    return new Response("origin");
  });
  const fallback = await request("preview");
  assert.equal(fallback.headers.get("X-Media-Cache"), "BYPASS");
  assert.equal(await fallback.text(), "origin");
  assert.equal(cache.size, 0);
});
