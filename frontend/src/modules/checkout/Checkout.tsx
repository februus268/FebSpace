import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { Card } from "@/shared/ui/card";
import { getSession } from "../auth/session";
import { getProfile } from "../account/profile";
import { findProduct } from "../catalog/products";
import { isId, money } from "../catalog/data";
import { Cover } from "../catalog/Cover";
import Payment, { Purchase } from "./Payment";
import type { Order } from "./orders";

export default async function Checkout({
  searchParams,
}: {
  searchParams: Promise<{ buy?: string; order?: string }>;
}) {
  const { buy, order } = await searchParams;
  if (!order && !buy) redirect("/account/orders");
  if (!isId(order ?? buy)) notFound();
  if (!(await getSession())) redirect("/login?" + (order ? "order=" + order : "buy=" + buy));
  const [profile, lookup] = await Promise.all([
    getProfile(),
    api<Order | null>(order ? "orders/" + order : "orders/product/" + buy)
      .then(value => ({ value }), (error: unknown) => ({ error })),
  ]);
  if (!profile) return <p role="alert">Unable to load your account.</p>;
  if (profile.role !== "CUSTOMER") return <p>Use a customer account to check out.</p>;

  if ("error" in lookup) {
    const { error } = lookup;
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const current = lookup.value;
  if (current) return <Payment key={current.id} initial={current} />;
  const product = await findProduct(undefined, buy);
  if (!product) notFound();
  return (
    <Card className="pad mx-auto max-w-xl grid gap-5">
      <h1>Checkout</h1>
      <div className="row border-y py-5">
        <div className="size-24 shrink-0 rounded-xl bg-soft overflow-hidden"><Cover item={product} size="thumbnail" /></div>
        <div className="min-w-0"><h3 className="break-words">{product.title}</h3><p>{money(product.price)}</p></div>
      </div>
      <div><p className="note">Account</p><p className="break-all">{profile.email}</p></div>
      <p>{product.price ? "Pay by VietQR using your banking app." : "This document is free. No payment is required."}</p>
      <Purchase productId={product.id} label={product.price ? "Create VietQR" : "Get free document"} />
      <Link className="text-brand" href="/account/orders">My orders</Link>
    </Card>
  );
}
