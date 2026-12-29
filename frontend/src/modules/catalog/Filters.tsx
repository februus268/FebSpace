"use client";
import { useState } from "react";
import { categories, formats, products, Product } from "./data";
import { Card } from "./Card";
const prices = ["Under $10", "$10 to $20", "Over $20"];
function price(p: Product) {
  return prices[p.price < 10 ? 0 : p.price <= 20 ? 1 : 2];
}
export default function Filters({
  initial,
  query,
}: {
  initial: string;
  query: string;
}) {
  const [category, setCategory] = useState(
      initial === "templates" ? -1 : Number(initial) || 0,
    ),
    [filters, setFilters] = useState<string[]>([]),
    [sort, setSort] = useState("Bestselling"),
    [limit, setLimit] = useState(11),
    [q, setQ] = useState(query);
  const matches = (options: string[], value: string) =>
    !options.some((f) => filters.includes(f)) || filters.includes(value);
  const results = products.filter(
    (p) =>
      (!category ||
        (category === -1 ? p.category !== 1 : p.category === category)) &&
      matches(formats, p.format) &&
      matches(prices, price(p)) &&
      (p.title + " " + p.format).toLowerCase().includes(q.trim().toLowerCase()),
  );
  if (sort !== "Bestselling")
    results.sort((a, b) =>
      sort === "Newest"
        ? b.id - a.id
        : (a.price - b.price) * (sort === "Lowest price" ? 1 : -1),
    );
  return (
    <div className="max-w-[1248px] mx-auto pt-5">
      <div className="between !items-end flex-wrap mb-6">
        <div>
          <h1 className="sm:text-[52px] tracking-[-.045em]">
            {category === -1
              ? "Templates"
              : categories[category] || "All documents"}
          </h1>
          <p className="text-base text-muted mt-2">
            {results.length} documents{" "}
            {q && <button onClick={() => setQ("")}>“{q}” ×</button>}
          </p>
        </div>
        <label className="row text-muted shrink-0 whitespace-nowrap">
          Sort by
          <select
            className="!w-48 !rounded-full text-ink !py-2"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            {["Bestselling", "Newest", "Lowest price", "Highest price"].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </select>
        </label>
      </div>
      <div className="grid lg:grid-cols-[264px_1fr] gap-5 items-start">
        <aside className="panel p-5 grid gap-5 sm:grid-cols-3 lg:grid-cols-1">
          {[categories, formats, prices].map((group, i) => (
            <fieldset key={i}>
              <legend className="font-semibold mb-1">
                {["Category", "File type", "Price"][i]}
              </legend>
              {group.map((name, j) => (
                <label key={name} className="row cursor-pointer min-h-11">
                  <input
                    className="size-[18px]"
                    type={i ? "checkbox" : "radio"}
                    checked={i ? filters.includes(name) : category === j}
                    onChange={() => {
                      setLimit(11);
                      if (!i) setCategory(j);
                      else
                        setFilters(
                          filters.includes(name)
                            ? filters.filter((x) => x !== name)
                            : [...filters, name],
                        );
                    }}
                  />
                  {name}
                  <span className="note ml-auto">
                    {
                      products.filter((p) =>
                        i === 0
                          ? !j || p.category === j
                          : i === 1
                            ? p.format === name
                            : price(p) === name,
                      ).length
                    }
                  </span>
                </label>
              ))}
            </fieldset>
          ))}
        </aside>
        <div>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {results.slice(0, limit).map((item, i) => (
              <Card key={item.id} item={item} wide={i === 0 && item.id === 0} />
            ))}
          </div>
          <div className="text-center mt-10">
            <p className="note mb-4">
              Showing {Math.min(limit, results.length)} of {results.length}
            </p>
            {limit < results.length && (
              <button className="btn" onClick={() => setLimit(limit + 12)}>
                Show more
              </button>
            )}
            {!results.length && (
              <a className="btn" href="/shop">
                Reset filters
              </a>
            )}
          </div>
        </div>
      </div>
      <p className="note mt-24 pt-5 border-t border-line">
        Sample catalogue: titles, prices and dates are placeholders.
      </p>
    </div>
  );
}
