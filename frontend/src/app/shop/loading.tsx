import { ProductGridSkeleton } from "@/modules/catalog/Skeletons";
import { Skeleton } from "@/shared/ui/skeleton";

export default function Loading() {
  return (
    <div className="pt-4">
      <div className="between flex-wrap gap-5 mb-6">
        <Skeleton className="h-10 sm:h-[52px] w-72 max-w-full" />
        <Skeleton className="h-11 w-80 max-w-full rounded-[10px]" />
      </div>
      <div className="grid lg:grid-cols-[240px_minmax(0,1fr)] gap-5">
        <Skeleton className="h-11 lg:h-[660px] rounded-[20px]" />
        <ProductGridSkeleton />
      </div>
    </div>
  );
}
