import { isId } from "../catalog/data";

export function loginIntent(params: URLSearchParams) {
  if (params.get("next") === "admin") return "next=admin";
  if (params.get("next") === "track-order") return "next=track-order";
  for (const key of ["buy", "order"]) {
    const id = params.get(key);
    if (isId(id)) return key + "=" + id;
  }
  return "";
}

export function afterLogin(intent: string) {
  if (intent === "next=admin") return "/admin";
  if (intent === "next=track-order") return "/track-order";
  return intent ? "/checkout?" + intent : "/account";
}
