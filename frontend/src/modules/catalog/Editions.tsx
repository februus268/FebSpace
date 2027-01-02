import Link from "next/link";
import { api } from "@/lib/api";
import { vietnamese } from "@/lib/language";
import { productUrl } from "./data";

export type History = {versions:{version:number;publishedAt:string}[];items:{title:string;slug:string|null}[]};

export async function Editions({id,order=false}:{id:string;order?:boolean}) {
  const data = await api<History>((order?"orders/":"products/")+id+"/editions",{auth:order}).catch(()=>null);
  if (!data) return null;
  const vi = await vietnamese();
  if (data.items.length) return <section className="grid gap-2">
    <h3>{vi?"Tài liệu trong gói ZIP":"Included in the ZIP"}</h3>
    <ul className="list-disc pl-5">{data.items.map(({slug,title},i)=><li key={i}>{slug?
      <Link className="text-brand" href={productUrl(slug)}>{title}</Link>:title}</li>)}</ul>
  </section>;
  return <div className="grid gap-2 text-sm text-subtle">
    {data.versions.slice(0,order?undefined:1).map(({version,publishedAt},i)=>
      <div key={version}>{vi?"Phiên bản":"Version"} {version} · {new Date(publishedAt).toLocaleDateString(vi?"vi-VN":"en-GB",{timeZone:"Asia/Ho_Chi_Minh"})}
        {order && i>0 && <a download className="ml-3 text-brand" href={"/account/orders/"+id+"/download?version="+version}>{vi?"Tải bản này":"Download this version"}</a>}
      </div>)}
  </div>;
}
