"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, CreditCard, Info, Mail, Star } from "lucide-react";
import { categories } from "./data";
import { ProductGallery } from "./ProductGallery";
import { ProductInfo, type Reviews } from "./ProductInfo";
import { PurchaseBar, type PurchaseProps } from "./PurchaseBar";

function Description({ text }: { text: string }) {
  return (
    <div className="grid gap-3 mt-5 text-base leading-6 whitespace-pre-line">
      {text.split(/\r?\n/).filter(Boolean).map((line, i) => {
        if (/^[-*] /.test(line)) return (
          <p key={i} className="flex items-start gap-3">
            <Check size={18} className="mt-1 text-subtle" />{line.slice(2)}
          </p>
        );
        if (line.startsWith("> ")) return (
          <p key={i} className="flex items-start gap-3 text-subtle">
            <Info size={18} className="mt-1" />{line.slice(2)}
          </p>
        );
        return <p key={i}>{line}</p>;
      })}
    </div>
  );
}

export default function Gallery(props: PurchaseProps & { reviews: Reviews | null }) {
  const { item, reviews, owned } = props;
  const [tab, select] = useState("Overview");
  const category = categories[item.category];
  return (
    <div className="document-detail">
      <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-2 text-subtle mb-6">
        <Link href="/">Home</Link><ChevronRight size={16} />
        <Link href="/shop">Shop</Link><ChevronRight size={16} />
        <Link href={"/shop?category=" + item.category}>{category}</Link>
      </nav>
      <div className="document-layout">
        <ProductGallery item={item} />
        <section className="min-w-0 [overflow-wrap:anywhere]">
          <Link href={"/shop?category=" + item.category} className="category-label text-brand font-medium sm:hidden!">{category}</Link>
          <h1 className="mt-2 sm:mt-0 text-balance">{item.title}</h1>
          <div className="flex flex-wrap gap-x-3 gap-y-1 items-center mt-3 text-subtle tabular-nums">
            <span>{item.downloadCount.toLocaleString("en-US")} {item.downloadCount === 1 ? "download" : "downloads"}</span>
            <span aria-hidden>·</span>
            <a href="#document-info" onClick={() => select("Reviews")} className="flex items-center gap-1 underline underline-offset-4 decoration-line hover:decoration-current">
              {reviews?.reviewCount ? <><Star size={16} className="fill-amber-400 text-amber-600" />{reviews.ratingValue} / 5 ({reviews.reviewCount})</>
                : owned ? "Write a review" : reviews ? "No reviews yet" : "Reviews"}
            </a>
          </div>
          <Description text={item.description} />
          <PurchaseBar {...props} />
          <div className="mt-4 flex items-center flex-wrap gap-3 text-subtle">
            {item.price > 0 && !owned && <span className="flex items-center gap-2 border-r pr-3"><CreditCard size={18} />VietQR via PayOS</span>}
            <span className="flex items-center gap-2"><Mail size={18} />Email delivery</span>
            {owned && <Link href="/account/orders" className="text-brand">My orders</Link>}
          </div>
        </section>
      </div>
      <ProductInfo item={item} reviews={reviews} owned={owned} tab={tab} select={select} />
    </div>
  );
}
