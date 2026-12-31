"use client";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/radio-group";
import { Card as Panel } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Button } from "@/shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/shared/ui/dialog";
import { useState, useEffect } from "react";
import { Plus } from "lucide-react";
const examples = [
  [
    "Home",
    "Linh Tran",
    "12 Le Loi Street, District 1",
    "Ho Chi Minh City, Vietnam",
  ],
  [
    "Studio",
    "Studio Harbor Co., Ltd.",
    "48 Bach Dang Street, Hai Chau",
    "Da Nang, Vietnam",
  ],
];
export function Addresses({ billing = false, account }: { billing?: boolean; account?: string }) {
  const storageKey = account ? `feb.addresses.${account}` : "feb.addresses";
  const [addresses, set] = useState(account ? [] : examples),
    [active, select] = useState(0),
    [index, edit] = useState(-1),
    [isOpen, setOpen] = useState(false);
  useEffect(() => {
    const data = sessionStorage.getItem(storageKey);
    if (data) set(JSON.parse(data));
  }, [storageKey]);
  function open(i: number) {
    edit(i);
    setOpen(true);
  }
  return (
    <Panel asChild>
      <section className="pad" id="addresses">
        <div className="between mb-5">
          <h3>{billing ? "Billing info" : "Saved billing address"}</h3>
          <button
            type="button"
            className="row shrink-0"
            onClick={() => open(-1)}
          >
            <Plus size={17} />
            Add address
          </button>
        </div>
        <RadioGroup
          aria-label="Billing address"
          className="sm:grid-cols-2"
          value={String(active)}
          onValueChange={(value) => select(Number(value))}
        >
          {addresses.map(([name, ...lines], i) => (
            <div
              key={i}
              className="relative border rounded-xl p-4 focus-within:outline-2 focus-within:outline-brand has-[[aria-checked=true]]:border-brand has-[[aria-checked=true]]:ring-1 has-[[aria-checked=true]]:ring-brand"
            >
              <label className="block cursor-pointer">
                <span className="between mb-2 font-medium">
                  <span className="row">
                    {name}
                    {!billing && active === i && (
                      <span className="text-brand text-xs">Default</span>
                    )}
                  </span>
                  <RadioGroupItem
                    value={String(i)}
                    className={billing ? "" : "sr-only"}
                  />
                </span>
                {lines.map((s, j) => (
                  <span key={j} className="block note">
                    {s}
                  </span>
                ))}
              </label>
              {!billing && (
                <button
                  type="button"
                  onClick={() => open(i)}
                  className="absolute right-4 top-4"
                >
                  Edit
                </button>
              )}
            </div>
          ))}
        </RadioGroup>
        <Dialog open={isOpen} onOpenChange={setOpen}>
          <DialogContent>
            <form
              key={index}
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                const values = Array.from(
                  new FormData(e.currentTarget).values(),
                  String,
                );
                const next = [...addresses];
                const pos = index < 0 ? next.length : index;
                next[pos] = values;
                set(next);
                select(pos);
                sessionStorage.setItem(storageKey, JSON.stringify(next));
                setOpen(false);
                e.currentTarget.reset();
              }}
            >
              <DialogTitle>Billing address</DialogTitle>
              <DialogDescription className="sr-only">
                Enter your address for billing.
              </DialogDescription>
              {["Label", "Name", "Street", "City and country"].map((s, j) => (
                <label key={s}>
                  {s}
                  <Input
                    required
                    name={s}
                    defaultValue={addresses[index]?.[j]}
                  />
                </label>
              ))}
              <Button variant="default">Save address</Button>
              <button type="button" onClick={() => setOpen(false)}>
                Cancel
              </button>
            </form>
          </DialogContent>
        </Dialog>
      </section>
    </Panel>
  );
}
