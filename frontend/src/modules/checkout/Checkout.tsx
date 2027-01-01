import { T } from "@/shared/language";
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
  const login = "/login?" + (order ? "order=" + order : "buy=" + buy);
  if (!(await getSession())) redirect(login);
  const [profile, lookup] = await Promise.all([
    getProfile(login),
    api<Order | null>(order ? "orders/" + order : "orders/product/" + buy)
      .then(value => ({ value }), (error: unknown) => ({ error })),
  ]);
  if (!profile) return <p role="alert"><T en="Unable to load your account." vi="Không thể tải tài khoản." /></p>;
  if (profile.role !== "CUSTOMER") return <p><T en="Use a customer account to check out." vi="Sử dụng tài khoản khách hàng để thanh toán." /></p>;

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
    <Card className="pad mx-auto max-w-xl grid grid-cols-1 gap-5">
      <h1><T en="Checkout" vi="Thanh toán" /></h1>
      <div className="row border-y py-5">
        <div className="size-24 shrink-0 rounded-xl bg-soft overflow-hidden"><Cover item={product} size="thumbnail" /></div>
        <div className="min-w-0"><h3 className="break-words">{product.title}</h3><p>{money(product.price)}</p></div>
      </div>
      <div><p className="note"><T en="Account" vi="Tài khoản" /></p><p className="break-all">{profile.email}</p></div>
      <p>{product.price ? <T en="Pay by VietQR using your banking app." vi="Thanh toán VietQR bằng ứng dụng ngân hàng." /> : <T en="This document is free. No payment is required." vi="Tài liệu miễn phí, không cần thanh toán." />}</p>
      <Link className="text-subtle underline" href="/policies#section2"><T en="Personal license · Refund policy" vi="Giấy phép cá nhân · Chính sách hoàn tiền" /></Link>
      <Purchase allowVoucher={product.price > 0} productId={product.id} label={product.price ? "Create VietQR" : "Get free document"} />
      <Link className="text-brand" href="/account/orders"><T en="My orders" vi="Đơn hàng" /></Link>
    </Card>
  );
}
