import Link from "next/link";
import { Card } from "@/shared/ui/card";
import { adminApi } from "./api";
import { amount } from "./Revenue";

type Stats = {
  newCustomers:number; uniqueBuyers:number; ordersCreated:number; sales:number; refunds:number; netRevenue:number;
  funnel:Record<"viewed"|"checkout"|"ordered"|"completed",number>;
  daily:{day:string;revenue:number}[]; leaders:{title:string;revenue:number;sales:number}[];
  topWishlist:{id:string;title:string;saves:number}[]; discounts:{code:string;uses:number;savings:number}[];
};

export async function Analytics({period}:{period?:string}) {
  const days = ["7","30","90"].includes(period??"")?period:"30";
  const data = await adminApi<Stats>("admin/analytics?days="+days);
  const max = Math.max(1,...data.daily.map(row=>Math.abs(row.revenue)));
  return <>
    <nav className="row">{["7","30","90"].map(n=><Link key={n} className="rounded-xl border py-2 px-4 aria-current:bg-soft" aria-current={days===n?"page":undefined} href={"/admin?view=analytics&days="+n}>{n} days</Link>)}</nav>
    <Card className="pad grid gap-5 sm:grid-cols-3">
      {Object.entries({"Net revenue":amount(data.netRevenue),Sales:amount(data.sales),Refunds:amount(data.refunds),"New customers":data.newCustomers,Buyers:data.uniqueBuyers,Orders:data.ordersCreated}).map(([key,value])=>
        <div key={key}><p className="note">{key}</p><strong className="text-xl">{value}</strong></div>)}
    </Card>
    <Card className="pad grid gap-4">
      <h2>Conversion funnel</h2>
      <p className="note">Each signed-in customer and document pair counts once. Steps are chronological. Completed orders exclude refunds.</p>
      {(["viewed","checkout","ordered","completed"] as const).map(step=>{
        const percent = data.funnel.viewed ? data.funnel[step]*100/data.funnel.viewed : 0;
        return <div key={step}><div className="between mb-2"><span className="capitalize">{step}</span><b>{data.funnel[step]} · {percent.toFixed(1)}%</b></div>
          <div className="rounded-full bg-soft h-2"><div className="rounded-full bg-brand h-2" style={{width:percent+"%"}} /></div></div>;
      })}
    </Card>
    <Card className="pad grid gap-4">
      <h2>Daily net revenue</h2>
      <div className="grid gap-2 max-h-72 overflow-auto">
        {data.daily.map(row=><div key={row.day} className="row text-sm"><span>{row.day}</span><div className="flex-1"><div className={row.revenue<0?"bg-red-500 h-2":"bg-brand h-2"} style={{width:Math.abs(row.revenue)*100/max+"%"}}/></div>{amount(row.revenue)}</div>)}
        {!data.daily.length && <p className="note">No transactions in this period.</p>}
      </div>
    </Card>
    <Card className="pad grid gap-3">
      <h2>Top documents</h2>
      {data.leaders.map((row,i)=><p key={i} className="between gap-3">{row.title}<b>{row.sales} sales · {amount(row.revenue)}</b></p>)}
      <h3>Voucher use</h3>
      {data.discounts.map(row=><p key={row.code} className="between">{row.code}<b>{row.uses} uses · {amount(row.savings)} saved</b></p>)}
      <h3>Current wishlist</h3>
      {data.topWishlist.map(row=><p key={row.id} className="between">{row.title}<b>{row.saves}</b></p>)}
    </Card>
  </>;
}
