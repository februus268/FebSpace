import Link from "next/link";
import { Button } from "@/shared/ui/button";
import { Card } from "./Card";
import Filters, { prices, shopUrl, sorts } from "./Filters";
import { categories } from "./data";
import { listProducts } from "./products";

const size = 12;

export default async function Shop({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawCategory = String(params.category ?? "");
  const category = rawCategory === "templates" ? "TEMPLATE"
    : rawCategory === "1" ? "ACADEMIC" : rawCategory.toUpperCase();
  const filters = {
    category: Object.hasOwn(categories, category) ? category : "",
    price: Object.hasOwn(prices, String(params.price)) ? String(params.price) : "",
    sort: Object.hasOwn(sorts, String(params.sort)) ? String(params.sort) : "newest",
    q: String(params.q ?? "").trim().slice(0, 255),
  };
  const n = Number(params.page);
  const page = Number.isInteger(n) && n > 0 && (n - 1) * size <= 2147483647 ? n : 1;
  const items = await listProducts({
    ...filters, limit: String(size + 1), offset: String((page - 1) * size),
  });
  const filtered = filters.q || filters.price || filters.category;
  return (
    <div className="max-w-[1248px] mx-auto pt-5">
      <div className="between flex-wrap gap-5 mb-6">
        <h1 className="sm:text-[52px] tracking-[-.045em]">
          {categories[filters.category as keyof typeof categories] || "All documents"}
        </h1>
        <form action="/shop" className="row flex-wrap" key={filters.q}>
          {Object.entries(filters).map(([key, value]) =>
            key !== "q" && value ? <input key={key} type="hidden" name={key} value={value} /> : null
          )}
          <input type="search" name="q" maxLength={255} defaultValue={filters.q}
            aria-label="Search documents" placeholder="Search documents"
            className="min-w-0 flex-1 bg-white rounded-full px-4 h-11 border" />
          <Button type="submit">Search</Button>
        </form>
      </div>
      <div className="grid lg:grid-cols-[240px_minmax(0,1fr)] gap-5 items-start">
        <Filters filters={filters} />
        <div>
          {filtered && <Link className="inline-block mb-4 text-brand" href="/shop">Clear filters ×</Link>}
          {!items.length && (
            <p className="pad rounded-xl border bg-white">
              {page > 1 ? "No more documents." : filtered
                ? "No documents match your filters." : "No documents have been published yet."}
            </p>
          )}
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {items.slice(0, size).map(item => <Card key={item.id} item={item} />)}
          </div>
          {(page > 1 || items.length > size) && (
            <nav className="row mt-8 justify-center" aria-label="Catalog pages">
              {page > 1 && <Button asChild><Link href={shopUrl(filters, page - 1)}>Previous</Link></Button>}
              <span className="note">Page {page}</span>
              {items.length > size && <Button asChild><Link href={shopUrl(filters, page + 1)}>Next</Link></Button>}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
