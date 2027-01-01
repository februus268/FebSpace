import { Label } from "@/shared/language";
import Link from "next/link";
import { Card as Panel } from "@/shared/ui/card";
import { categories } from "./data";

export const sorts = {
  newest: "Newest", popular: "Most downloaded", low: "Lowest price", high: "Highest price",
};
export const prices = { free: "Free", paid: "Paid" };
type Filters = { category: string; price: string; sort: string; q: string };

export function shopUrl(filters: Filters, page = 1) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value && !(key === "sort" && value === "newest")) params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  return params.size ? "/shop?" + params : "/shop";
}

export default function Filters({ filters }: { filters: Filters }) {
  const groups = [
    ["category", "Category", { "": "All documents", ...categories }],
    ["price", "Price", { "": "All prices", ...prices }],
    ["sort", "Sort by", sorts],
  ] as const;
  return (
    <Panel asChild>
      <aside className="p-5 grid gap-5 sm:grid-cols-3 lg:grid-cols-1">
        {groups.map(([key, title, options]) => (
          <nav key={key} aria-label={title}>
            <h3 className="mb-2"><Label text={title} /></h3>
            {Object.entries(options).map(([value, label]) => (
              <Link key={value} href={shopUrl({ ...filters, [key]: value })}
                aria-current={filters[key] === value ? "true" : undefined}
                className="block px-3 py-2.5 rounded-xl hover:bg-soft aria-current:bg-soft aria-current:text-brand">
                <Label text={label} />
              </Link>
            ))}
          </nav>
        ))}
      </aside>
    </Panel>
  );
}
