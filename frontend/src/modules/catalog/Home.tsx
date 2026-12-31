import { Suspense } from "react";
import { PopularSkeleton, ProductGridSkeleton } from "./Skeletons";
import { Card as Panel } from "@/shared/ui/card";
import { Button } from "@/shared/ui/button";
import { MotionReveal } from "@/shared/ui/motion-reveal";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card } from "./Card";
import { categories, money, productUrl } from "./data";
import { listProducts } from "./products";

const artwork = { TECH: 0, ACADEMIC: 1, TEMPLATE: 3, CAREER: 2 };

function Section({ title, link }: { title: string; link: string }) {
  return (
    <div className="between flex-wrap mt-10 mb-4 sm:mt-16 sm:mb-6">
      <h2>{title}</h2>
      <Link className="row text-subtle font-medium min-h-10" href="/shop">
        {link} <ArrowRight size={16} />
      </Link>
    </div>
  );
}

async function Popular() {
  const popular = await listProducts({ limit: "4", sort: "popular" }).catch(() => null);
  if (!popular?.length) return (
    <p className="text-subtle border-y py-6 flex-1 grid content-center text-center px-4">
      {popular ? "No documents have been published yet. Check back for the first release." : "Documents are temporarily unavailable."}
    </p>
  );
  return (
    <ol>
      {popular.map(item => (
        <li key={item.id}>
          <Link href={productUrl(item.slug)} className="between gap-3 border-t py-4">
            <div className="min-w-0">
              <p className="category-label note mb-1">{categories[item.category]}</p>
              <h3 className="line-clamp-2 break-words text-base">{item.title}</h3>
            </div>
            <strong className="shrink-0">{money(item.price)}</strong>
          </Link>
        </li>
      ))}
    </ol>
  );
}

async function Latest() {
  const products = await listProducts({ limit: "8" }).catch(() => null);
  if (!products?.length) return null;
  return (
    <>
      <Section title="Latest documents" link="View all" />
      <div className="latest-grid">
        {products.map(item => <Card key={item.id} item={item} />)}
      </div>
    </>
  );
}

export default function Home() {
  return (
    <>
      <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(340px,1fr)] gap-5">
        <Panel asChild>
          <section className="store-intro">
            <div className="relative z-10">
              <h1>Study notes<br /> &amp; templates</h1>
              <p className="mt-5 mb-7 text-base sm:text-lg leading-relaxed max-w-[34ch] text-subtle">
                Explore my system design notes, plan your semester or start a résumé with an editable template.
              </p>
              <Button asChild variant="default">
                <Link href="/shop">Browse the shop <ArrowRight size={18} /></Link>
              </Button>
            </div>
            <MotionReveal className="paper-stack">
              <img src="/art/home2.webp" alt="" width={552} height={781} />
              <img src="/art/home0.webp" alt="A page on caching from the system design notes"
                width={552} height={781} fetchPriority="high" />
            </MotionReveal>
          </section>
        </Panel>
        <Panel asChild>
          <section className="p-5 sm:p-7 flex flex-col gap-4">
            <h2>Most downloaded</h2>
            <Suspense fallback={<PopularSkeleton />}><Popular /></Suspense>
            <Button asChild className="mt-auto">
              <Link href="/shop">View all documents <ArrowRight size={16} /></Link>
            </Button>
          </section>
        </Panel>
      </div>
      <Section title="Shop by category" link="All categories" />
      <div className="grid grid-cols-2 lg:grid-cols-[1fr_1.3fr_1.3fr_1fr] gap-3 sm:gap-5">
        {Object.entries(categories).map(([code, name]) => (
          <Panel asChild key={code}>
            <Link href={"/shop?category=" + code} className="category-card">
              <h3 className="category-label">{name}</h3>
              <img alt="" loading="lazy" decoding="async" src={"/art/home" + artwork[code as keyof typeof artwork] + ".webp"} />
            </Link>
          </Panel>
        ))}
      </div>
      <Suspense fallback={<>
        <Section title="Latest documents" link="View all" />
        <ProductGridSkeleton home />
      </>}>
        <Latest />
      </Suspense>
    </>
  );
}
