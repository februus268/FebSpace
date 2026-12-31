import { Card } from "@/shared/ui/card";
import { LoadingStatus, Skeleton } from "@/shared/ui/skeleton";

export default function Loading() {
  return (
    <div data-standalone className="grid gap-5 pt-4 pb-20 items-start lg:grid-cols-[215px_minmax(0,1fr)]">
      <LoadingStatus>Loading dashboard…</LoadingStatus>
      <Card className="p-3 flex gap-3 lg:grid">
        {[0, 1, 2, 3, 4].map(i => <Skeleton key={i} className="w-full h-8" />)}
      </Card>
      <div className="grid gap-5">
        <div className="between"><Skeleton className="w-1/3 h-10" /><Skeleton className="w-36 h-[50px] rounded-full" /></div>
        <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(220px,1fr)] gap-5">
          <Card className="pad">
            <Skeleton className="w-1/2 h-10" />
            <Skeleton className="w-1/3 h-9 my-6" />
            <Skeleton className="h-44" />
            <Skeleton className="mt-6 w-2/3" />
          </Card>
          <div className="grid sm:grid-cols-3 lg:grid-cols-1 gap-4">
            {[0, 1, 2].map(i => (
              <Card key={i} className="p-5">
                <Skeleton className="w-1/2 mb-2" />
                <Skeleton className="w-3/4 h-8" />
              </Card>
            ))}
          </div>
        </div>
        <Card className="pad">
          {[0, 1, 2, 3, 4].map(i => (
            <div className="between py-4 border-b" key={i}><Skeleton className="w-2/3" /><Skeleton className="w-1/5" /></div>
          ))}
        </Card>
      </div>
    </div>
  );
}
