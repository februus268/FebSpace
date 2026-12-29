"use client";
import { useRef, useState } from "react";
import {
  Library,
  Receipt,
  MapPin,
  SlidersHorizontal,
  LogOut,
  Download,
  Check,
} from "lucide-react";
import { products, image, money } from "../catalog/data";
import { Addresses } from "./Addresses";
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
        "btn !min-h-7 !px-2 text-xs " + (complete ? "!bg-soft" : "selected")
      }
    >
      {complete ? <Check size={12} /> : <Receipt size={12} />}
      {complete ? "Completed" : "Delivered"}
    </span>
  );
}
function Tracker() {
  const [order, set] = useState<(typeof orders)[number] | undefined>(orders[0]);
  return (
    <section className="panel pad my-5">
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
            No sign-in needed. Both details are on your receipt.
          </p>
        </div>
        <label>
          Order ID
          <input required name="id" defaultValue="FS-1048" />
        </label>
        <label>
          Email
          <input type="email" required name="email" defaultValue={email} />
        </label>
        <button className="btn primary">Track Order</button>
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
                        (done ? "bg-accent text-white" : "border-muted")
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
                            : "bg-accent")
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
  );
}
export default function Account() {
  const [view, setView] = useState("Order History"),
    [files, show] = useState<number[]>([]),
    [signed, setSigned] = useState(true),
    dialog = useRef<HTMLDialogElement>(null),
    [name, rename] = useState("Linh Tran");
  function downloads(items: number[]) {
    show(items);
    dialog.current?.showModal();
  }
  return (
    <>
      <h1 className="mt-4 mb-7">Account</h1>
      <Tracker />
      {signed ? (
        <div className="grid lg:grid-cols-[264px_minmax(0,1fr)] items-start gap-5">
          <aside className="panel p-3">
            <div className="p-3">
              <h3>{name}</h3>
              <p className="note">{email}</p>
            </div>
            <div className="border-y border-line py-3">
              {[Library, Receipt, MapPin, SlidersHorizontal].map((Icon, i) => {
                const title = [
                  "My Library",
                  "Order History",
                  "Saved Addresses",
                  "Settings",
                ][i];
                return (
                  <button
                    key={title}
                    className={
                      "row w-full p-3 rounded-xl " +
                      (view === title ? "bg-soft" : "text-muted")
                    }
                    onClick={() => {
                      setView(title);
                      if (i === 2)
                        document.getElementById("addresses")?.scrollIntoView();
                    }}
                  >
                    <Icon size={16} />
                    {title}
                    <span className="ml-auto note">{[8, 6, 2][i]}</span>
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setSigned(false)}
              className="row p-3 mt-2 text-muted"
            >
              <LogOut size={16} />
              Sign out
            </button>
          </aside>
          <div className="grid gap-5 min-w-0">
            <div className="grid sm:grid-cols-[2fr_1fr_1fr] gap-4">
              {[
                ["In your library", "8", "documents"],
                ["Total spent", "$81.40", "across 6 orders"],
                ["Ready to download", "2", "files from FS-1048"],
              ].map(([title, total, text], i) => (
                <section key={title} className="panel relative p-5 xl:p-6">
                  {title}
                  <p
                    className={
                      "large mt-7 mb-1 " + (i === 2 ? "text-accent" : "")
                    }
                  >
                    {total}
                  </p>
                  <p className="note">{text}</p>
                  {!i && (
                    <img
                      className="absolute right-2 top-2 h-[calc(100%-16px)] w-[56%] bg-soft rounded-xl object-contain"
                      src="/art/account0.svg"
                      alt=""
                    />
                  )}
                </section>
              ))}
            </div>
            <section id="history" className="panel px-5 xl:px-8 pt-6 pb-3">
              {view === "Settings" ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    rename(String(new FormData(e.currentTarget).get("name")));
                    setView("Order History");
                  }}
                >
                  <label>
                    Name
                    <input name="name" required defaultValue={name} />
                  </label>
                  <button className="btn mt-4">Save</button>
                </form>
              ) : view === "My Library" ? (
                <>
                  <h3>My Library</h3>
                  {orders
                    .flatMap((o) => o.items)
                    .map((id) => (
                      <button
                        key={id}
                        className="between w-full py-4"
                        onClick={() => downloads([id])}
                      >
                        {products[id].title}
                        <Download size={17} />
                      </button>
                    ))}
                </>
              ) : (
                <>
                  <div className="between flex-wrap mb-2">
                    <h3>Order history</h3>
                    <p className="note">
                      Delivered: files emailed. Completed: files downloaded.
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[765px] text-left">
                      <thead className="note">
                        <tr>
                          {["Order", "Items", "Status", "Total", ""].map(
                            (t, i) => (
                              <th key={i} className="py-3 font-normal">
                                {t}
                              </th>
                            ),
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {orders.map(({ date, items, total, id }, i) => (
                          <tr key={id} className="border-t border-line h-20">
                            <td>
                              <b>{id}</b>
                              <p className="note">{date} 2026</p>
                            </td>
                            <td>
                              <div className="row">
                                <img
                                  src={image(products[items[0]])}
                                  className="size-[52px] rounded-xl bg-soft p-2 object-cover object-top"
                                  alt=""
                                />
                                <div>
                                  {items
                                    .map((n) => products[n].title)
                                    .join(", ")}
                                  <p className="note">
                                    {items.length} file
                                    {items.length > 1 ? "s" : ""},{" "}
                                    {items
                                      .map((n) => products[n].format)
                                      .join(" and ")}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td>
                              <Status complete={!!i} />
                            </td>
                            <td className="text-lg font-semibold">
                              {money(total)}
                            </td>
                            <td className="text-right w-[154px]">
                              <button
                                className={
                                  "btn !px-3 !min-h-[42px] " +
                                  (!i ? "primary" : "")
                                }
                                onClick={() => downloads(items)}
                              >
                                <Download size={16} /> Download File
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
            <Addresses />
          </div>
        </div>
      ) : (
        <button className="btn" onClick={() => setSigned(true)}>
          Open demo account
        </button>
      )}
      <dialog ref={dialog} className="panel pad">
        <h3>Sample previews</h3>
        <p className="note my-4">
          Only preview images are available in this demo.
        </p>
        {files.map((i) => (
          <a
            download
            key={i}
            className="between py-3"
            href={image(products[i])}
          >
            {products[i].title}
            <Download size={17} />
          </a>
        ))}
        <button className="btn mt-5" onClick={() => dialog.current?.close()}>
          Close
        </button>
      </dialog>
    </>
  );
}
