import { LoadingStatus, Skeleton } from "@/shared/ui/skeleton";

export default function Loading() {
  return (
    <div className="document-detail">
      <LoadingStatus>Loading document details…</LoadingStatus>
      <Skeleton className="hidden sm:block h-5 w-44 mb-6" />
      <div className="document-layout">
        <div>
          <Skeleton className="document-stage h-auto" />
          <div className="flex items-center gap-2 mt-3">
            <Skeleton className="document-thumb" />
            <Skeleton className="document-thumb" />
            <Skeleton className="ml-auto h-11 w-32" />
          </div>
        </div>
        <div>
          <Skeleton className="w-24 h-5" />
          <Skeleton className="h-20 mt-3 mb-4" />
          <Skeleton className="w-1/2 mb-6" />
          <Skeleton />
          <Skeleton className="my-4 w-2/3" />
          <Skeleton className="w-3/4" />
          <Skeleton className="h-10 w-1/3 mt-6" />
          <Skeleton className="h-12 mt-3" />
        </div>
      </div>
      <Skeleton className="mt-10 h-12 w-3/4" />
    </div>
  );
}
