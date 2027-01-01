import { Label, T } from "@/shared/language";
import { vietnamese } from "@/lib/language";
import MobileFilters from "./MobileFilters";
import { QueryForm } from "@/shared/ui/query-form";
import { StatePanel } from "@/shared/ui/state-panel";
import { Suspense } from "react";
import { ProductGridSkeleton } from "./Skeletons";
import Link from "next/link";
import { Button } from "@/shared/ui/button";
import { Card } from "./Card";
import Filters, { prices, shopUrl, sorts } from "./Filters";
import { categories } from "./data";
import { listProducts } from "./products";
import { MotionReveal } from "@/shared/ui/motion-reveal";

const size = 12;

export default async function Shop({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const vi = await vietnamese();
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
  const filtered = filters.q || filters.price || filters.category;
  return (
    <div className="pt-4">
      <div className="between flex-wrap gap-5 mb-6">
        <h1 className="sm:text-[44px] tracking-[-.035em]">
          <Label text={categories[filters.category as keyof typeof categories] || "All documents"} />
        </h1>
        <QueryForm action="/shop" label={vi ? "Tìm" : "Search"} className="row w-full sm:w-auto" key={filters.q}>
          {Object.entries(filters).map(([key, value]) =>
            key !== "q" && value ? <input key={key} type="hidden" name={key} value={value} /> : null
          )}
          <input type="search" name="q" maxLength={255} defaultValue={filters.q}
            aria-label="Search documents" placeholder={vi ? "Tìm tài liệu" : "Search documents"}
            className="min-w-0 flex-1 bg-white rounded-[10px] px-4 h-11 border" />
        </QueryForm>
      </div>
      <div className="grid lg:grid-cols-[240px_minmax(0,1fr)] gap-5 items-start">
        <div className="hidden lg:block">
          <Filters filters={filters} />
        </div>
        <MobileFilters count={[filters.category, filters.price, filters.sort !== "newest"].filter(Boolean).length}>
          <Filters filters={filters} />
        </MobileFilters>
        <div className="min-w-0">
          {filtered && <Link className="inline-block mb-4 text-brand" href="/shop"><T en="Clear filters" vi="Xóa bộ lọc" /></Link>}
          <Suspense key={shopUrl(filters, page)} fallback={<ProductGridSkeleton />}>
            <Results filters={filters} page={page} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

async function Results({ filters, page }: { filters: Parameters<typeof shopUrl>[0]; page: number }) {
  const items = await listProducts({
    ...filters, limit: String(size + 1), offset: String((page - 1) * size),
  });
  const filtered = filters.q || filters.price || filters.category;
  return (
    <>
      {!items.length && (
        <StatePanel type={filtered ? "search" : "empty"}
          title={page > 1 ? "No more documents" : filtered ? "No matching documents" : "No documents yet"}
          description={page > 1 ? "Return to the first page to start over." : filtered
            ? "Try a different keyword or remove some filters." : "Check back soon for new documents."}
          href={page > 1 ? shopUrl(filters) : filtered ? "/shop" : "/"}
          label={page > 1 ? "First page" : filtered ? "View all documents" : "Back to home"} />
      )}
      {items.length > 0 && (
        <MotionReveal className="shop-grid">
          {items.slice(0, size).map(item => <Card key={item.id} item={item} />)}
        </MotionReveal>
      )}
      {(page > 1 || items.length > size) && (
        <nav className="row mt-8 justify-center" aria-label="Catalog pages">
          {page > 1 && <Button asChild><Link href={shopUrl(filters, page - 1)}><T en="Previous" vi="Trước" /></Link></Button>}
          <span className="note"><T en="Page" vi="Trang" /> {page}</span>
          {items.length > size && <Button asChild><Link href={shopUrl(filters, page + 1)}><T en="Next" vi="Tiếp" /></Link></Button>}
        </nav>
      )}
    </>
  );
}
