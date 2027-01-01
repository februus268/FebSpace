import { revalidatePath } from "next/cache";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button } from "@/shared/ui/button";
import { isId } from "../catalog/data";
import { adminApi } from "./api";

async function reply(id:string, data:FormData) {
  "use server";
  const body=String(data.get("body") ?? "").trim();
  if (!isId(id) || body.length>1500) throw new Error("Invalid reply");
  await api("admin/reviews/"+id,{method:"PUT",body:{body}});
  revalidatePath("/admin");
  revalidatePath("/product");
}

export async function ReviewInbox({page}:{page:number}) {
  const n = Number.isInteger(page) && page>0 && page<10000000 ? page : 1;
  const rows = await adminApi<{id:string;title:string;rating:number;body:string;reports:number;reply?:string}[]>("admin/reviews?offset="+(n-1)*20);
  return <>
    {!rows.length && <p>No reviews yet.</p>}
    {rows.slice(0,20).map(row=><article key={row.id} className="pad bg-white rounded-xl border grid gap-3 break-words">
      <h3>{row.title}</h3>
      <p>{row.rating} / 5 · {row.reports} reports</p>
      <p className="whitespace-pre-wrap">{row.body}</p>
      <form action={reply.bind(null,row.id)} className="grid gap-3">
        <label>Public reply (clear to remove)
          <textarea name="body" maxLength={1500} className="mt-2 w-full border rounded-xl p-3" defaultValue={row.reply ?? ""}/>
        </label>
        <Button className="justify-self-start">Save reply</Button>
      </form>
    </article>)}
    <nav className="flex gap-4 text-brand">
      {n>1 && <Link href={"/admin?view=reviews&page="+(n-1)}>Previous</Link>}
      {rows.length>20 && <Link href={"/admin?view=reviews&page="+(n+1)}>Next</Link>}
    </nav>
  </>;
}
