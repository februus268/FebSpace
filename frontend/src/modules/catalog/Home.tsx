import { Suspense } from "react";
import { PopularSkeleton, ProductGridSkeleton } from "./Skeletons";
import { Card as Panel } from "@/shared/ui/card";
import { Button } from "@/shared/ui/button";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card } from "./Card";
import { categories, money, productUrl } from "./data";
import { listProducts } from "./products";
function Section({ title, link }: { title: string; link: string }) {
  return (
    <div className="between mt-20 mb-7">
      <h2>{title}</h2>
      <Link className="row shrink-0 font-medium" href="/shop">
        {link}
        <ArrowRight size={16} />
      </Link>
    </div>
  );
}
async function Popular() {
  const popular = await listProducts({ limit: "4", sort: "popular" }).catch(() => null);
  if (!popular?.length) return <p className="note">{popular
    ? "No documents have been published yet."
    : "Documents are temporarily unavailable."}</p>;
  return popular.map(item => (
    <Link key={item.id} href={productUrl(item.slug)}
      className="between gap-3 border-t pt-5 hover:text-brand">
      <div className="min-w-0">
        <p className="note mb-1">{categories[item.category]}</p>
        <h3 className="line-clamp-2 break-words">{item.title}</h3>
      </div>
      <strong className="shrink-0">{money(item.price)}</strong>
    </Link>
  ));
}

async function Latest() {
  const products = await listProducts({ limit: "8" }).catch(() => null);
  if (!products?.length) return null;
  return (
    <>
      <Section title="Latest documents" link="View all" />
      <div className="grid min-[370px]:grid-cols-2 xl:grid-cols-4 gap-5">
        {products.map(item => <Card key={item.id} item={item} />)}
      </div>
    </>
  );
}

export default function Home() {
  return (
    <>
      <div className="grid lg:grid-cols-[1.1fr_0.7fr] xl:grid-cols-[846fr_414fr] gap-5">
        <Panel asChild>
          <section className="relative overflow-hidden flex flex-col justify-between p-6 sm:p-10 min-h-[500px] lg:min-h-[572px]">
            <h1 className="text-[clamp(40px,5.3vw,76px)] leading-[1.05] tracking-[-.05em] z-10">
              Documents worth
              <br /> starting from.
            </h1>
            <div className="relative z-10 max-sm:mb-44">
              <p className="text-[17px] leading-[27px] text-subtle max-w-[295px] mb-7">
                Notes, resumes, planners and UI kits that I use myself, cleaned
                up so you can edit them in minutes.
              </p>
              <Button asChild variant="default">
                <Link href="/shop">
                  Browse the shop <ArrowRight size={18} />
                </Link>
              </Button>
            </div>
            <img
              src="/art/home2.webp"
              alt=""
              className="absolute w-[26%] right-[26%] bottom-[-16%] shadow-lg max-sm:bottom-0"
            />
            <img
              src="/art/home0.webp"
              alt=""
              className="absolute w-[30%] right-[4%] bottom-[-9%] max-sm:bottom-0 max-sm:w-[36%] shadow-lg"
            />
          </section>
        </Panel>
        <Panel asChild>
          <section className="p-7 flex flex-col gap-5">
            <h2>Most downloaded</h2>
            <Suspense fallback={<PopularSkeleton />}><Popular /></Suspense>
            <Button asChild className="mt-auto">
              <Link href="/shop">View all documents <ArrowRight size={16} /></Link>
            </Button>
          </section>
        </Panel>
      </div>
      <Section title="Shop by category" link="All categories" />
      <div className="grid sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.7fr_1fr] gap-5">
        {Object.entries(categories).map(([code, name], i) => (
          <Panel asChild key={name}>
            <Link
              href={"/shop?category=" + code}
              className="p-6 relative overflow-hidden h-[300px]"
            >
              <h3>{name}</h3>
              <img
                alt="" loading="lazy" decoding="async"
                className="absolute top-28 left-[14%] max-w-none shadow-lg"
                style={{ width: [188, 188, 392, 330][i] }}
                src={"/art/home" + [0, 2, 1, 3][i] + ".webp"}
              />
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
