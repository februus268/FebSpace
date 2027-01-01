"use client";
import { T } from "@/shared/language";
import { useToast } from "@/shared/ui/toast";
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

export function Addresses({ billing = false, account }: { billing?: boolean; account?: string }) {
  const notify = useToast();
  const storageKey = account ? `feb.addresses.${account}` : "feb.addresses";
  const [addresses, set] = useState<string[][]>([]),
    [active, select] = useState(0),
    [index, edit] = useState(-1),
    [isOpen, setOpen] = useState(false);
  useEffect(() => {
    try {
      const data = sessionStorage.getItem(storageKey);
      if (data) {
        const rows = JSON.parse(data);
        if (Array.isArray(rows) && rows.every(row => Array.isArray(row) && row.every(v => typeof v === "string"))) set(rows);
      }
    } catch {
      notify("Unable to read addresses in this browser.", "error");
    }
  }, [storageKey, notify]);
  function open(i: number) {
    edit(i);
    setOpen(true);
  }
  return (
    <Panel asChild>
      <section className="pad" id="addresses">
        <div className="between flex-wrap mb-5">
          <h3>{billing ? "Billing info" : "Saved billing address"}</h3>
          <button
            type="button"
            className="row shrink-0"
            onClick={() => open(-1)}
          >
            <Plus size={16} />
            <T en="Add address" vi="Thêm địa chỉ" />
          </button>
        </div>
        {!addresses.length && <p className="note"><T en="No billing address saved for this session." vi="Chưa lưu địa chỉ trong phiên này." /></p>}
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
                      <span className="text-brand text-xs"><T en="Default" vi="Mặc định" /></span>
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
                  <T en="Edit" vi="Sửa" />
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
                try {
                  sessionStorage.setItem(storageKey, JSON.stringify(next));
                } catch {
                  notify("Unable to save this address in your browser.", "error");
                  return;
                }
                notify("Address saved for this session.");
                set(next);
                select(pos);
                setOpen(false);
                e.currentTarget.reset();
              }}
            >
              <DialogTitle><T en="Billing address" vi="Địa chỉ thanh toán" /></DialogTitle>
              <DialogDescription className="sr-only">
                <T en="Enter your address for billing." vi="Nhập địa chỉ thanh toán." />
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
              <Button variant="default"><T en="Save address" vi="Lưu địa chỉ" /></Button>
              <button type="button" onClick={() => setOpen(false)}>
                <T en="Cancel" vi="Hủy" />
              </button>
            </form>
          </DialogContent>
        </Dialog>
      </section>
    </Panel>
  );
}
