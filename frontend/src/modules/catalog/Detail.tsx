import Gallery from "./Gallery";
import { products } from "./data";
import { notFound } from "next/navigation";
export default async function Detail({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const item = products[Number((await searchParams).id ?? 0)];
  if (!item) notFound();
  return <Gallery key={item.id} item={item} />;
}
