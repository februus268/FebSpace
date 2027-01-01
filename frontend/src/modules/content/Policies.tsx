import { Card as Panel } from "@/shared/ui/card";
import { vietnamese } from "@/lib/language";
import policies from "./policies.json";
import { Footer } from "@/shared/brand";

export default async function Policies() {
  const vi = await vietnamese();
  const data = policies[vi ? "vi" : "en"];
  return (
    <>
      <h1 className="mt-4 mb-7">{vi ? "Chính sách và điều khoản" : "Policies & legal"}</h1>
      <div className="grid lg:grid-cols-[320px_1fr] gap-5 items-start">
        <Panel asChild>
          <nav className="p-6 lg:sticky top-5 text-subtle">
            <b className="text-ink">{vi ? "Nội dung" : "On this page"}</b>
            {data.map(({ title }, i) => (
              <a
                className="block py-3 px-4 -mx-3 mt-1 rounded-lg hover:bg-soft"
                key={title}
                href={"#section" + (i + 1)}
              >
                0{i + 1}. {title}
              </a>
            ))}
            <div className="border-t border-line mt-4 pt-6">
              <span className="note">
                {vi ? "Cập nhật tháng 1/2027" : "Updated Jan 2027"}
              </span>
            </div>
          </nav>
        </Panel>
        <Panel asChild>
          <article className="p-5 md:px-16 md:py-14 text-base leading-[1.65]">
            {data.map(({ title, intro, parts }, i) => (
              <section
                key={title}
                id={"section" + (i + 1)}
                className="py-14 last:pb-4 border-b last:border-none border-line grid grid-cols-[32px_minmax(0,1fr)] sm:grid-cols-[72px_1fr] gap-y-7"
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
              </section>
            ))}
          </article>
        </Panel>
      </div>
      <Footer />
    </>
  );
}
