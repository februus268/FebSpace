import { Analytics } from "./Analytics";
import { Growth, Bundles } from "./Growth";
import type { History } from "../catalog/Editions";
import { ChartColumn, Mail, Package } from "lucide-react";
import { Reliability } from "./Reliability";
import { Activity } from "lucide-react";
import { ReviewInbox } from "./ReviewInbox";
import { Star } from "lucide-react";
import { editorPath, editorPreviewPaths } from "./media";
import { StatePanel } from "@/shared/ui/state-panel";
import { NoticeOnMount } from "@/shared/ui/toast";
import Link from "next/link";
import { notFound, unstable_rethrow } from "next/navigation";
import { LayoutDashboard, FileText, ReceiptText, UserRound, BookOpen, Plus } from "lucide-react";
import { ApiError } from "@/lib/api";
import { adminApi } from "./api";
import { Card } from "@/shared/ui/card";
import { Button } from "@/shared/ui/button";
import { isId, money } from "../catalog/data";
import Revenue, { amount } from "./Revenue";
import DocumentEditor, { type Document } from "./DocumentEditor";

const sections = [
  ["overview", "Overview", LayoutDashboard],
  ["products", "Documents", FileText],
  ["bundles", "Bundles", Package],
  ["analytics", "Analytics", ChartColumn],
  ["growth", "Email & referrals", Mail],
  ["orders", "Orders", ReceiptText],
  ["customers", "Customers", UserRound],
  ["ledger", "Ledger", BookOpen],
  ["reviews", "Reviews", Star],
  ["operations", "Operations", Activity],
] as const;

type Order = {
  id: string; orderCode: string; email: string; amount: number; title: string; createdAt: string;
  status: string; paymentStatus: string | null; payosOrderCode: number | null;
  transactionRef: string | null; refunded: boolean;
};
type Customer = { id: string; fullName: string; email: string; status: string; orderCount: number; createdAt: string };
type Entry = {
  id: string; entryType: string; orderCode: string; description: string;
  amount: number; balanceBefore: number; balanceAfter: number; createdAt: string;
};
const date = (value: string) => new Date(value).toLocaleString("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

async function Records({ view, page = 1, recent = false }: { view: string; page?: number; recent?: boolean }) {
  const size = recent ? 5 : 15;
  const url = `admin/${view}?limit=${size + 1}&offset=${(page - 1) * size}`;
  let rows: { id: string; title: string; detail: string; note?: string; value: string }[];
  if (view === "orders") {
    rows = (await adminApi<Order[]>(url)).map(o => ({
      id: o.id, title: o.title, detail: [o.orderCode, o.email, date(o.createdAt)].join(" · "),
      note: [o.refunded ? "REFUNDED" : o.status, o.paymentStatus, o.payosOrderCode, o.transactionRef].filter(Boolean).join(" · "),
      value: money(o.amount),
    }));
  } else if (view === "customers") {
    rows = (await adminApi<Customer[]>(url)).map(c => ({
      id: c.id, title: c.fullName, detail: c.email, note: c.status + " · " + date(c.createdAt),
      value: c.orderCount + " orders",
    }));
  } else if (view === "ledger") {
    rows = (await adminApi<Entry[]>(url)).map(e => ({
      id: e.id, title: e.orderCode + " · " + e.entryType, detail: e.description + " · " + date(e.createdAt),
      note: amount(e.balanceBefore) + " → " + amount(e.balanceAfter), value: amount(e.amount),
    }));
  } else {
    rows = (await adminApi<Document[]>(url)).map(d => ({
      id: d.id, title: d.title, detail: d.category + " · " + d.status, value: money(d.price),
    }));
  }
  return (
    <Card className="pad">
      {recent && <div className="between mb-4"><h2>Recent orders</h2><Link href="/admin?view=orders">See all</Link></div>}
      {!rows.length && <StatePanel title="No records yet" description="Refresh this view to check for new records." />}
      {rows.slice(0, size).map(row => (
        <div className="between gap-3 py-4 border-b flex-wrap" key={row.id}>
          <div className="min-w-0 break-words">
            <h3>{row.title}</h3><p className="note">{row.detail}</p>
            {row.note && <p className="note mt-1">{row.note}</p>}
          </div>
          <div className="row min-w-0 flex-wrap break-words">
            <b>{row.value}</b>
            {view === "products" && <Button asChild><Link href={`/admin?view=products&edit=${row.id}`}>Edit</Link></Button>}
          </div>
        </div>
      ))}
      {!recent && (
        <div className="row text-brand mt-4">
          {page > 1 && <Link href={`/admin?view=${view}&page=${page - 1}`}>Previous</Link>}
          {rows.length > size && <Link className="ml-auto" href={`/admin?view=${view}&page=${page + 1}`}>Next</Link>}
        </div>
      )}
    </Card>
  );
}

async function Editor({ id }: { id: string }) {
  if (id === "new") return <DocumentEditor />;
  if (!isId(id)) notFound();
  try {
    const doc = await adminApi<Document>("admin/products/" + id);
    const { title, id: key, slug, description, category, status, price, coverImageUrl, previewUrl } = doc;
    const previewUrls = editorPreviewPaths(previewUrl);
    const history = await adminApi<History>("admin/products/"+id+"/editions");
    return <>
      <Card className="pad grid gap-2">
        <h3>{history.items.length?"Bundle contents":"Published versions"}</h3>
        {history.items.map((row,i)=><p key={i}>{row.title}</p>)}
        {history.versions.map(row=><p className="note" key={row.version}>Version {row.version} · {date(row.publishedAt)}</p>)}
        {!history.items.length && !history.versions.length && <p className="note">First version will be recorded on publication.</p>}
      </Card>
      <DocumentEditor bundle={!!history.items.length} key={key} document={{
      title, id: key, slug, description, category, status, price,
      coverImageUrl: editorPath(coverImageUrl), previewUrl: previewUrls[0] ?? null, previewUrls,
    }} /></>;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export type AdminParams = { days?:string; view?: string; month?: string; edit?: string; page?: string; saved?: string; section?: string; result?: string };

export default function Dashboard({ params }: { params: AdminParams }) {
  const [view, title] = sections.find(([key]) => key === params.view) ?? sections[0];
  const page = Number(params.page);
  return (
    <div data-standalone className="grid gap-5 pt-4 pb-20 items-start lg:grid-cols-[215px_minmax(0,1fr)]">
      <Card className="p-3 flex overflow-auto lg:block lg:sticky lg:top-5">
        {sections.map(([key, label, Icon]) => (
          <Link key={key} href={"/admin?view=" + key} aria-current={view === key ? "page" : undefined}
            className="row shrink-0 rounded-xl px-3 py-3 text-subtle aria-current:bg-soft aria-current:text-ink hover:bg-soft">
            <Icon size={17} />{label}
          </Link>
        ))}
      </Card>
      <div className="grid gap-5 min-w-0">
        {view === "products" && params.edit ? <Editor id={params.edit} /> : (
          <>
            <div className="between gap-3 flex-wrap">
              <h1>{title}</h1>
              <Button variant="default" asChild>
                <Link href="/admin?view=products&edit=new"><Plus size={16} />New document</Link>
              </Button>
            </div>
            {params.saved === "1" && <NoticeOnMount message="Document saved." />}
            {view === "analytics" ? <Analytics period={params.days}/> :
              view === "growth" ? <Growth page={Number.isInteger(page)&&page>0&&page<1000000?page:1} result={params.result}/> :
              view === "bundles" ? <Bundles result={params.result}/> :
              view === "operations" ? <><Operations /><Reliability section={params.section} result={params.result} page={page} /></> : view === "reviews" ? <ReviewInbox page={page} /> : view === "overview" ? (
              <><Revenue month={params.month} /><Operations /><Records view="orders" recent /></>
            ) : <Records view={view} page={Number.isInteger(page) && page > 0 && page < 140000000 ? page : 1} />}
          </>
        )}
      </div>
    </div>
  );
}

async function Operations() {
  type Snapshot = {
    mailConfigured: boolean; waiting: number; failed: number; review: number;
    events: { event: string; latest?:string; total: number }[];
  };
  const data = await adminApi<Snapshot>("admin/operations").catch(error => {
    unstable_rethrow(error);
    return null;
  });
  if (!data) return <Card className="pad">Operations data unavailable.</Card>;
  return (
    <Card className="pad grid gap-4">
      <div className="between flex-wrap gap-2">
        <Link className="text-brand font-medium" href="/admin?view=operations">Operations →</Link>
        <span className="note">{data.mailConfigured ? "Email configured" : "Email setup required"}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {Object.entries({ "Emails queued": data.waiting, "Failed deliveries": data.failed, "Payments to review": data.review })
          .map(([label, value]) => <div className="rounded-xl bg-soft p-4" key={label}>
            <p className="note">{label}</p><strong className="text-2xl">{value}</strong>
          </div>)}
      </div>
      {data.review > 0 && <Link role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-900" href="/admin?view=operations&section=alerts">{data.review} PayOS transactions need review →</Link>}
      {data.failed > 0 && <Link className="text-red-700" href="/admin?view=operations&section=failed">Review failed emails →</Link>}
      <h3>Events in the last 24 hours</h3>
      {data.events.some(e=>e.event.includes("API")) && <p className="note">API errors are counted separately from payment alerts. Check backend logs for the indicated hour (Vietnam time).</p>}
      {data.events.map(item => <p key={item.event} className="between gap-3"><span className="min-w-0 break-words">{item.event}
        {item.latest && <small className="block note">Latest hour · {date(item.latest)}</small>}</span><strong>{item.total}</strong></p>)}
      {!data.events.length && <p className="note">No errors or rate limits recorded.</p>}
    </Card>
  );
}
