import { cn } from "@/shared/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("shimmer relative overflow-hidden rounded-lg bg-zinc-100 h-4", className)} />;
}

export function LoadingStatus({ children }: { children: React.ReactNode }) {
  return <span data-loading="" className="sr-only" role="status">{children}</span>;
}
