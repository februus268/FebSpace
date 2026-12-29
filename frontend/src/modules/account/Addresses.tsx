"use client";
import { useState, useRef, useEffect } from "react";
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
export function Addresses({ billing = false }: { billing?: boolean }) {
  const [addresses, set] = useState(examples),
    [active, select] = useState(0),
    [index, edit] = useState(-1),
    dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const data = sessionStorage.getItem("feb.addresses");
    if (data) set(JSON.parse(data));
  }, []);
  function open(i: number) {
    edit(i);
    dialog.current?.showModal();
  }
  return (
    <section className="panel pad" id="addresses">
      <div className="between mb-5">
        <h3>{billing ? "Billing info" : "Saved billing address"}</h3>
        <button type="button" className="row shrink-0" onClick={() => open(-1)}>
          <Plus size={17} />
          Add address
        </button>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {addresses.map(([name, ...lines], i) => (
          <div
            key={i}
            className={
              "border rounded-xl p-4 " +
              (active === i
                ? "border-accent ring-1 ring-accent"
                : "border-line")
            }
          >
            <div className="between mb-2">
              <button
                type="button"
                className="row text-left grow font-medium"
                onClick={() => select(i)}
              >
                {name}
                {billing ? (
                  <span
                    className={
                      "ml-auto rounded-full size-[18px] border " +
                      (active === i
                        ? "border-[5px] border-accent"
                        : "border-line")
                    }
                  />
                ) : (
                  active === i && (
                    <span className="text-accent text-xs">Default</span>
                  )
                )}
              </button>
              {!billing && <button onClick={() => open(i)}>Edit</button>}
            </div>
            {lines.map((s, j) => (
              <p key={j} className="note">
                {s}
              </p>
            ))}
          </div>
        ))}
      </div>
      <dialog ref={dialog} className="panel pad">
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
            sessionStorage.setItem("feb.addresses", JSON.stringify(next));
            dialog.current?.close();
            e.currentTarget.reset();
          }}
        >
          <h3>Billing address</h3>
          {["Label", "Name", "Street", "City and country"].map((s, j) => (
            <label key={s}>
              {s}
              <input required name={s} defaultValue={addresses[index]?.[j]} />
            </label>
          ))}
          <button className="btn primary">Save address</button>
          <button type="button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
        </form>
      </dialog>
    </section>
  );
}
