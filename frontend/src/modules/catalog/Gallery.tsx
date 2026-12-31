"use client";
import { NumberTicker } from "@/shared/magicui/number-ticker";

import { Card as Panel } from "@/shared/ui/card";
import { Button } from "@/shared/ui/button";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { type Product, categories, mediaUrl, money } from "./data";
import { Cover } from "./Cover";

export default function Gallery({ item, owned, pending }: { item: Product; owned?: string; pending: boolean }) {
  const preview = mediaUrl(item.previewUrl);
  const updated = new Date(item.updatedAt).toLocaleDateString("en-GB", {
    dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh",
  });
  return (
    <div className="split">
      <Panel asChild>
        <section className="p-2">
          <div className="bg-soft rounded-xl aspect-[4/3] overflow-hidden">
            <Cover item={item} size="large" />
          </div>
          {preview && (
            <Button asChild className="w-full mt-2">
              <a href={preview} target="_blank" rel="noopener noreferrer">
                Open preview <ExternalLink size={16} />
              </a>
            </Button>
          )}
        </section>
      </Panel>
      <Panel asChild>
        <aside className="pad">
          <div className="category-label note">
            <Link href="/shop">Shop</Link> /{" "}
            <Link href={"/shop?category=" + item.category}>{categories[item.category]}</Link>
          </div>
          <h1 className="mt-3 break-words">{item.title}</h1>
          <p className="text-subtle text-base leading-7 mt-4 whitespace-pre-wrap break-words">
            {item.description}
          </p>
          <dl className="grid grid-cols-2 gap-3 my-6 border-y py-4">
            {[["Downloads", item.downloadCount], ["Last updated", updated]].map(([label, value]) => (
              <div className="grid gap-1" key={label}>
                <dt className="note">{label}</dt>
                <dd className="font-medium tabular-nums">{typeof value === "number" ? <NumberTicker value={value} /> : value}</dd>
              </div>
            ))}
          </dl>
          <div className="between flex-wrap mb-5">
            <strong className="large">{money(item.price)}</strong>
            <Link className="note" href="/policies#section3">Personal license</Link>
          </div>
          <div className="purchase-bar">
            {owned ? (
              <Button asChild variant="default" className="w-full">
                <a href={`/account/orders/${owned}/download`} download>Download</a>
              </Button>
            ) : (
              <Button asChild variant="default">
                <Link className="w-full h-12 text-base" href={"/checkout?buy=" + item.id}>
                  {pending ? "Resume payment" : item.price ? "Buy now" : "Get document"}
                </Link>
              </Button>
            )}
          </div>
          <p className="note mt-6">
            Completed purchases are available in <Link className="text-brand" href="/account/orders">My orders</Link>.
          </p>
        </aside>
      </Panel>
    </div>
  );
}
