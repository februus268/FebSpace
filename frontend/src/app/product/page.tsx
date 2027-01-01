export { default } from "@/modules/catalog/Detail";

import { pageMeta } from "@/lib/seo";
import { productUrl } from "@/modules/catalog/data";
import { findProduct } from "@/modules/catalog/products";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{slug?: string; id?: string}> }) {
  const { slug, id } = await searchParams;
  const item = await findProduct(typeof slug === "string" ? slug : undefined, id);
  if (!item) return { robots: { index: false } };
  return pageMeta(productUrl(item.slug), item.title + " | FebSpace",
    item.description.replace(/\s+/g, " ").slice(0, 160), item.coverImageUrl ?? undefined);
}
