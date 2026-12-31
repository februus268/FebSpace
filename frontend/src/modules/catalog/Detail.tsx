import { api } from "@/lib/api";
import { getSession } from "../auth/session";
import type { Order } from "../checkout/orders";
import { notFound } from "next/navigation";
import Gallery from "./Gallery";
import { findProduct } from "./products";

export default async function Detail({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string; id?: string }>;
}) {
  const { slug, id } = await searchParams;
  const item = await findProduct(typeof slug === "string" ? slug : undefined, id);
  if (!item) notFound();
  const order = (await getSession())
    ? await api<Order | null>("orders/product/" + item.id).catch(() => null)
    : null;
  return <Gallery key={item.id} item={item}
    owned={order?.status === "COMPLETED" && !order.refunded ? order.id : undefined}
    pending={order?.status === "PENDING"} />;
}
