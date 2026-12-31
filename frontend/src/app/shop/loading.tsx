import { ProductGridSkeleton } from "@/modules/catalog/Skeletons";
import { Skeleton } from "@/shared/ui/skeleton";

export default function Loading() {
  return (
    <div className="max-w-[1248px] mx-auto pt-5">
      <div className="between flex-wrap gap-5 mb-6">
        <Skeleton className="h-10 sm:h-[60px] w-72 max-w-full" />
        <Skeleton className="h-11 w-80 max-w-full rounded-full" />
      </div>
      <div className="grid lg:grid-cols-[240px_minmax(0,1fr)] gap-5">
        <Skeleton className="h-48 lg:h-[660px] rounded-[20px]" />
        <ProductGridSkeleton />
      </div>
    </div>
  );
}
