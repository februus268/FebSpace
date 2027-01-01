import { isId } from "../catalog/data";

export function loginIntent(params: URLSearchParams) {
  if (params.get("next") === "admin") return "next=admin";
  if (params.get("next") === "track-order") return "next=track-order";
  for (const key of ["buy", "order", "product"]) {
    const id = params.get(key);
    if (isId(id)) return key + "=" + id;
  }
  return "";
}

export function afterLogin(intent: string) {
  if (intent === "next=admin") return "/admin";
  if (intent === "next=track-order") return "/track-order";
  if (intent.startsWith("product=") && isId(intent.slice(8))) return "/product?id=" + intent.slice(8);
  return intent ? "/checkout?" + intent : "/account";
}
