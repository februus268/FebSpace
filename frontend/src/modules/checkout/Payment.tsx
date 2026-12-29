"use client";
import { Card as Panel } from "@/shared/ui/card";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/shared/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/radio-group";
import { useState } from "react";
import { QrCode, Wallet, CreditCard, X, Check } from "lucide-react";
import Link from "next/link";
import { Addresses } from "../account/Addresses";
import { useCart } from "../cart";
import { inventory, image, money } from "../catalog/data";
export default function Payment({ buy }: { buy: number }) {
  const { ids, toggle } = useCart(),
    direct = inventory[buy],
    items = direct ? [direct] : inventory.filter((p) => ids.includes(p.id));
  const [method, set] = useState(0),
    [promo, change] = useState("STUDENT10"),
    [discount, apply] = useState(true),
    [error, warn] = useState(false);
  const subtotal = items.reduce((s, p) => s + p.price, 0),
    total = subtotal * (discount ? 0.9 : 1),
    [isOpen, setOpen] = useState(false);
  return (
    <>
      <h2 className="my-7 mt-4">Checkout</h2>
      {!items.length ? (
        <Panel asChild>
          <section className="pad grid gap-4">
            Your bag is empty.
            <Button asChild>
              <Link href="/shop">Browse the shop</Link>
            </Button>
          </section>
        </Panel>
      ) : (
        <div className="split">
          <div className="grid gap-5">
            <Panel asChild>
              <form
                className="pad"
                id="delivery"
                onSubmit={(e) => {
                  e.preventDefault();
                  setOpen(true);
                }}
              >
                <h3>Delivery email</h3>
                <p className="note mt-1 mb-6">
                  Your download links and receipt go here as soon as payment
                  clears.
                </p>
                <label className="relative">
                  Email address
                  <Input
                    type="email"
                    required
                    defaultValue="linh.tran@example.com"
                    className="peer"
                  />
                  <Check
                    size={16}
                    className="absolute right-4 bottom-4 text-brand peer-invalid:hidden"
                  />
                </label>
              </form>
            </Panel>
            <Addresses billing />
            <Panel asChild>
              <section className="pad">
                <h3 className="mb-6">Payment method</h3>
                <RadioGroup
                  aria-label="Payment method"
                  className="sm:grid-cols-3"
                  value={String(method)}
                  onValueChange={(v) => set(Number(v))}
                >
                  {[QrCode, Wallet, CreditCard].map((Icon, i) => (
                    <label
                      key={i}
                      className={
                        "border rounded-xl text-left cursor-pointer p-4 " +
                        (method === i
                          ? "border-brand ring-1 ring-brand"
                          : "border-line")
                      }
                    >
                      <span className="row font-medium">
                        <Icon size={18} />
                        {["Bank QR", "E-Wallet", "Card"][i]}
                        <RadioGroupItem value={String(i)} className="ml-auto" />
                      </span>
                      <span className="note block mt-2">
                        {
                          [
                            "Any banking app",
                            "MoMo or ZaloPay",
                            "Visa or Mastercard",
                          ][i]
                        }
                      </span>
                    </label>
                  ))}
                </RadioGroup>
                <div className="grid gap-3 bg-soft rounded-xl mt-3 p-5">
                  {[
                    [
                      "Select Complete Purchase to get a QR code for this order.",
                      "Scan it with your banking app. The amount and reference are filled in.",
                      "Your files are emailed when the transfer arrives.",
                    ],
                    [
                      "Choose MoMo or ZaloPay at checkout.",
                      "Confirm in your wallet app.",
                    ],
                    [
                      "Continue to the card payment provider.",
                      "Confirm the payment with your bank.",
                    ],
                  ][method].map((t, i) => (
                    <p key={t} className="row">
                      <span className="bg-white rounded-full px-2">
                        {i + 1}
                      </span>
                      {t}
                    </p>
                  ))}
                </div>
              </section>
            </Panel>
          </div>
          <Panel asChild>
            <aside className="pad">
              <div className="between">
                <h3>Order summary</h3>
                <span className="note">
                  {items.length} item{items.length !== 1 ? "s" : ""}
                </span>
              </div>
              {items.map((p) => (
                <div className="row my-5 group relative" key={p.id}>
                  <img
                    src={image(p)}
                    className="size-[74px] object-cover object-top rounded-xl bg-soft p-2 mr-1"
                    alt=""
                  />
                  <div className="grow">
                    <b className="font-medium">{p.title}</b>
                    <p className="note">
                      {p.id === 0
                        ? "Standard PDF"
                        : p.id >= 64
                          ? p.detail
                          : p.format + ", personal license"}
                    </p>
                  </div>
                  <b className="text-lg">{money(p.price)}</b>
                  {!direct && (
                    <button
                      className="absolute right-0 -top-3 sm:top-auto sm:-right-5 sm:opacity-0 group-hover:opacity-100 focus:opacity-100"
                      aria-label={"Remove " + p.title}
                      onClick={() => toggle(p.id)}
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              ))}
              <form
                className="border-y border-line py-6 my-6"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (discount) {
                    apply(false);
                    change("");
                  } else {
                    const ok = promo.trim().toUpperCase() === "STUDENT10";
                    apply(ok);
                    warn(!ok);
                  }
                }}
              >
                <label>
                  Promo code
                  <div className="row">
                    <Input
                      value={promo}
                      readOnly={discount}
                      onChange={(e) => {
                        change(e.target.value);
                        warn(false);
                      }}
                    />
                    <Button className="!rounded-xl h-[50px]">
                      {discount ? "Remove" : "Apply"}
                    </Button>
                  </div>
                </label>
                {error && <p role="alert">Unknown promo code</p>}
              </form>
              {[
                ["Subtotal", subtotal],
                ...(discount ? [["STUDENT10, 10% off", -subtotal * 0.1]] : []),
                ["Tax", 0],
              ].map(([s, n]) => (
                <p key={s} className="between mb-3 text-subtle">
                  {s}
                  <b
                    className={
                      "text-lg " + (Number(n) < 0 ? "text-brand" : "text-ink")
                    }
                  >
                    {Number(n) < 0 ? "−" : ""}
                    {money(Math.abs(Number(n)))}
                  </b>
                </p>
              ))}
              <div className="between my-6">
                <h3>Total</h3>
                <strong className="large">{money(total)}</strong>
              </div>
              <Button
                form="delivery"
                variant="secondary"
                className="w-full h-16 text-lg"
              >
                Complete Purchase
              </Button>
              <p className="note text-center mt-4">
                By completing this purchase you accept the{" "}
                <Link href="/policies#section3">license terms.</Link>
              </p>
            </aside>
          </Panel>
        </div>
      )}
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Checkout preview</DialogTitle>
          <DialogDescription>
            {["Bank QR", "E-Wallet", "Card"][method]} · {money(total)}. Payments
            are unavailable in this demo. No order was placed.
          </DialogDescription>
          <Button onClick={() => setOpen(false)}>Close</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
