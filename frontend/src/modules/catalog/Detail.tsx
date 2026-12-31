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
  const [item, session] = await Promise.all([
    findProduct(typeof slug === "string" ? slug : undefined, id), getSession(),
  ]);
  if (!item) notFound();
  const order = session?.role === "CUSTOMER"
    ? await api<Order | null>("orders/product/" + item.id)
    : null;
  return <Gallery key={item.id} item={item}
    owned={order?.status === "COMPLETED" && !order.refunded ? order.id : undefined}
    pending={order?.status === "PENDING"} />;
}
