"use client";
import { Label, T, useVietnamese } from "@/shared/language";
import { useToast } from "@/shared/ui/toast";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { CheckCircle, Download, ExternalLink } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { money } from "../catalog/data";
import type { Discount } from "./orders";
import { trackCheckout, quote, checkOrder, checkPayment, placeOrder } from "./actions";
import type { Order } from "./orders";

export function Purchase({ productId, label, allowVoucher }: { productId: string; label: string; allowVoucher?: boolean }) {
  useEffect(()=>{ void trackCheckout(productId).catch(()=>{}); },[productId]);
  const vi = useVietnamese();
  const [code,setCode] = useState("");
  const [discount,setDiscount] = useState<Discount|null>(null);
  const [invalid,setInvalid] = useState(false);
  const [,apply,pending] = useActionState(async () => {
    const result = await quote(productId,code.trim());
    setDiscount(result);
    setInvalid(!result);
    return null;
  },null);
  const [error, action, busy] = useActionState(placeOrder.bind(null, productId), "");
  return (
    <>
    {allowVoucher && <form action={apply} className="grid grid-cols-1 gap-2">
      <label htmlFor="voucher">{vi ? "Mã giảm giá" : "Voucher code"}</label>
      <div className="flex gap-2">
        <input id="voucher" className="border rounded-xl px-3 w-0 min-w-0 flex-1 uppercase" maxLength={32}
          disabled={pending || busy} value={code} onChange={e=>{setCode(e.target.value);setDiscount(null);setInvalid(false)}}/>
        <Button disabled={!code.trim() || busy} loading={pending}>{vi ? "Áp dụng" : "Apply"}</Button>
      </div>
      {invalid && <p role="alert">{vi ? "Không áp dụng được mã. Hãy kiểm tra hoặc xóa mã để tiếp tục." : "Cannot apply voucher. Check or clear the code to continue."}</p>}
      {discount && <p role="status">−{discount.percentOff}% · <s>{money(discount.listPrice)}</s> <strong>{money(discount.amount)}</strong></p>}
    </form>}
    <form action={action} className="grid gap-3">
      {discount && <input type="hidden" name="voucherCode" value={discount.code} />}
      <Button type="submit" disabled={pending || (!!code.trim() && !discount)} variant="default" loading={busy}>
        {busy ? <T en="Preparing order…" vi="Đang tạo đơn…" /> : <Label text={label} />}
      </Button>
      {error && <p role="alert">{error}</p>}
    </form></>
  );
}

export default function Payment({ initial, cancelled = false }: { initial: Order; cancelled?: boolean }) {
  const vi = useVietnamese();
  const notify = useToast();
  const [order, update] = useState(initial);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [offline, setOffline] = useState(false);
  const [notice, refresh, checking] = useActionState(async () => {
    const result = await checkPayment(order.id);
    if (result.order) update(previous => previous.status === "PENDING" ? result.order : previous);
    return result.message;
  }, "");
  const paid = order.status === "COMPLETED" && !order.refunded;
  const pending = order.status === "PENDING";
  const priceChanged = pending && order.currentPrice != null && order.currentPrice !== order.amount;
  const expired = seconds === 0;
  useEffect(() => {
    if (paid) notify(order.amount ? (vi ? "Đã xác nhận thanh toán." : "Payment confirmed.") : (vi ? "Tài liệu đã sẵn sàng." : "Document ready."));
  }, [paid, order.amount, notify, vi]);
  const link = order.payment?.checkoutUrl;
  const qr = order.payment?.qrCode;

  useEffect(() => {
    if (!pending || !order.expiresAt) return;
    const deadline = Date.parse(order.expiresAt);
    const tick = () => setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [pending, order.expiresAt]);

  useEffect(() => {
    if (!pending) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let inFlight = false;
    async function poll() {
      if (inFlight || !active) return;
      clearTimeout(timer);
      if (document.visibilityState === "visible") {
        inFlight = true;
        const current = await checkOrder(order.id).catch(() => null);
        inFlight = false;
        if (!active) return;
        setOffline(!current);
        if (current) update(previous => previous.status === "PENDING" ? current : previous);
        if (current && current.status !== "PENDING") return;
      }
      if (active) timer = setTimeout(poll, expired ? 10000 : 4000);
    }
    timer = setTimeout(poll, expired ? 0 : 4000);
    function resume() {
      if (document.visibilityState === "visible") void poll();
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [order.id, pending, expired]);

  return (
    <Card className="pad max-w-2xl mx-auto grid gap-5 text-center justify-items-center">
      <p className="note">{order.orderCode}</p>
      <h1 className="break-words">{order.productTitle}</h1>
      <strong className="large">{money(priceChanged ? order.currentPrice : order.amount)}</strong>
      {order.voucher && <p>{order.voucher.code} · −{order.voucher.percentOff}%</p>}
      {paid ? (
        <>
          <CheckCircle size={46} className="confirmed text-emerald-600" />
          <h2>{order.amount ? <T en="Payment confirmed" vi="Thanh toán thành công" /> : <T en="Document ready" vi="Tài liệu đã sẵn sàng" />}</h2>
          <Button variant="default" asChild>
            <a href={`/account/orders/${order.id}/download`} download><Download size={16} /> <T en="Download" vi="Tải xuống" /></a>
          </Button>
        </>
      ) : order.refunded ? <h2><T en="Payment refunded" vi="Đã hoàn tiền" /></h2> : !pending ? (
        <>
          <h2><T en="Order cancelled" vi="Đơn hàng đã hủy" /></h2>
          <Link className="text-brand" href={"/checkout?buy=" + order.productId}><T en="Return to checkout" vi="Quay lại thanh toán" /></Link>
        </>
      ) : priceChanged ? (
        <>
          <p role="status"><T en="The price changed from" vi="Giá đã thay đổi từ" /> {money(order.amount)} <T en="to" vi="thành" /> {money(order.currentPrice)}<T en=". Do not use the previous QR code." vi=". Không sử dụng mã QR cũ." /></p>
          <p className="note"><T en="If you already transferred money, wait for confirmation. Otherwise, continue to replace the unpaid order." vi="Nếu đã chuyển tiền, hãy chờ xác nhận. Nếu chưa, tiếp tục để thay đơn chưa thanh toán." /></p>
          {!expired && <Purchase productId={order.productId}
            label={order.currentPrice ? "Create new VietQR" : "Get free document"} />}
          {expired && <Link className="text-brand" href={"/checkout?buy=" + order.productId}><T en="Return to checkout" vi="Quay lại thanh toán" /></Link>}
        </>
      ) : expired ? (
        <p role="status"><T en="This QR code has expired. Do not transfer money. Checking the final order status…" vi="Mã QR đã hết hạn. Không chuyển tiền. Đang kiểm tra trạng thái đơn…" /></p>
      ) : cancelled ? (
        <>
          <p><T en="Payment was interrupted. The order is still pending." vi="Thanh toán bị gián đoạn. Đơn vẫn đang chờ." /></p>
          <Button asChild><Link href={"/checkout?order=" + order.id}><T en="Resume checkout" vi="Tiếp tục thanh toán" /></Link></Button>
        </>
      ) : (
        <>
          {seconds !== null && qr && (
            <QRCodeSVG value={qr} marginSize={4} size={280} className="max-w-full h-auto"
              title={"VietQR for " + order.orderCode} />
          )}
          <p role="status">{qr ? <T en="Scan VietQR with your banking app." vi="Quét VietQR bằng ứng dụng ngân hàng." /> : <T en="Waiting for payment." vi="Đang chờ thanh toán." />}</p>
          {seconds !== null && (
            <p className="note"><T en="Expires in" vi="Hết hạn sau" /> {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</p>
          )}
          {link?.startsWith("https://") && (
            <Button asChild variant="default"><a href={link} rel="noreferrer"><T en="Open PayOS" vi="Mở PayOS" /> <ExternalLink size={16} /></a></Button>
          )}
          {!link && !qr && <Purchase productId={order.productId} label="Retry payment setup" />}
          <p className="note"><T en="If you already transferred the money, wait for confirmation before taking any further action." vi="Nếu đã chuyển tiền, hãy chờ xác nhận trước khi thực hiện thao tác khác." /></p>
        </>
      )}
      {pending && order.payment && !expired && (
        <form action={refresh} className="grid grid-cols-1 gap-2">
          <Button loading={checking}><T en="Check payment" vi="Kiểm tra thanh toán" /></Button>
          {notice && <p role="status" className="note">{notice}</p>}
        </form>
      )}
      {offline && pending && <p role="alert"><T en="Status unavailable. Retrying automatically…" vi="Chưa có trạng thái. Đang thử lại…" /></p>}
      {paid ? <Link href={"/account/orders?view=" + order.id} className="text-brand">
        <T en="View order and PDF receipt" vi="Xem đơn hàng và biên nhận PDF" />
      </Link> : <Link href="/account/orders" className="text-brand"><T en="My orders" vi="Đơn hàng" /></Link>}
    </Card>
  );
}
