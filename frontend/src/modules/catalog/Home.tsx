import { Card as Panel } from "@/shared/ui/card";
import { Button } from "@/shared/ui/button";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card } from "./Card";
import { categories, products, bundle } from "./data";
import { Countdown } from "./Countdown";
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
        <div className="grid gap-5">
          <Panel asChild>
            <section className="p-6 xl:p-7 flex flex-col justify-between gap-6">
              <div>
                <div className="between">
                  <h3>The semester bundle</h3>
                  <span className="text-brand">Save 40%</span>
                </div>
                <p className="note max-w-[285px] mt-1">
                  Six templates: notes, planner, resume, thesis, invoice and
                  habit tracker.
                </p>
              </div>
              <Countdown />
              <div className="between flex-wrap">
                <div className="row">
                  <strong className="large">$30.00</strong>
                  <s className="text-subtle text-lg mt-4">$50.00</s>
                </div>
                <Button asChild variant="secondary">
                  <Link
                    href={"/checkout?buy=" + bundle.id}
                    className="!min-h-11 !px-5"
                  >
                    Get bundle
                  </Link>
                </Button>
              </div>
            </section>
          </Panel>
          <Panel asChild>
            <section className="p-7 flex flex-col justify-between gap-6">
              <div className="between font-medium">
                Downloads this week
                <span className="note">
                  <span className="text-brand">●</span> Live
                </span>
              </div>
              <div className="between !items-end">
                <strong className="large">1,284</strong>
                <div className="flex items-end gap-1.5 w-1/2">
                  {[38, 45, 42, 51, 54, 49, 63].map((height, i) => (
                    <div
                      key={i}
                      style={{ height }}
                      className={
                        "rounded-t flex-1 " + (i === 6 ? "bg-brand" : "bg-line")
                      }
                    />
                  ))}
                </div>
              </div>
              <div className="between border-t border-line pt-4">
                {["documents", "avg rating", "countries"].map((s, i) => (
                  <div key={s}>
                    <b className="text-lg">{[64, 4.9, 37][i]}</b>
                    <p className="note">{s}</p>
                  </div>
                ))}
              </div>
            </section>
          </Panel>
        </div>
      </div>
      <Section title="Shop by category" link="All categories" />
      <div className="grid sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.7fr_1fr] gap-5">
        {categories.slice(1).map((name, i) => (
          <Panel asChild key={name}>
            <Link
              href={"/shop?category=" + (i + 1)}
              className="p-6 relative overflow-hidden h-[300px]"
            >
              <h3>{name}</h3>
              <p className="note">
                {
                  ["22 documents", "12 documents", "18 templates", "12 files"][
                    i
                  ]
                }
              </p>
              <img
                alt=""
                className="absolute top-28 left-[14%] max-w-none shadow-lg"
                style={{ width: [188, 188, 392, 330][i] }}
                src={"/art/home" + [0, 2, 1, 3][i] + ".webp"}
              />
            </Link>
          </Panel>
        ))}
      </div>
      <Section title="Bestselling documents" link="All 64 documents" />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {products.slice(0, 8).map((item) => (
          <Card key={item.id} item={item} home />
        ))}
      </div>
    </>
  );
}
