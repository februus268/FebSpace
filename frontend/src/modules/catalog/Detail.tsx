import { Editions } from "./Editions";
import { api } from "@/lib/api";
import { getSession } from "../auth/session";
import type { Order } from "../checkout/orders";
import { notFound } from "next/navigation";
import Gallery from "./Gallery";
import { origin } from "@/lib/seo";
import { vietnamese } from "@/lib/language";
import { Card } from "./Card";
import { productUrl, type Product } from "./data";
import { findProduct, storefrontProduct } from "./products";
import type { Reviews, Mine } from "./Reviews";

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
  const [order, reviews, saved, related, mine, vi] = await Promise.all([
    customer ? api<Order | null>("orders/product/" + item.id) : null,
    api<Reviews>("products/" + item.id + "/reviews?limit=20", { auth: false }).catch(() => null),
    customer ? isSaved(item.id).catch(() => null) : null,
    api<Product[]>("products/"+item.id+"/related", { auth:false }).catch(()=>[]),
    customer ? api<Mine|null>("me/reviews/"+item.id).catch(()=>null) : null,
    vietnamese(),
  ]);
  const url = origin + productUrl(item.slug);
  const schema = [
    { "@context":"https://schema.org", "@type":"Product", name:item.title, description:item.description, url,
      image:item.coverImageUrl ? origin + item.coverImageUrl : undefined,
      offers:{"@type":"Offer",price:item.price,priceCurrency:"VND",availability:"https://schema.org/InStock",url},
      aggregateRating: reviews?.reviewCount ? {"@type":"AggregateRating",ratingValue:reviews.ratingValue,reviewCount:reviews.reviewCount} : undefined },
    { "@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:
      [["FebSpace",origin],[vi?"Cửa hàng":"Shop",origin+"/shop"],[item.title,url]].map(([name,item],i)=>({"@type":"ListItem",name,item,position:i+1})) },
  ];
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}} />
    <Gallery customer={customer} mine={mine} key={item.id} item={item} reviews={reviews} saved={saved} guest={!session}
    owned={order?.status === "COMPLETED" && !order.refunded ? order.id : undefined}
    pending={order?.status === "PENDING"}><Editions id={item.id} /></Gallery>
    {related.length>0 && <section className="document-detail">
      <h2 className="mb-5">{vi ? "Tài liệu liên quan" : "Related documents"}</h2>
      <div className="latest-grid">{related.map(row=><Card key={row.id} item={storefrontProduct(row)} />)}</div>
    </section>}
  </>;
}
