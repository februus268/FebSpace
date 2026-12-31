import { Card } from "@/shared/ui/card";
import { LoadingStatus, Skeleton } from "@/shared/ui/skeleton";

export function ProductGridSkeleton({ home = false }: { home?: boolean }) {
  return (
    <div className={home ? "grid min-[370px]:grid-cols-2 xl:grid-cols-4 gap-5" : "grid min-[370px]:grid-cols-2 xl:grid-cols-3 gap-5"}>
      <LoadingStatus>Loading documents…</LoadingStatus>
      {Array.from({ length: home ? 8 : 12 }, (_, i) => (
        <Card className="p-2" key={i}>
          <Skeleton className="h-auto aspect-[4/3] rounded-xl" />
          <div className="pt-4 px-2.5 pb-2">
            <div className="between">
              <Skeleton className="h-7 w-1/3 rounded-full" />
              <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="my-4 h-6 w-4/5" />
            <div className="card-actions between gap-2 flex-wrap">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-[42px] w-24 max-sm:w-full rounded-full" />
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

export function PopularSkeleton() {
  return (
    <>
      <LoadingStatus>Loading popular documents…</LoadingStatus>
      {[0, 1, 2, 3].map(i => (
        <div key={i} className="between border-t pt-5">
          <div className="w-2/3">
            <Skeleton className="h-3 w-1/2 mb-2" />
            <Skeleton className="h-6" />
          </div>
          <Skeleton className="w-1/5" />
        </div>
      ))}
    </>
  );
}
