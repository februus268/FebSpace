import { Card } from "@/shared/ui/card";
import { LoadingStatus, Skeleton } from "@/shared/ui/skeleton";

export default function Loading() {
  return (
    <div className="split">
      <LoadingStatus>Loading document details…</LoadingStatus>
      <Card className="p-2">
        <Skeleton className="h-auto aspect-[4/3] rounded-xl" />
        <Skeleton className="h-[42px] mt-2 rounded-full" />
      </Card>
      <Card className="pad">
        <Skeleton className="w-1/3" />
        <Skeleton className="h-10 w-5/6 mt-3 mb-6" />
        <Skeleton />
        <Skeleton className="my-3" />
        <Skeleton className="w-2/3" />
        <div className="grid grid-cols-2 gap-2 my-6">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
        <Skeleton className="h-11 w-1/3 mb-5" />
        <Skeleton className="h-[60px] rounded-full" />
        <Skeleton className="mt-6 w-3/4" />
      </Card>
    </div>
  );
}
