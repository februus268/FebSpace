import { api, ApiError } from "@/lib/api";
import { isId, type Product } from "./data";

export async function listProducts(options: Record<string, string>) {
  const params = new URLSearchParams(options);
  return api<Product[]>("products?" + params, { auth: false });
}

export async function findProduct(slug?: string, id?: string) {
  if (!slug && isId(id)) {
    const [item] = await listProducts({ ids: id });
    return item;
  }
  if (!slug || slug === "." || slug === ".." || /[/\\]/.test(slug)) return null;
  try {
    return await api<Product>("products/" + encodeURIComponent(slug), { auth: false });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
