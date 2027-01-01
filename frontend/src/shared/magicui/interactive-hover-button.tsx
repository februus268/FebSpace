import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/shared/ui/button";

export function InteractiveHoverButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Button asChild variant="default" className="group relative isolate overflow-hidden">
      <Link href={href}>
        <span aria-hidden className="absolute left-6 -z-10 size-2 rounded-full bg-blue-900 opacity-0 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[60] motion-safe:group-hover:opacity-100" />
        <span className="motion-safe:transition-transform motion-safe:group-hover:-translate-x-1">{children}</span>
        <ArrowRight aria-hidden size={18} className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
      </Link>
    </Button>
  );
}
