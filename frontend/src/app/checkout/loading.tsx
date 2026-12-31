import { Card } from "@/shared/ui/card";
import { LoadingStatus, Skeleton } from "@/shared/ui/skeleton";

export default function Loading() {
  return (
    <Card className="pad max-w-2xl mx-auto grid gap-5 justify-items-center">
      <LoadingStatus>Loading payment details…</LoadingStatus>
      <Skeleton className="w-24" />
      <Skeleton className="w-4/5 h-10" />
      <Skeleton className="w-1/3 h-12" />
      <Skeleton className="w-full max-w-[280px] h-auto aspect-square rounded-xl" />
      <Skeleton className="w-1/2" />
      <Skeleton className="w-36 h-[50px] rounded-full" />
      <Skeleton className="w-3/4 h-3" />
    </Card>
  );
}
