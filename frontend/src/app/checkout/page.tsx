import { Suspense } from "react";
import Checkout from "@/modules/checkout/Checkout";
import { Card } from "@/shared/ui/card";
import { LoadingStatus, Skeleton } from "@/shared/ui/skeleton";
import PaymentSkeleton from "./loading";

function SummarySkeleton() {
  return (
    <Card className="pad max-w-xl mx-auto grid gap-5">
      <LoadingStatus>Loading checkout details…</LoadingStatus>
      <h1>Checkout</h1>
      <div className="row border-y py-5">
        <Skeleton className="size-24 shrink-0" />
        <div className="flex-1">
          <Skeleton className="w-4/5 h-6 mb-2" />
          <Skeleton className="w-1/3" />
        </div>
      </div>
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="w-1/2" />
      <Skeleton className="h-[50px] rounded-full" />
      <Skeleton className="w-20" />
    </Card>
  );
}

export default async function CheckoutPage(props: Parameters<typeof Checkout>[0]) {
  const { order, buy } = await props.searchParams;
  return (
    <Suspense key={order ?? buy} fallback={order ? <PaymentSkeleton /> : <SummarySkeleton />}>
      <Checkout {...props} />
    </Suspense>
  );
}
