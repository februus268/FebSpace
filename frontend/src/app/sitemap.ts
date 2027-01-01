import type { MetadataRoute } from "next";
import { api } from "@/lib/api";
import { origin } from "@/lib/seo";
import { productUrl } from "@/modules/catalog/data";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = ["/", "/shop", "/about", "/policies"].map(path => ({ url: origin + path }));
  for (let offset = 0; ; offset += 100) {
    const rows = await api<{slug:string; lastModified:string}[]>("products/seo/index?limit=100&offset=" + offset, { auth: false });
    for (const row of rows) entries.push({ url: origin + productUrl(row.slug), lastModified: row.lastModified });
    if (rows.length < 100) return entries;
  }
}
