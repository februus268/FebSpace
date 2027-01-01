"use client";

import { RatingInput, Stars } from "./Rating";
import { useActionState, useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronDown, FileText, KeyRound, Mail } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { Button } from "@/shared/ui/button";
import { categories, type Product } from "./data";
import { ProductPreview } from "./ProductPreview";
import { publishReview } from "./detail-actions";

export type Reviews = {
  reviewCount: number;
  ratingValue: number | null;
  items: { rating: number; body: string; updatedAt: string }[];
};

const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });

function Overview({ item }: { item: Product }) {
  const specs = [
    { icon: FileText, label: "Category", value: categories[item.category] },
    { icon: Mail, label: "Delivery", value: "Email & My orders" },
    { icon: CalendarDays, label: "Last updated", value: date.format(new Date(item.updatedAt)) },
    { icon: KeyRound, label: "License", value: <Link href="/policies#section3" className="underline underline-offset-4 decoration-line">Personal</Link> },
  ];
  return (
    <>
      <h2>Document details</h2>
      <dl className="mt-6 grid grid-cols-2 gap-y-6 sm:grid-cols-4">
        {specs.map(({ icon: Icon, label, value }) => (
          <div key={label} className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 pr-2 sm:not-first:border-l sm:not-first:pl-5 lg:not-first:pl-8">
            <Icon size={18} className="mt-1 row-span-2 text-subtle max-[380px]:hidden" />
            <dt className="text-subtle max-[380px]:col-span-full">{label}</dt>
            <dd className="font-medium sm:text-base max-[380px]:col-span-full">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function ReviewForm({ id }: { id: string }) {
  const [message, action, busy] = useActionState(publishReview.bind(null, id), "");
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  return (
    <form action={action} className="grid min-w-0 max-w-xl gap-3 my-6">
      <RatingInput value={rating} onChange={setRating} />
      <textarea aria-label="Your review" name="body" required maxLength={1500} rows={4}
        value={body} onChange={event => setBody(event.target.value)}
        className="min-w-0 rounded-lg border p-3" placeholder="What helped you, and what was missing?" />
      <Button variant="default" loading={busy} className="justify-self-start">Save or update review</Button>
      <p role="status">{message}</p>
    </form>
  );
}

function ReviewList({ reviews }: { reviews: Reviews | null }) {
  if (!reviews) return <p className="text-subtle mt-3">Reviews are temporarily unavailable.</p>;
  if (!reviews.reviewCount) return <p className="text-subtle mt-3">No reviews yet.</p>;
  return (
    <>
      <p className="mt-3">{reviews.ratingValue} / 5 from {reviews.reviewCount} verified {reviews.reviewCount === 1 ? "buyer" : "buyers"}</p>
      {reviews.items.map((entry, i) => (
        <article key={i} className="border-t mt-5 pt-5">
          <div className="flex items-center gap-2">
            <Stars value={entry.rating} />
            <span className="text-subtle ml-2">{date.format(new Date(entry.updatedAt))}</span>
          </div>
          <p className="mt-3 max-w-prose text-base whitespace-pre-wrap break-words">{entry.body}</p>
        </article>
      ))}
    </>
  );
}

const questions = [
  ["How do I get my document?", <>Once your order is complete, check your email or open <Link className="text-brand" href="/account/orders">My orders</Link> to download your document.</>],
  ["Can I download it again?", "Yes. Sign in with the account you used for your order and open My orders."],
  ["Can I share my copy?", <>The <Link href="/policies#section3" className="text-brand">personal license</Link> covers one person. You can print your copy for yourself. Sharing or reselling the file is not allowed.</>],
] as const;

export function ProductInfo({ item, reviews, owned, tab, select }: {
  item: Product; reviews: Reviews | null; owned?: string; tab: string; select: (value: string) => void;
}) {
  return (
    <Tabs id="document-info" value={tab} onValueChange={select} className="document-info scroll-mt-5">
      <TabsList variant="line" aria-label="Document information"
        className="w-full justify-between sm:justify-start sm:gap-10 p-0 border-b group-data-[orientation=horizontal]/tabs:h-12">
        {["Overview", "Contents", "Reviews", "FAQ"].map(label => (
          <TabsTrigger value={label} key={label}
            className="text-[13px] sm:text-base text-subtle motion-safe:transition-colors data-[state=active]:!text-brand">{label}</TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="Overview"><Overview item={item} /></TabsContent>
      <TabsContent value="Contents">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h2>Inside this document</h2>
          {item.previewUrl && <ProductPreview src={item.previewUrl}
            sources={item.previewUrls?.length ? item.previewUrls : [item.previewUrl]} title={item.title} />}
        </div>
        {item.previewUrl && !item.previewIsPdf ? (
          <div className="mt-6 mx-auto grid max-w-3xl gap-6">
            {(item.previewUrls?.length ? item.previewUrls : [item.previewUrl]).map((src, index) => (
              <img key={src} src={src} alt={`${item.title} sample image ${index + 1}`}
                loading="lazy" className="block h-auto w-full border shadow-sm" />
            ))}
          </div>
        ) : (
          <p className="mt-4 max-w-prose text-base leading-7 whitespace-pre-wrap break-words">
            {item.description.replace(/^[-*] /gm, "• ").replace(/^> /gm, "")}
          </p>
        )}
      </TabsContent>
      <TabsContent value="Reviews">
        <h2>Customer reviews</h2>
        {owned ? <ReviewForm id={item.id} /> : <p className="mt-2 text-subtle">Only verified buyers can leave a review.</p>}
        <ReviewList reviews={reviews} />
      </TabsContent>
      <TabsContent value="FAQ">
        <h2>Frequently asked questions</h2>
        {questions.map(([question, answer]) => (
          <details className="group border-b py-4" key={question}>
            <summary className="flex items-center justify-between gap-3 min-h-8 font-medium text-base">
              {question}<ChevronDown size={18} className="group-open:rotate-180" />
            </summary>
            <p className="max-w-prose text-subtle mt-2 leading-6">{answer}</p>
          </details>
        ))}
      </TabsContent>
    </Tabs>
  );
}
