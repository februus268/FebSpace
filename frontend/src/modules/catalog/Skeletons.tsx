import { T } from "@/shared/language";
import { Card } from "@/shared/ui/card";
import { LoadingStatus, Skeleton } from "@/shared/ui/skeleton";

export function ProductGridSkeleton({ home = false }: { home?: boolean }) {
  return (
    <div className={home ? "latest-grid" : "shop-grid"}>
      <LoadingStatus><T en="Loading documents…" vi="Đang tải tài liệu…" /></LoadingStatus>
      {Array.from({ length: home ? 8 : 12 }, (_, i) => (
        <Card className="p-2" key={i}>
          <Skeleton className="h-auto aspect-[2/3] rounded-xl" />
          <div className="pt-4 px-2 sm:px-3 pb-2 sm:pb-3">
            <div className="between">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="my-4 h-6 w-4/5" />
            <div className="card-actions between gap-2 flex-wrap">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-11 w-24 max-sm:w-full rounded-lg" />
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
      <LoadingStatus><T en="Loading popular documents…" vi="Đang tải tài liệu phổ biến…" /></LoadingStatus>
      {[0, 1, 2, 3].map(i => (
        <div key={i} className="between border-t py-4">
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
