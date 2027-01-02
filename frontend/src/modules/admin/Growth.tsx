import Link from "next/link";
import { redirect } from "next/navigation";
import { api } from "@/lib/api";
import { Card } from "@/shared/ui/card";
import { SubmitButton } from "@/shared/ui/submit-button";
import { adminApi } from "./api";
import { amount } from "./Revenue";

type Report = {
  audience:number;
  campaigns:{subject:string;stamp:string;audience:number;sent:number;failed:number;skipped:number}[];
  partners:{id:string;name:string;clicks:number;sales:number;revenue:number}[];
  reminders:{state:string;total:number}[];
};
const field = "w-full border rounded-xl p-3 mt-2";

async function campaign(id:string, form:FormData) {
  "use server";
  if (!form.has("confirm")) return;
  try {
    await api("admin/growth/campaigns",{method:"POST",body:{id,subject:String(form.get("subject")).trim(),body:String(form.get("body")).trim()}});
  } catch { redirect("/admin?view=growth&result=error"); }
  redirect("/admin?view=growth&result=queued");
}

export async function Growth({page,result}:{page:number;result?:string}) {
  const data = await adminApi<Report>("admin/growth?offset="+((page-1)*20));
  return <>
    <Card className="pad grid gap-4">
      <h2>Email campaign</h2>
      <p>{data.audience} subscribed customers</p>
      {result==="queued" && <p role="status">Campaign queued.</p>}
      {result==="error" && <p role="alert">Could not confirm the campaign. Check history before retrying.</p>}
      <form action={campaign.bind(null,crypto.randomUUID())} className="grid gap-4 justify-items-start">
        <label className="w-full">Subject<input name="subject" required maxLength={120} className={field}/></label>
        <label className="w-full">Message<textarea name="body" required maxLength={3000} rows={5} className={field}/></label>
        <label><input type="checkbox" name="confirm" required/> Send to all current subscribers. A shop link and unsubscribe link are included.</label>
        <SubmitButton disabled={!data.audience} pendingLabel="Queueing…">Send campaign</SubmitButton>
      </form>
    </Card>
    <Card className="pad grid gap-4">
      <h2>Campaign history</h2>
      {data.campaigns.map((row,i)=><div key={i}><b>{row.subject}</b><p className="note">{new Date(row.stamp).toLocaleDateString("en-GB")} · {row.audience} recipients · {row.sent} sent · {row.failed} failed · {row.skipped} skipped</p></div>)}
      {!data.campaigns.length && <p className="note">No campaigns yet.</p>}
      <h3>Checkout reminders</h3>
      {data.reminders.map(r=><p key={r.state}>{r.state} · {r.total}</p>)}
      {!data.reminders.length && <p className="note">No reminders yet.</p>}
    </Card>
    <Card className="pad grid gap-4">
      <h2>Referrals</h2>
      <p className="note">Paid orders attributed within 30 days of the last referral visit. Refunds and self-referrals are excluded.</p>
      {data.partners.slice(0,20).map(row=><div key={row.id} className="between flex-wrap gap-2"><strong>{row.name}</strong><span>{row.clicks} visits · {row.sales} sales · {amount(row.revenue)}</span></div>)}
      <nav className="row text-brand">{page>1 && <Link href={"/admin?view=growth&page="+(page-1)}>Previous</Link>}{data.partners.length>20 && <Link href={"/admin?view=growth&page="+(page+1)}>Next</Link>}</nav>
    </Card>
  </>;
}

async function bundle(form:FormData) {
  "use server";
  let id:string;
  try {
    id=await api<string>("admin/bundles",{method:"POST",body:{
      title:form.get("title"),description:form.get("description"),slug:form.get("slug"),
      price:Number(form.get("price")),items:form.getAll("items"),
    }});
  } catch {redirect("/admin?view=bundles&result=error");}
  redirect("/admin?view=products&edit="+id);
}

export async function Bundles({result}:{result?:string}) {
  const items = await adminApi<{id:string;title:string}[]>("admin/bundles/options");
  return <Card className="pad grid gap-4">
    <h2>New bundle</h2>
    <p className="note">Select 2–10 documents. Membership stays fixed. Buyers get a ZIP with the latest published versions. Add a cover and choose a category in the draft.</p>
    {result==="error" && <p role="alert">Unable to create bundle. Check document selection, price and unique slug.</p>}
    <form action={bundle} className="grid gap-4">
      <label>Title<input className={field} required maxLength={255} name="title"/></label>
      <label>URL slug<input className={field} required maxLength={255} pattern="[a-z0-9]+(-[a-z0-9]+)*" name="slug"/></label>
      <label>Description<textarea className={field} required name="description"/></label>
      <label>Price (VND)<input className={field} required type="number" min={0} name="price"/></label>
      <fieldset className="grid gap-3 max-h-80 overflow-y-auto"><legend className="mb-3">Published documents</legend>
        {items.map(row=><label key={row.id}><input type="checkbox" name="items" value={row.id}/> {row.title}</label>)}
      </fieldset>
      {items.length<2 && <p>Publish at least two documents first.</p>}
      <SubmitButton disabled={items.length<2} pendingLabel="Creating…">Create draft</SubmitButton>
    </form>
  </Card>;
}
