"use client";
import { Card as Panel } from "@/shared/ui/card";
import { Button } from "@/shared/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/shared/ui/tabs";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Product, categories, image, editable, money } from "./data";
import { useCart } from "../cart";
export default function Gallery({ item }: { item: Product }) {
  const [page, setPage] = useState(0),
    [full, setFull] = useState(false);
  const { ids, toggle } = useCart(),
    selected = full ? editable : item,
    notes = item.id === 0;
  const slides = notes
    ? [1, 2, 3, 4, 5].map((i) => "/art/product" + i + ".svg")
    : [image(item)];
  return (
    <div className="split">
      <Panel asChild>
        <section className="p-[7px]">
          <div className="bg-soft rounded-xl aspect-[774/700] relative flex justify-center items-center">
            <img
              className="h-[94%] max-w-[90%] object-contain"
              src={slides[page]}
              alt={item.title + " preview " + (page + 1)}
            />
            {notes && (
              <>
                <Button
                  aria-label="Previous page"
                  className="absolute left-[3%] size-11 !p-0"
                  disabled={!page}
                  onClick={() => setPage(page - 1)}
                >
                  <ArrowLeft size={18} />
                </Button>
                <Button
                  aria-label="Next page"
                  className="absolute right-[3%] size-11 !p-0"
                  disabled={page === 4}
                  onClick={() => setPage(page + 1)}
                >
                  <ArrowRight size={18} />
                </Button>
                <span className="absolute left-[3%] bottom-[3%] note">
                  {page + 1} of 48
                </span>
              </>
            )}
          </div>
          {notes && (
            <div className="grid grid-cols-5 gap-2 mt-2">
              {slides.map((src, i) => (
                <button
                  key={src}
                  onClick={() => setPage(i)}
                  className={
                    "aspect-square rounded-xl bg-soft border-2 " +
                    (page === i ? "border-brand" : "border-transparent")
                  }
                >
                  <img
                    className="h-[83%] mx-auto"
                    src={src}
                    alt={"Page " + (i + 1)}
                  />
                </button>
              ))}
            </div>
          )}
        </section>
      </Panel>
      <Panel asChild>
        <aside className="pad lg:row-span-2">
          <div className="note">
            <Link href="/shop">Shop</Link> /{" "}
            <Link href={"/shop?category=" + item.category}>
              {categories[item.category]}
            </Link>
          </div>
          <h1 className="mt-2">{item.title}</h1>
          <p className="text-subtle text-[17px] leading-[27px] mt-3">
            {notes
              ? "Eight short chapters on how large systems stay fast and stay up, explained with 32 diagrams."
              : item.detail + " · " + item.format}
          </p>
          <p className="font-medium mt-6 mb-2">Version</p>
          <div className="row flex-wrap">
            <Button aria-pressed={!full} onClick={() => setFull(false)}>
              Standard {item.format}
            </Button>
            {notes && (
              <Button aria-pressed={full} onClick={() => setFull(true)}>
                Full Editable Bundle
              </Button>
            )}
          </div>
          <p className="note mt-3">
            {full
              ? "Includes editable source files."
              : notes
                ? "A PDF for reading and printing, in light and dark."
                : "Digital download for personal use."}
          </p>
          <div className="grid grid-cols-2 gap-2 my-6">
            {[
              [notes ? "Pages" : "Contents", notes ? "48" : item.detail],
              ...(notes ? [["File size", full ? "12 MB" : "6.4 MB"]] : []),
              ["Format", full ? "PDF + ZIP" : item.format],
              ["Last updated", "12 Dec 2026"],
            ].map(([k, v]) => (
              <div className="bg-soft rounded-xl py-3 px-4" key={k}>
                <p className="note">{k}</p>
                <h3>{v}</h3>
              </div>
            ))}
          </div>
          <div className="between !items-baseline mb-5">
            <strong className="large">{money(selected.price)}</strong>
            <Link className="note" href="/policies#section3">
              Personal license
            </Link>
          </div>
          <Button asChild variant="default">
            <Link
              className="w-full h-[60px] text-lg font-semibold"
              href={"/checkout?buy=" + selected.id}
            >
              Buy Now
            </Link>
          </Button>
          <Button
            className="w-full mt-2.5 h-[50px]"
            onClick={() => toggle(selected.id)}
          >
            {ids.includes(selected.id) ? "Remove from Cart" : "Add to Cart"}
          </Button>
        </aside>
      </Panel>
      <Panel asChild>
        <section className="pad">
          <Tabs defaultValue="overview" className="gap-0">
            <TabsList
              variant="line"
              className="w-full justify-start border-b mb-7 p-0 gap-4 sm:gap-6"
            >
              <TabsTrigger value="overview">Overview</TabsTrigger>
              {notes && (
                <TabsTrigger value="contents">Table of Contents</TabsTrigger>
              )}
              <TabsTrigger value="faq">FAQ</TabsTrigger>
            </TabsList>
            <TabsContent
              value="overview"
              className="text-[17px] leading-[27px] space-y-4"
            >
              {notes ? (
                <>
                  <p>
                    I wrote these notes while preparing for backend interviews,
                    then kept them because they were useful at work. Each
                    chapter explains one idea, shows it in a diagram and lists
                    when it is the wrong choice.
                  </p>
                  <p>
                    You need to know what a database and an HTTP request are.
                    Nothing beyond that is assumed.
                  </p>
                  <h3 className="mt-7">What is included</h3>
                  {[
                    "8 chapters across 48 pages, each ending with a one-page summary",
                    "32 diagrams drawn in the same notation from start to finish",
                    "A worked example that applies every chapter to a URL shortener",
                    "Light and dark versions, set for A4 printing",
                  ].map((t) => (
                    <p key={t} className="row">
                      <Check className="text-brand shrink-0" size={16} />
                      {t}
                    </p>
                  ))}
                </>
              ) : (
                <p>
                  {item.title} includes {item.detail} in {item.format} format.
                </p>
              )}
            </TabsContent>
            {notes && (
              <TabsContent value="contents" className="text-[17px] space-y-4">
                {[
                  "Load estimates",
                  "Load balancing",
                  "Caching",
                  "Message queues",
                  "Databases",
                  "Replication",
                  "Partitioning",
                  "URL shortener",
                ].map((t, i) => (
                  <p key={t}>
                    {i + 1}. {t}
                  </p>
                ))}
              </TabsContent>
            )}
            <TabsContent value="faq" className="text-[17px] space-y-4">
              <h3>Where is my download link?</h3>
              <p>In your receipt email and in your account.</p>
              <Link className="text-brand" href="/policies">
                License and refund policy
              </Link>
            </TabsContent>
          </Tabs>
        </section>
      </Panel>
    </div>
  );
}
