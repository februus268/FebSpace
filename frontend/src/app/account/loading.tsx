import { Card } from "@/shared/ui/card";
import { LoadingStatus, Skeleton } from "@/shared/ui/skeleton";

export default function Loading() {
  return (
    <Card className="pad">
      <LoadingStatus>Loading profile…</LoadingStatus>
      <div className="between"><h2>Profile</h2><Skeleton className="w-24 h-7 rounded-full" /></div>
      <div className="grid sm:grid-cols-2 gap-6 my-6 border-y py-6">
        {[0, 1, 2, 3].map(i => (
          <div key={i}>
            <Skeleton className="w-24 h-3 mb-2" />
            <Skeleton className="w-2/3 h-5" />
          </div>
        ))}
      </div>
      <Skeleton className="w-32 h-5" />
    </Card>
  );
}
