import Link from "next/link";
import { revalidatePath } from "next/cache";
import { api } from "@/lib/api";
import { vietnamese } from "@/lib/language";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { isId, money, productUrl, type Product } from "../catalog/data";
import { storefrontProduct } from "../catalog/products";
import { Cover } from "../catalog/Cover";
import { getProfile } from "./profile";

type Owned = { orderId: string; title: string; slug: string; format?: string; status: string; updatedAt: string };

async function remove(id: string) {
  "use server";
  if (id !== "recent" && !isId(id)) throw new Error("Invalid document");
  await api(id === "recent" ? "me/recent" : "me/wishlist/" + id, { method: "DELETE" });
  revalidatePath("/account/" + (id === "recent" ? "recent" : "wishlist"));
  revalidatePath("/product");
}

export async function Collection({ kind, params }: {
  kind: "library" | "recent" | "wishlist"; params: {page?: string; q?: string};
}) {
  const vi = await vietnamese();
  if ((await getProfile())?.role !== "CUSTOMER") return <p>{vi ? "Cần tài khoản khách hàng." : "Customer account required."}</p>;
  const page = kind !== "recent" && /^[1-9]\d{0,6}$/.test(params.page ?? "") ? Number(params.page) : 1;
  const q = kind === "library" && typeof params.q === "string" ? params.q.trim().slice(0,200) : "";
  const query = new URLSearchParams({ limit: "13", offset: String((page - 1) * 12), q });
  const rows = await api<(Owned | Product)[]>("me/" + kind + (kind === "recent" ? "" : "?" + query));
  const title = {
    library: vi ? "Thư viện của tôi" : "My library", wishlist: vi ? "Đã lưu" : "Wishlist",
    recent: vi ? "Đã xem gần đây" : "Recently viewed",
  };
  const href = (n: number) => "/account/" + kind + "?page=" + n + "&q=" + encodeURIComponent(q);
  return <Card className="pad grid gap-5">
    <div className="between flex-wrap gap-3">
      <h2>{title[kind]}</h2>
      {kind === "recent" && rows.length > 0 && <form action={remove.bind(null, "recent")}>
        <Button>{vi ? "Xóa lịch sử" : "Clear history"}</Button>
      </form>}
    </div>
    {kind === "library" && <form className="flex gap-2 min-w-0">
      <input name="q" type="search" aria-label={vi ? "Tên tài liệu" : "Document title"} maxLength={200}
        className="border rounded-xl w-0 min-w-0 px-3 flex-1" defaultValue={q} placeholder={vi ? "Tên tài liệu" : "Document title"} />
      <Button>{vi ? "Tìm" : "Search"}</Button>
    </form>}
    {!rows.length && <p>{vi ? "Chưa có tài liệu phù hợp." : "No documents found."} <Link className="text-brand" href="/shop">{vi ? "Xem cửa hàng" : "Browse shop"}</Link></p>}
    {rows.slice(0, kind === "recent" ? 20 : 12).map(row => {
      const owned = "orderId" in row;
      return <article key={owned ? row.orderId : row.id} className="flex items-center flex-wrap gap-4 border-t pt-4">
        {!owned && <div className="w-14 aspect-[2/3] overflow-hidden rounded"><Cover item={storefrontProduct(row)} size="thumbnail" /></div>}
        <div className="flex-1 min-w-[min(100%,180px)] break-words">
          <h3>{owned && row.status !== "PUBLISHED" ? row.title :
            <Link href={productUrl(row.slug)} className="hover:underline">{row.title}</Link>}</h3>
          <p className="note mt-1">{owned ? [row.format, new Date(row.updatedAt).toLocaleDateString(vi ? "vi-VN" : "en-GB")].filter(Boolean).join(" · ") : money(row.price)}</p>
        </div>
        {owned && <Link className="text-brand" href={"/account/orders?view="+row.orderId}>{vi?"Phiên bản":"Versions"}</Link>}
        {owned && <Button asChild><a download href={"/account/orders/" + row.orderId + "/download"}>{vi ? "Tải xuống" : "Download"}</a></Button>}
        {!owned && kind === "wishlist" && <form action={remove.bind(null,row.id)}><Button>{vi ? "Bỏ lưu" : "Remove"}</Button></form>}
      </article>;
    })}
    <nav className="flex gap-5 text-brand">
      {page > 1 && <Link href={href(page-1)}>{vi ? "Trang trước" : "Previous"}</Link>}
      {kind !== "recent" && rows.length > 12 && <Link href={href(page+1)}>{vi ? "Trang sau" : "Next"}</Link>}
    </nav>
  </Card>;
}
