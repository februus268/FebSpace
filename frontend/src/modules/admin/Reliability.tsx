import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { Card } from "@/shared/ui/card";
import { SubmitButton } from "@/shared/ui/submit-button";
import { isId } from "../catalog/data";
import { adminApi } from "./api";

const tabs = {
  alerts: "Payment alerts", failed: "Failed jobs", emails: "Email history",
  browser: "Browser metrics", audit: "Audit log",
};
const base = "/admin?view=operations&section=";
const endpoint = "admin/operations/";
const stamp = (value: string) => new Date(value).toLocaleString("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

async function change(action: "retry" | "acknowledge", id: string) {
  "use server";
  if (!isId(id) || !["retry","acknowledge"].includes(action)) throw new Error("Invalid request");
  let result = "ok";
  try {
    await api(endpoint + action + "/" + id, { method: "POST" });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/login?next=admin");
    result = error instanceof ApiError && error.status === 409 ? "changed" : "failed";
  }
  revalidatePath("/admin");
  redirect(base + (action === "retry" ? "failed" : "alerts") + "&result=" + result);
}

type Job = {id:string; stamp:string; code:string; state:string; attempts:number; due?:string};
type Alert = {id:string; stamp:string; code?:string; provider:number; reason:string; status?:string; acknowledged?:string};
type Audit = {id:number; stamp:string; actor:string; action:string; target?:string; status:number};
type Metric = {page:string; metric:string; mean:number; samples:number};

async function records(section: string, offset:number) {
  const url = endpoint + section + "?offset=" + offset;
  if (section === "browser") return (await adminApi<Metric[]>(url)).map(row => ({
    title: row.page + " · " + row.metric, key: row.page + row.metric,
    detail: row.samples + " samples",
    value: ["JS_ERROR","REJECTION","RENDER_ERROR"].includes(row.metric) ? row.samples + " errors"
      : row.metric === "CLS" ? row.mean.toFixed(3) : Math.round(row.mean) + " ms",
  }));
  if (section === "audit") return (await adminApi<Audit[]>(url)).map(row => ({
    title: row.action, key: row.id, value: "HTTP " + row.status,
    detail: stamp(row.stamp) + " · Admin " + row.actor + (row.target ? " · Target " + row.target : ""),
  }));
  if (section === "alerts") return (await adminApi<Alert[]>(url)).map(row => ({
    title: (row.code || "Unmatched order") + " · PayOS " + row.provider, key: row.id,
    detail: stamp(row.stamp) + " · " + row.reason + (row.status ? " · " + row.status : ""),
    value: row.acknowledged ? "Acknowledged " + stamp(row.acknowledged) :
      <form action={change.bind(null, "acknowledge", row.id)}><SubmitButton pendingLabel="Saving…">Acknowledge</SubmitButton></form>,
  }));
  return (await adminApi<Job[]>(url)).map(row => ({
    title: row.code + " · " + row.state, key: row.id,
    detail: stamp(row.stamp) + " · Attempts " + row.attempts + (row.due ? " · Next run " + stamp(row.due) : ""),
    value: row.state === "FAILED" ?
      <form action={change.bind(null, "retry", row.id)}><SubmitButton pendingLabel="Queuing…">Retry email</SubmitButton></form> : null,
  }));
}

export async function Reliability({ section, page, result }: { section?:string; page:number; result?:string }) {
  const tab = section && Object.hasOwn(tabs,section) ? section : "alerts";
  const current = Number.isInteger(page) && page>0 && page<1000000 ? page : 1;
  const rows = await records(tab,(current-1)*20);
  const url = base + tab + "&page=";
  return <Card className="pad grid gap-4 min-w-0">
    <nav className="flex flex-wrap gap-2">{Object.entries(tabs).map(([key,title]) =>
      <Link key={key} href={base+key} aria-current={tab===key?"page":undefined}
        className="px-3 py-2 rounded-lg border aria-current:bg-ink aria-current:text-white">{title}</Link>)}</nav>
    {result && <p role="status">{result==="ok" ? (tab==="failed"?"Email queued.":"Alert acknowledged.") :
      result==="changed" ? "The record has already changed or is no longer eligible." : "Action unavailable. Check the configuration and try again."}</p>}
    <p className="note">{tab==="alerts" ? "Acknowledging an alert does not change the payment or order. Verify the transaction in PayOS."
      : tab==="browser" ? "Last 24 hours · Average web vitals and browser error counts by page group."
      : tab==="audit" ? "Admin changes · Times in Vietnam (UTC+7)"
      : "Latest job per order · SENT means accepted by the email provider, not verified inbox delivery."}</p>
    {!rows.length && <p>{tab==="alerts"?"No payment alerts awaiting review.":"No records to display."}</p>}
    {rows.slice(0,20).map(row=><div key={row.key} className="between flex-wrap gap-3 py-3 border-t min-w-0">
      <div className="min-w-0 break-words"><h3>{row.title}</h3><p className="note break-all">{row.detail}</p></div>
      {row.value}
    </div>)}
    <nav className="flex gap-4 text-brand">
      {current>1 && <Link href={url+(current-1)}>Previous</Link>}
      {rows.length>20 && <Link href={url+(current+1)}>Next</Link>}
    </nav>
  </Card>;
}
