import { Card } from "@/shared/ui/card";
import { LoadingStatus, Skeleton } from "@/shared/ui/skeleton";

export default function Loading() {
  return (
    <Card className="pad">
      <LoadingStatus>Loading orders…</LoadingStatus>
      <h2 className="mb-5">My orders</h2>
      {[0, 1, 2, 3, 4].map(i => (
        <div key={i} className="grid gap-3 border-t py-5 sm:grid-cols-[minmax(0,1fr)_auto] items-center">
          <div>
            <Skeleton className="w-4/5 h-6" />
            <Skeleton className="w-3/5 h-4 mt-2" />
          </div>
          <div className="row gap-3 flex-wrap">
            <Skeleton className="w-20 h-7 rounded-full" />
            <Skeleton className="w-16" />
            <Skeleton className="w-28 h-[42px] rounded-full" />
          </div>
        </div>
      ))}
    </Card>
  );
}
