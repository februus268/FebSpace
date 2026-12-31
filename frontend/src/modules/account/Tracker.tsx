"use client";

import { useState } from "react";
import { Check, Receipt } from "lucide-react";
import { Card as Panel } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Button } from "@/shared/ui/button";
const money = (amount: number) => "$" + amount.toFixed(2);

const orders = [
  { id: "FS-1048", date: "29 Dec", items: [0, 3], total: 32.4 },
  { id: "FS-1031", date: "05 Dec", items: [9], total: 8 },
  { id: "FS-1019", date: "14 Nov", items: [4, 1], total: 20 },
  { id: "FS-0987", date: "02 Oct", items: [2], total: 6 },
  { id: "FS-0964", date: "11 Sep", items: [8], total: 10 },
  { id: "FS-0921", date: "23 Aug", items: [5], total: 5 },
];
const email = "linh.tran@example.com";
function Status({ complete }: { complete: boolean }) {
  return (
    <span
      className={
        "inline-flex items-center gap-2 font-medium border rounded-full min-h-7 px-2 text-xs " +
        (complete ? "!bg-soft" : "border-brand text-brand")
      }
    >
      {complete ? <Check size={12} /> : <Receipt size={12} />}
      {complete ? "Completed" : "Delivered"}
    </span>
  );
}
export default function Tracker() {
  const [order, set] = useState<(typeof orders)[number] | undefined>(orders[0]);
  return (
    <Panel asChild>
      <section className="pad my-5">
        <form
          className="grid md:grid-cols-[1fr_1.4fr_1.4fr_auto] items-end gap-3 border-b border-line pb-6"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            set(
              orders.find(
                (o) =>
                  o.id === String(data.get("id")).trim().toUpperCase() &&
                  String(data.get("email")).trim().toLowerCase() === email,
              ),
            );
          }}
        >
          <div>
            <h3>Track an order</h3>
            <p className="note max-w-[210px]">
              Demo only. Use the sample order ID and email below.
            </p>
          </div>
          <label>
            Order ID
            <Input required name="id" defaultValue="FS-1048" />
          </label>
          <label>
            Email
            <Input type="email" required name="email" defaultValue={email} />
          </label>
          <Button variant="default">Track Order</Button>
        </form>
        {order ? (
          <div className="grid md:grid-cols-[23%_1fr] gap-3 pt-6">
            <div>
              <div className="row mb-2">
                <h3>{order.id}</h3>
                <Status complete={order !== orders[0]} />
              </div>
              <p className="note">
                {order.items.length} file{order.items.length > 1 ? "s" : ""},{" "}
                {money(order.total)}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                "Order placed",
                "Payment received",
                "Files emailed",
                "Files downloaded",
              ].map((label, i) => {
                const done = i < 3 || order !== orders[0];
                return (
                  <div key={label}>
                    <div className="row mb-2">
                      <span
                        className={
                          "size-[18px] rounded-full border " +
                          (done ? "bg-brand text-white" : "border-subtle")
                        }
                      >
                        {done && <Check size={16} />}
                      </span>
                      {i < 3 && (
                        <span
                          className={
                            "flex-1 h-px " +
                            (i === 2 && order === orders[0]
                              ? "bg-line"
                              : "bg-brand")
                          }
                        />
                      )}
                    </div>
                    {label}
                    <p className="note">
                      {done
                        ? order.date +
                          ", " +
                          ["09:14", "09:15", "09:15", "09:20"][i]
                        : "Not yet"}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p role="alert" className="pt-5">
            No matching order. Check your order ID and email.
          </p>
        )}
      </section>
    </Panel>
  );
}
