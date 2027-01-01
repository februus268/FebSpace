import { isId } from "../catalog/data";

export function loginIntent(params: URLSearchParams) {
  if (params.get("next") === "admin") return "next=admin";
  if (params.get("next") === "track-order") return "next=track-order";
  if (params.get("next") === "orders") return "next=orders";
  if (isId(params.get("view"))) return "view=" + params.get("view");
  for (const kind of ["success", "cancel"]) {
    const code = params.get(kind);
    if (code && /^\d{1,16}$/.test(code)) return kind + "=" + code;
  }
  for (const key of ["buy", "order", "product"]) {
    const id = params.get(key);
    if (isId(id)) return key + "=" + id;
  }
  return "";
}

export function afterLogin(intent: string) {
  if (intent === "next=admin") return "/admin";
  if (intent === "next=track-order") return "/track-order";
  if (intent === "next=orders") return "/account/orders";
  if (intent.startsWith("view=") && isId(intent.slice(5))) return "/account/orders?" + intent;
  if (intent.startsWith("product=") && isId(intent.slice(8))) return "/product?id=" + intent.slice(8);
  const payment = /^(success|cancel)=(\d{1,16})$/.exec(intent);
  if (payment) return "/orders/" + payment[1] + "?orderCode=" + payment[2];
  const checkout = /^(buy|order)=(.+)$/.exec(intent);
  return checkout && isId(checkout[2]) ? "/checkout?" + intent : "/account";
}
