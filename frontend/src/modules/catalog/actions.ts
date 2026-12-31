"use server";

import { listProducts } from "./products";

export async function suggestions(query: string) {
  if (typeof query !== "string") return [];
  const items = await listProducts({ q: query.trim().slice(0, 255), limit: "6" });
  return items.map(({ id, slug, title, category }) => ({ id, slug, title, category }));
}
