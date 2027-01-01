import { T } from "@/shared/language";
import { artProps } from "./home-art.mjs";
import { Card as Panel } from "@/shared/ui/card";
import { GridPattern } from "@/shared/magicui/grid-pattern";
import { InteractiveHoverButton } from "@/shared/magicui/interactive-hover-button";
import { MotionReveal } from "@/shared/ui/motion-reveal";

export function HomeHero() {
  return (
    <Panel asChild>
      <section className="store-intro relative bg-linear-to-br from-white via-white to-blue-100">
        <GridPattern width={32} height={32} className="stroke-blue-400/30 mask-[linear-gradient(to_bottom,transparent_35%,black)] sm:mask-[linear-gradient(to_right,transparent_32%,black)]" />
        <div className="relative z-10">
          <h1><T en="Study notes" vi="Tài liệu" /><br /><span className="text-brand"><T en="&amp; templates" vi="và biểu mẫu" /></span></h1>
          <p className="mt-5 mb-7 text-base sm:text-lg leading-relaxed max-w-[34ch] text-subtle">
            <T en="Explore my system design notes, plan your semester or start a résumé with an editable template." vi="Tìm tài liệu ôn thi, ghi chú công nghệ và biểu mẫu cho việc học tập của bạn." />
          </p>
          <InteractiveHoverButton href="/shop"><T en="Browse the shop" vi="Xem tài liệu" /></InteractiveHoverButton>
        </div>
        <MotionReveal className="paper-stack">
          <img {...artProps(2)} alt="" />
          <img {...artProps(0)} alt="A page on caching from the system design notes"
            fetchPriority="high" />
        </MotionReveal>
      </section>
    </Panel>
  );
}
