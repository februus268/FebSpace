import { unstable_cache } from "next/cache";
import { api, ApiError } from "@/lib/api";
import { isId, type Product } from "./data";

export const CATALOG_TAG = "published-products";
const options = { revalidate: 60, tags: [CATALOG_TAG] };
const source = process.env.FEBSPACE_API_URL || "local";

// Strip storage references before caching or serializing any client component props.
export function storefrontProduct(item: Product): Product {
  const base = "/media/" + item.id;
  const revision = "?v=" + Date.parse(item.updatedAt);
  const references = item.previewUrls?.length ? item.previewUrls : item.previewUrl ? [item.previewUrl] : [];
  const previewUrls = references.slice(0, 5).map((_, index) =>
    base + "/preview?index=" + index + "&v=" + Date.parse(item.updatedAt));
  return {
    ...item,
    coverImageUrl: item.coverImageUrl ? base + "/large" + revision : null,
    previewIsPdf: /\.pdf(?:[?#]|$)/i.test(item.previewUrl ?? ""),
    previewUrls,
    previewUrl: previewUrls[0] ?? null,
  };
}

async function fetchList(query: string) {
  return (await api<Product[]>("products?" + query, { auth: false })).map(storefrontProduct);
}

// Cache validated public data only. Never include JWTs, searches or checkout lookups.
const cachedList = unstable_cache(fetchList, [source, "catalog-list-media"], options);
const cachedDetail = unstable_cache(
  (slug: string) => api<Product>("products/" + encodeURIComponent(slug), { auth: false }).then(storefrontProduct),
  [source, "catalog-detail-media"], options,
);

export function listProducts(filters: Record<string, string>) {
  const params = new URLSearchParams(filters);
  params.sort();
  const query = params.toString();
  return filters.q || filters.ids || Number(filters.offset) > 0 ? fetchList(query) : cachedList(query);
}

export async function findProduct(slug?: string, id?: string) {
  if (!slug && isId(id)) {
    const [item] = await listProducts({ ids: id });
    return item;
  }
  if (!slug || slug === "." || slug === ".." || /[/\\]/.test(slug)) return null;
  try {
    return await cachedDetail(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

// The catalog API returns up to 100 items per page without a total.
export const countPublishedProducts = unstable_cache(async () => {
  const limit = 100;
  let total = 0;
  while (true) {
    const items = await fetchList(`limit=${limit}&offset=${total}`);
    if (!Array.isArray(items)) throw new Error("Invalid catalog response.");
    total += items.length;
    if (items.length < limit) return total;
  }
}, [source, "catalog-count"], options);
