"use client";
import { useState, useRef } from "react";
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
    dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <h2 className="my-7 mt-4">Checkout</h2>
      {!items.length ? (
        <section className="panel pad grid gap-4">
          Your bag is empty.
          <Link className="btn" href="/shop">
            Browse the shop
          </Link>
        </section>
      ) : (
        <div className="split">
          <div className="grid gap-5">
            <form
              className="panel pad"
              id="delivery"
              onSubmit={(e) => {
                e.preventDefault();
                dialog.current?.showModal();
              }}
            >
              <h3>Delivery email</h3>
              <p className="note mt-1 mb-6">
                Your download links and receipt go here as soon as payment
                clears.
              </p>
              <label className="relative">
                Email address
                <input
                  type="email"
                  required
                  defaultValue="linh.tran@example.com"
                  className="peer"
                />
                <Check
                  size={16}
                  className="absolute right-4 bottom-4 text-accent peer-invalid:hidden"
                />
              </label>
            </form>
            <Addresses billing />
            <section className="panel pad">
              <h3 className="mb-6">Payment method</h3>
              <div className="grid sm:grid-cols-3 gap-3">
                {[QrCode, Wallet, CreditCard].map((Icon, i) => (
                  <button
                    key={i}
                    aria-pressed={method === i}
                    className={
                      "border rounded-xl text-left p-4 " +
                      (method === i
                        ? "border-accent ring-1 ring-accent"
                        : "border-line")
                    }
                    onClick={() => set(i)}
                  >
                    <span className="row font-medium">
                      <Icon size={18} />
                      {["Bank QR", "E-Wallet", "Card"][i]}
                      <span
                        className={
                          "ml-auto rounded-full size-[18px] border " +
                          (method === i
                            ? "border-[5px] border-accent"
                            : "border-line")
                        }
                      />
                    </span>
                    <p className="note mt-2">
                      {
                        [
                          "Any banking app",
                          "MoMo or ZaloPay",
                          "Visa or Mastercard",
                        ][i]
                      }
                    </p>
                  </button>
                ))}
              </div>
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
                    <span className="bg-white rounded-full px-2">{i + 1}</span>
                    {t}
                  </p>
                ))}
              </div>
            </section>
          </div>
          <aside className="panel pad">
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
                  <input
                    value={promo}
                    readOnly={discount}
                    onChange={(e) => {
                      change(e.target.value);
                      warn(false);
                    }}
                  />
                  <button className="btn !rounded-xl h-[50px]">
                    {discount ? "Remove" : "Apply"}
                  </button>
                </div>
              </label>
              {error && <p role="alert">Unknown promo code</p>}
            </form>
            {[
              ["Subtotal", subtotal],
              ...(discount ? [["STUDENT10, 10% off", -subtotal * 0.1]] : []),
              ["Tax", 0],
            ].map(([s, n]) => (
              <p key={s} className="between mb-3 text-muted">
                {s}
                <b
                  className={
                    "text-lg " + (Number(n) < 0 ? "text-accent" : "text-ink")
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
            <button form="delivery" className="btn dark w-full h-16 text-lg">
              Complete Purchase
            </button>
            <p className="note text-center mt-4">
              By completing this purchase you accept the{" "}
              <Link href="/policies#section3">license terms.</Link>
            </p>
          </aside>
        </div>
      )}
      <dialog className="panel pad" ref={dialog}>
        <h2>Checkout preview</h2>
        <p className="my-5">
          {["Bank QR", "E-Wallet", "Card"][method]} · {money(total)}. Payments
          are unavailable in this demo. No order was placed.
        </p>
        <button className="btn" onClick={() => dialog.current?.close()}>
          Close
        </button>
      </dialog>
    </>
  );
}
