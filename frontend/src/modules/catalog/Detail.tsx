import { api } from "@/lib/api";
import { getSession } from "../auth/session";
import type { Order } from "../checkout/orders";
import { notFound } from "next/navigation";
import Gallery from "./Gallery";
import { findProduct } from "./products";
import type { Reviews } from "./ProductInfo";

async function isSaved(id: string) {
  for (let offset = 0; ; offset += 100) {
    const items = await api<{ id: string }[]>("me/wishlist?limit=100&offset=" + offset);
    if (items.some(entry => entry.id === id)) return true;
    if (items.length < 100) return false;
  }
}

export default async function Detail({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string; id?: string }>;
}) {
  const { slug, id } = await searchParams;
  const [item, session] = await Promise.all([
    findProduct(typeof slug === "string" ? slug : undefined, id), getSession(),
  ]);
  if (!item) notFound();
  const customer = session?.role === "CUSTOMER";
  const [order, reviews, saved] = await Promise.all([
    customer ? api<Order | null>("orders/product/" + item.id) : null,
    api<Reviews>("products/" + item.id + "/reviews?limit=100", { auth: false }).catch(() => null),
    customer ? isSaved(item.id).catch(() => null) : null,
  ]);
  return <Gallery key={item.id} item={item} reviews={reviews} saved={saved} guest={!session}
    owned={order?.status === "COMPLETED" && !order.refunded ? order.id : undefined}
    pending={order?.status === "PENDING"} />;
}
