import { QueryForm } from "@/shared/ui/query-form";
import { adminApi } from "./api";
import { Card } from "@/shared/ui/card";

type Report = {
  month: string;
  days: { saleDay: string; sales: number; refunds: number; net: number }[];
  top: { id: string; title: string; net: number }[];
};

const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
export const amount = (value: number) => vnd.format(value);

export default async function Revenue({ month }: { month?: string }) {
  const period = month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? "?month=" + month : "";
  const [report, balance] = await Promise.all([
    adminApi<Report>("admin/revenue" + period),
    adminApi<number>("admin/ledger/balance"),
  ]);
  const [year, number] = report.month.split("-").map(Number);
  const daily = Array.from({ length: new Date(year, number, 0).getDate() }, (_, i) =>
    report.days.find(d => Number(d.saleDay.slice(-2)) === i + 1)?.net ?? 0);
  const scale = Math.max(1, ...daily.map(Math.abs));
  const sales = report.days.reduce((sum, d) => sum + d.sales, 0);
  const refunds = report.days.reduce((sum, d) => sum + d.refunds, 0);
  return (
    <>
      <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(220px,1fr)] gap-5">
        <Card className="pad">
          <div className="between flex-wrap gap-3">
            <h2>Net revenue</h2>
            <QueryForm action="/admin" label="View" className="row flex-wrap">
              <input type="month" name="month" aria-label="Revenue month" defaultValue={report.month}
                className="border rounded-full px-4 h-11" required />
            </QueryForm>
          </div>
          <p className="break-all font-semibold text-3xl sm:text-4xl my-6">{amount(daily.reduce((a, b) => a + b, 0))}</p>
          <div className="flex items-end gap-1 h-44 border-b" aria-label="Daily net revenue">
            {daily.map((n, i) => (
              <div key={i} title={`${i + 1} · ${amount(n)}`}
                className={"flex-1 min-h-0.5 rounded-t " + (n > 0 ? "bg-brand" : n < 0 ? "bg-red-500" : "bg-soft")}
                style={{ height: Math.abs(n) / scale * 100 + "%" }} />
            ))}
          </div>
          <div className="between note mt-2"><span>1</span><span>15</span><span>{daily.length}</span></div>
          <p className="note mt-4">Daily amounts in Vietnam time. Red bars indicate a net refund.</p>
        </Card>
        <div className="grid sm:grid-cols-3 lg:grid-cols-1 gap-4">
          {[["All-time balance", amount(balance)], ["Paid orders this month", sales], ["Refunds this month", refunds]].map(([label, value]) => (
            <Card className="p-5 flex flex-col justify-center" key={label}>
              <span className="note">{label}</span><b className="text-2xl mt-1">{value}</b>
            </Card>
          ))}
        </div>
      </div>
      <Card className="pad">
        <h2>Top documents</h2>
        <p className="note mb-4">Net revenue · {report.month}</p>
        {!report.top.length && <p>No sales for this period.</p>}
        {report.top.map(row => (
          <div key={row.id} className="py-3 border-t">
            <div className="between gap-3"><span className="break-words">{row.title}</span><b>{amount(row.net)}</b></div>
            <div className="bg-brand h-1.5 rounded-full mt-3" style={{width: row.net / report.top[0].net * 100 + "%"}} />
          </div>
        ))}
      </Card>
    </>
  );
}
