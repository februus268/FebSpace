import { artProps } from "./home-art.mjs";
import { Card as Panel } from "@/shared/ui/card";
import { GridPattern } from "@/shared/magicui/grid-pattern";
import { InteractiveHoverButton } from "@/shared/magicui/interactive-hover-button";
import { MotionReveal } from "@/shared/ui/motion-reveal";

// Mirror the two-column hero and the capped storefront width.
const paperSizes = "(min-width: 1320px) 274px, (min-width: 1024px) calc(23vw - 28px), (min-width: 640px) calc(34.2vw - 25px), min(240px, calc(58vw - 47px))";

export function HomeHero() {
  return (
    <Panel asChild>
      <section className="store-intro relative bg-linear-to-br from-white via-white to-blue-100">
        <GridPattern width={32} height={32} className="stroke-blue-400/30 mask-[linear-gradient(to_bottom,transparent_35%,black)] sm:mask-[linear-gradient(to_right,transparent_32%,black)]" />
        <div className="relative z-10">
          <h1>Study notes<br /><span className="text-brand">&amp; templates</span></h1>
          <p className="mt-5 mb-7 text-base sm:text-lg leading-relaxed max-w-[34ch] text-subtle">
            Explore my system design notes, plan your semester or start a résumé with an editable template.
          </p>
          <InteractiveHoverButton href="/shop">Browse the shop</InteractiveHoverButton>
        </div>
        <MotionReveal className="paper-stack">
          <img sizes={paperSizes} {...artProps(2)} alt="" />
          <img sizes={paperSizes} {...artProps(0)} alt="A page on caching from the system design notes"
            fetchPriority="high" />
        </MotionReveal>
      </section>
    </Panel>
  );
}
