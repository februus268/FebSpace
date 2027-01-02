import { Editions } from "@/modules/catalog/Editions";
import { Label, T } from "@/shared/language";
import { StatePanel } from "@/shared/ui/state-panel";
import Link from "next/link";
import { isId } from "@/modules/catalog/data";
import { notFound, redirect } from "next/navigation";
import { Download } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { accountDate, getProfile } from "@/modules/account/profile";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";

export const metadata = { title: "My orders — FebSpace" };

type Order = {
  id: string;
  orderCode: string;
  createdAt: string;
  amount: number;
  productTitle: string;
  status: "PENDING" | "COMPLETED" | "CANCELLED";
  refunded: boolean;
};

const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const statuses = {
  PENDING: "Pending",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
const size = 10;

export default async function Orders({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; view?: string }>;
}) {
  const { view, page: pageParam } = await searchParams;
  if (view !== undefined && !isId(view)) notFound();
  const login = view ? "/login?view=" + view : "/login?next=orders";
  await getProfile(login);
  const requested = view ? 1 : Number(pageParam);
  const page = Number.isInteger(requested) && requested > 0 && requested <= Math.floor(2147483647 / size) + 1
    ? requested : 1;
  let orders: Order[];
  try {
    orders = view ? [await api<Order>("orders/" + view)] : await api<Order[]>(`orders?limit=${size + 1}&offset=${(page - 1) * size}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect(login + "&error=session");
    if (view && error instanceof ApiError && [403, 404].includes(error.status)) {
      return <Card className="pad grid gap-4">
        <p role="alert"><T en="This order is unavailable. Sign in with the account used for the purchase." vi="Không tìm thấy đơn hàng. Hãy đăng nhập bằng tài khoản đã mua tài liệu." /></p>
        <Link className="text-brand" href="/account/orders"><T en="All orders" vi="Tất cả đơn hàng" /></Link>
      </Card>;
    }
    return (
      <Card className="pad">
        <h2><T en="My orders" vi="Đơn hàng" /></h2>
        <p role="alert" className="mt-4">
          {error instanceof ApiError && error.status === 403
            ? "Order history is available to customer accounts only."
            : "Unable to load your orders. Please try again later."}
        </p>
      </Card>
    );
  }
  return (
    <Card className="pad">
      <h2 className="mb-5"><T en="My orders" vi="Đơn hàng" /></h2>
      {view && <Link href="/account/orders" className="inline-block text-brand mb-4">
        <T en="All orders" vi="Tất cả đơn hàng" />
      </Link>}
      {!orders.length && (
        <StatePanel title={page === 1 ? "No orders yet" : "No more orders"}
          description="Your purchases and downloads appear here."
          href={page === 1 ? "/shop" : "/account/orders"} label={page === 1 ? "Browse the shop" : "First page"} />
      )}
      {orders.slice(0, size).map((order) => (
        <article
          key={order.id}
          className="grid gap-3 border-t py-5 xl:grid-cols-[minmax(0,1fr)_auto] items-center"
        >
          <div className="min-w-0">
            <h3 className="break-words">{order.productTitle}</h3>
            <p className="note mt-1">
              <Link className="text-brand hover:underline" href={`/track-order?code=${encodeURIComponent(order.orderCode)}`}>{order.orderCode}</Link> · {accountDate.format(new Date(order.createdAt))}
            </p>
            {view && order.status==="COMPLETED" && !order.refunded && <Editions id={order.id} order />}
          </div>
          <div className="row flex-wrap gap-3 xl:justify-end">
            <span className="bg-soft rounded-md px-2 py-1 text-sm">
              <Label text={order.refunded ? "Refunded" : statuses[order.status]} />
            </span>
            <strong>{order.amount === 0 ? "Free" : currency.format(order.amount)}</strong>
            {order.status === "PENDING" && (
              <Button asChild><Link href={"/checkout?order=" + order.id}><T en="Resume payment" vi="Tiếp tục thanh toán" /></Link></Button>
            )}
            {order.status === "COMPLETED" && !order.refunded && (
              <>
                {!view && <Link className="text-brand" href={"?view="+order.id}><T en="Versions" vi="Phiên bản" /></Link>}
                <Button asChild>
                  <a href={`/account/orders/${order.id}/receipt`} download>
                    <T en="PDF receipt" vi="Biên nhận PDF" />
                  </a>
                </Button>
                <Button asChild variant="default">
                  <a href={`/account/orders/${order.id}/download`} download>
                    <Download size={16} /> <T en="Download" vi="Tải xuống" />
                  </a>
                </Button>
              </>
            )}
          </div>
        </article>
      ))}
      <nav className="row text-brand mt-4" aria-label="Order pages">
        {page > 1 && <Link href={`?page=${page - 1}`}><T en="Previous" vi="Trước" /></Link>}
        {orders.length > size && <Link className="ml-auto" href={`?page=${page + 1}`}><T en="Next" vi="Tiếp" /></Link>}
      </nav>
    </Card>
  );
}
