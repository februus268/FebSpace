import { isId } from "../catalog/data";

export function loginIntent(params: URLSearchParams) {
  if (params.get("next") === "admin") return "next=admin";
  for (const key of ["buy", "order"]) {
    const id = params.get(key);
    if (isId(id)) return key + "=" + id;
  }
  return "";
}

export function afterLogin(intent: string) {
  if (intent === "next=admin") return "/admin";
  return intent ? "/checkout?" + intent : "/account";
}
