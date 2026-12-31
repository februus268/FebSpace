import { QueryForm } from "@/shared/ui/query-form";
import { Suspense } from "react";
import { LoadingStatus, Skeleton } from "@/shared/ui/skeleton";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Check } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Card } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";

type Tracking = {
  id: string;
  orderCode: string;
  productTitle: string;
  amount: number;
  status: "PENDING" | "COMPLETED" | "CANCELLED";
  refunded: boolean;
  createdAt: string;
  completedAt: string | null;
  paidAt: string | null;
  deliveredAt: string | null;
};

const date = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const statuses = { PENDING: "Pending", COMPLETED: "Completed", CANCELLED: "Cancelled" };

function Timeline({ order }: { order: Tracking }) {
  const closed = order.refunded || order.status === "CANCELLED";
  const events = [
    { label: "Order placed", at: order.createdAt },
    order.amount === 0
      ? { label: "Order completed", at: order.completedAt }
      : { label: "Payment received", at: order.paidAt },
    { label: "Files emailed", at: order.deliveredAt },
  ];
  return (
    <div className="grid md:grid-cols-[1fr_2fr] gap-6 border-t mt-6 pt-6">
      <div>
        <div className="row mb-2 flex-wrap">
          <h3>{order.orderCode}</h3>
          <span className="rounded-full bg-soft px-3 py-1 text-sm">
            {order.refunded ? "Refunded" : statuses[order.status]}
          </span>
        </div>
        <p className="break-words">{order.productTitle}</p>
        <p className="note">{order.amount === 0 ? "Free" : currency.format(order.amount)}</p>
        {!closed && order.status === "PENDING" && (
          <Link className="text-brand" href={"/checkout?order=" + order.id}>Resume payment</Link>
        )}
        {!closed && order.status === "COMPLETED" && (
          <a className="text-brand" href={`/account/orders/${order.id}/download`} download>Download</a>
        )}
      </div>
      <ol className="grid sm:grid-cols-3 gap-4">
        {events.map(({ label, at }, index) => (
          <li key={label}>
            <div className="row mb-2" aria-hidden="true">
              <span className={"size-[18px] rounded-full border " + (at ? "bg-brand text-white" : "border-subtle")}>
                {at && <Check size={16} />}
              </span>
              {index < events.length - 1 && (
                <span className={"hidden sm:block flex-1 h-px " + (events[index + 1].at ? "bg-brand" : "bg-line")} />
              )}
            </div>
            {label}
            <p className="note">
              {at ? <time dateTime={at}>{date.format(new Date(at))} (ICT)</time>
                : closed ? "Not recorded" : "Not yet"}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

async function Result({ code }: { code: string }) {
  let order: Tracking | undefined;
  let error = "";
  if (code && !/^FS-[0-9A-F]{8}$/.test(code)) {
    error = "Enter FS- followed by the eight characters from your order code.";
  } else if (code) {
    try {
      order = await api<Tracking>("orders/track/" + code);
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      if (status === 401) redirect("/login?error=session&next=track-order");
      error = status === 404 ? "No matching order for this account. Check your order code."
        : status === 403 ? "Order tracking is available to customer accounts only."
        : "Unable to load your order. Please try again later.";
    }
  }
  return order ? <Timeline order={order} /> : <p role="alert" className="pt-5">{error}</p>;
}

function TimelineSkeleton() {
  return (
    <div className="grid md:grid-cols-[1fr_2fr] gap-6 border-t mt-6 pt-6">
      <LoadingStatus>Looking up your order…</LoadingStatus>
      <div>
        <Skeleton className="w-2/3 h-6 mb-2" />
        <Skeleton className="w-4/5 mb-2" />
        <Skeleton className="w-1/3" />
      </div>
      <div className="grid sm:grid-cols-3 gap-4">
        {[0, 1, 2].map(i => (
          <div key={i}>
            <Skeleton className="size-[18px] rounded-full mb-2" />
            <Skeleton className="w-2/3 mb-2" />
            <Skeleton className="w-4/5 h-3" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Tracker({ email, code }: { email: string; code: string }) {
  return (
    <Card className="pad my-5">
      <QueryForm action="/track-order" label="Track Order" primary
        className="grid md:grid-cols-[1fr_1.4fr_1.4fr_auto] items-end gap-3">
        <div>
          <h3>Track an order</h3>
          <p className="note">Find your code in <Link className="text-brand" href="/account/orders">My orders</Link>.</p>
        </div>
        <label>
          Order code
          <Input required name="code" defaultValue={code} placeholder="FS-XXXXXXXX" autoCapitalize="characters" />
        </label>
        <label>
          Account email
          <Input type="email" readOnly value={email} className="bg-soft" />
        </label>
      </QueryForm>
      {code && (
        <Suspense key={code} fallback={<TimelineSkeleton />}>
          <Result code={code} />
        </Suspense>
      )}
    </Card>
  );
}
