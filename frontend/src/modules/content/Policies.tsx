import { Card as Panel } from "@/shared/ui/card";
import data from "./policies.json";
import { Footer } from "@/shared/brand";
import { Download, RotateCcw } from "lucide-react";
export default function Policies() {
  return (
    <>
      <h1 className="mt-4 mb-7">Policies & Legal</h1>
      <div className="grid lg:grid-cols-[320px_1fr] gap-5 items-start">
        <Panel asChild>
          <nav className="p-6 lg:sticky top-5 text-subtle">
            <b className="text-ink">On this page</b>
            {data.map(({ title }, i) => (
              <a
                className="block py-3 px-4 -mx-3 mt-1 rounded-full hover:bg-blue-50 first-of-type:bg-blue-50 first-of-type:text-brand"
                key={title}
                href={"#section" + (i + 1)}
              >
                0{i + 1}. {title}
              </a>
            ))}
            <div className="border-t border-line mt-4 pt-6">
              <span className="border border-line rounded-full px-3 py-1.5 note">
                Last Updated: Dec 2026
              </span>
            </div>
          </nav>
        </Panel>
        <Panel asChild>
          <article className="p-5 md:px-16 md:py-14 text-[17px] leading-[1.65]">
            <div className="border border-blue-200 bg-blue-50 p-6 md:p-8 rounded-xl">
              <h3>The short version</h3>
              <div className="row mt-3">
                <Download size={17} className="shrink-0 text-brand" />
                <p>
                  <b>Instant delivery.</b> Your files arrive by email as soon as
                  your payment clears.
                </p>
              </div>
              <div className="row mt-3">
                <RotateCcw size={17} className="shrink-0 text-brand" />
                <p>
                  <b>No refunds after download.</b> Once you download a file,
                  the purchase is final. If a file is faulty, we fix it or
                  refund you.
                </p>
              </div>
            </div>
            {data.map(({ title, intro, parts, table }, i) => (
              <section
                key={title}
                id={"section" + (i + 1)}
                className="py-14 last:pb-4 border-b last:border-none border-line grid grid-cols-[32px_1fr] sm:grid-cols-[72px_1fr] gap-y-7"
              >
                <span className="text-subtle pt-1">0{i + 1}</span>
                <div>
                  <h2 className="mb-4">{title}</h2>
                  {intro}
                </div>
                {parts.map(([name, text], j) => (
                  <div key={name} className="contents">
                    <span className="text-subtle text-sm">
                      {i + 1}.{j + 1}
                    </span>
                    <div>
                      <h3>{name}</h3>
                      <p className="text-subtle">{text}</p>
                    </div>
                  </div>
                ))}
                {table && (
                  <div className="col-span-2 sm:col-span-1 sm:col-start-2 rounded-xl border border-line px-2 sm:px-6 text-xs sm:text-sm">
                    {table.map(([name, ...values], j) => (
                      <div
                        key={name}
                        className={
                          "grid grid-cols-[2fr_1fr_1fr] gap-1 py-4 border-b last:border-none border-line " +
                          (!j ? "font-semibold" : "")
                        }
                      >
                        <span>{name}</span>
                        {values.map((v, k) => (
                          <span key={k}>
                            {v === "Allowed" ? (
                              <span className="text-brand">✓ </span>
                            ) : v === "Not allowed" ? (
                              "– "
                            ) : (
                              ""
                            )}
                            {v}
                          </span>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </article>
        </Panel>
      </div>
      <Footer />
    </>
  );
}
