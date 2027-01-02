import { redirect } from "next/navigation";
import { api } from "@/lib/api";
import { vietnamese } from "@/lib/language";
import { origin } from "@/lib/seo";
import { getProfile } from "@/modules/account/profile";
import { Card } from "@/shared/ui/card";
import { SubmitButton } from "@/shared/ui/submit-button";

type Preferences = { marketing:boolean; reminders:boolean; code:string|null; clicks:number; buyers:number };

async function save(form:FormData) {
  "use server";
  const share = form.has("share");
  try {
    if (share) await api("me/growth/share",{method:"POST"});
    else await api("me/growth",{method:"PUT",body:{marketing:form.has("marketing"),reminders:form.has("reminders")}});
  } catch { redirect("/account/growth?result=error"); }
  redirect("/account/growth?result=saved");
}

export default async function PreferencesPage({searchParams}:{searchParams:Promise<{result?:string}>}) {
  if ((await getProfile())?.role!=="CUSTOMER") redirect("/account");
  const vi = await vietnamese();
  const prefs = await api<Preferences>("me/growth");
  const {result} = await searchParams;
  return <>
    <Card className="pad grid gap-5">
      <h2>{vi?"Tùy chọn email":"Email preferences"}</h2>
      <form action={save} className="grid justify-items-start gap-4">
        <label><input name="marketing" type="checkbox" defaultChecked={prefs.marketing}/> {vi?"Nhận tin tài liệu mới và ưu đãi":"New documents and offers"}</label>
        <label><input name="reminders" type="checkbox" defaultChecked={prefs.reminders}/> {vi?"Nhắc một lần khi đơn sắp hết hạn":"One reminder before an unpaid order expires"}</label>
        <p className="note">{vi?"Bạn vẫn nhận email bảo mật và đơn hàng.":"Security and order emails will still arrive."}</p>
        <SubmitButton pendingLabel="…">{vi?"Lưu tùy chọn":"Save preferences"}</SubmitButton>
      </form>
      {result==="saved" && <p role="status">{vi?"Đã lưu":"Saved"}</p>}
      {result==="error" && <p role="alert">{vi?"Chưa lưu được. Hãy thử lại.":"Unable to save. Try again."}</p>}
    </Card>
    <Card className="pad grid gap-4 min-w-0">
      <h2>{vi?"Giới thiệu bạn bè":"Invite friends"}</h2>
      <p className="note">{vi?"Chia sẻ liên kết để theo dõi lượt truy cập và số người mua qua giới thiệu trong 30 ngày sau khi nhấp.":"Share your link to track visits and buyers attributed within 30 days of a click."}</p>
      {prefs.code ? <>
        <input readOnly aria-label={vi?"Liên kết giới thiệu":"Referral link"} className="w-full min-w-0 rounded-lg border p-3" value={origin+"/r/"+prefs.code}/>
        <p>{prefs.clicks} {vi?"lượt truy cập":"visits"} · {prefs.buyers} {vi?"người mua":"buyers"}</p>
      </> : <form action={save}><input type="hidden" name="share"/><SubmitButton pendingLabel="…">{vi?"Tạo liên kết":"Create link"}</SubmitButton></form>}
    </Card>
  </>;
}
