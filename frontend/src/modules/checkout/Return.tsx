import { T } from "@/shared/language";
import Link from "next/link";
import { api } from "@/lib/api";
import { getProfile } from "../account/profile";
import Payment from "./Payment";
import type { Order } from "./orders";

export type ReturnProps = { searchParams: Promise<{ orderCode?: string }> };

export default async function PaymentReturn({
  searchParams, cancelled = false,
}: ReturnProps & { cancelled?: boolean }) {
  const { orderCode } = await searchParams;
  const valid = typeof orderCode === "string" && /^\d{1,16}$/.test(orderCode);
  await getProfile(valid ? "/login?" + (cancelled ? "cancel=" : "success=") + orderCode : "/login?next=orders");
  const order = valid
    ? await api<Order>("orders/payment/" + orderCode).catch(() => null)
    : null;
  if (order) return <Payment key={order.id} initial={order} cancelled={cancelled} />;
  return (
    <section className="pad">
      <h1><T en="Unable to verify the payment" vi="Chưa thể xác nhận thanh toán" /></h1>
      <p className="my-4"><T en="Check your order status before making another transfer." vi="Kiểm tra đơn trước khi chuyển tiền lần nữa." /></p>
      <Link className="text-brand" href="/account/orders"><T en="My orders" vi="Đơn hàng" /></Link>
    </section>
  );
}
