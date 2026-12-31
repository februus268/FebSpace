"use client";
import { useToast } from "@/shared/ui/toast";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { CheckCircle, Download, ExternalLink } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { money } from "../catalog/data";
import { checkOrder, checkPayment, placeOrder } from "./actions";
import type { Order } from "./orders";

export function Purchase({ productId, label }: { productId: string; label: string }) {
  const [error, action, busy] = useActionState(placeOrder.bind(null, productId), "");
  return (
    <form action={action} className="grid gap-3">
      <Button type="submit" variant="default" loading={busy}>
        {busy ? "Preparing order…" : label}
      </Button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export default function Payment({ initial, cancelled = false }: { initial: Order; cancelled?: boolean }) {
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
    if (paid) notify(order.amount ? "Payment confirmed." : "Document ready.");
  }, [paid, order.amount, notify]);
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
      {paid ? (
        <>
          <CheckCircle size={46} className="confirmed text-emerald-600" />
          <h2>{order.amount ? "Payment confirmed" : "Document ready"}</h2>
          <Button variant="default" asChild>
            <a href={`/account/orders/${order.id}/download`} download><Download size={16} /> Download</a>
          </Button>
        </>
      ) : order.refunded ? <h2>Payment refunded</h2> : !pending ? (
        <>
          <h2>Order cancelled</h2>
          <Link className="text-brand" href={"/checkout?buy=" + order.productId}>Return to checkout</Link>
        </>
      ) : priceChanged ? (
        <>
          <p role="status">The price changed from {money(order.amount)} to {money(order.currentPrice)}.
            Do not use the previous QR code.</p>
          <p className="note">If you already transferred money, wait for confirmation. Otherwise, continue to replace the unpaid order.</p>
          {!expired && <Purchase productId={order.productId}
            label={order.currentPrice ? "Create new VietQR" : "Get free document"} />}
          {expired && <Link className="text-brand" href={"/checkout?buy=" + order.productId}>Return to checkout</Link>}
        </>
      ) : expired ? (
        <p role="status">This QR code has expired. Do not transfer money. Checking the final order status…</p>
      ) : cancelled ? (
        <>
          <p>Payment was interrupted. The order is still pending.</p>
          <Button asChild><Link href={"/checkout?order=" + order.id}>Resume checkout</Link></Button>
        </>
      ) : (
        <>
          {seconds !== null && qr && (
            <QRCodeSVG value={qr} marginSize={4} size={280} className="max-w-full h-auto"
              title={"VietQR for " + order.orderCode} />
          )}
          <p role="status">{qr ? "Scan VietQR with your banking app." : "Waiting for payment."}</p>
          {seconds !== null && (
            <p className="note">Expires in {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</p>
          )}
          {link?.startsWith("https://") && (
            <Button asChild variant="default"><a href={link} rel="noreferrer">Open PayOS <ExternalLink size={16} /></a></Button>
          )}
          {!link && !qr && <Purchase productId={order.productId} label="Retry payment setup" />}
          <p className="note">If you already transferred the money, wait for confirmation before taking any further action.</p>
        </>
      )}
      {pending && order.payment && !expired && (
        <form action={refresh} className="grid gap-2">
          <Button loading={checking}>Check payment</Button>
          {notice && <p role="status" className="note">{notice}</p>}
        </form>
      )}
      {offline && pending && <p role="alert">Status unavailable. Retrying automatically…</p>}
      <Link href="/account/orders" className="text-brand">My orders</Link>
    </Card>
  );
}
