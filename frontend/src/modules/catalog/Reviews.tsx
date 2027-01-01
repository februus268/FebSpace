"use client";
import { useActionState, useState, useTransition } from "react";
import { useVietnamese } from "@/shared/language";
import { Button } from "@/shared/ui/button";
import { RatingInput, Stars } from "./Rating";
import { deleteReview, feedback, publishReview, reviewPage } from "./detail-actions";

export type Mine = { id: string; rating: number; body: string };
type Entry = Mine & { updatedAt: string; helpful: number; reply?: string };
export type Reviews = {
  reviewCount: number; ratingValue: number | null; format?: string;
  distribution: {rating: number; total: number}[]; items: Entry[];
};
export type ReviewProps = { reviews: Reviews | null; mine: Mine | null; customer: boolean; owned?: string };

function Editor({id,mine}: {id:string; mine:Mine|null}) {
  const vi = useVietnamese();
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [body, setBody] = useState(mine?.body ?? "");
  const [message, action, busy] = useActionState(async (_:string, form:FormData) => {
    if (form.get("remove")) {
      if (!confirm(vi ? "Xóa đánh giá của bạn?" : "Delete your review?")) return "";
      return await deleteReview(id) ? "" : vi ? "Không thể xóa." : "Could not delete review.";
    }
    return publishReview(id, "", form);
  }, "");
  return <form action={action} className="grid gap-3 my-6 max-w-xl">
    <RatingInput value={rating} onChange={setRating} />
    <textarea name="body" aria-label={vi ? "Nhận xét" : "Your review"} required maxLength={1500} rows={4}
      className="min-w-0 rounded-lg border p-3" value={body} onChange={e=>setBody(e.target.value)}
      placeholder={vi ? "Điểm hữu ích và nội dung cần cải thiện" : "What helped you, and what was missing?"} />
    <div className="flex gap-3 flex-wrap">
      <Button type="submit" loading={busy} variant="default">{mine ? (vi ? "Cập nhật" : "Update review") : (vi ? "Gửi đánh giá" : "Post review")}</Button>
      {mine && <Button name="remove" value="1" disabled={busy} formNoValidate>{vi ? "Xóa" : "Delete"}</Button>}
    </div>
    <p role="status">{message === "Review saved" && vi ? "Đã lưu đánh giá" : message}</p>
  </form>;
}

function Feedback({entry}: {entry:Entry}) {
  const vi = useVietnamese();
  const [message, set] = useState("");
  const [busy,start] = useTransition();
  function submit(kind:"HELPFUL"|"REPORT") {
    start(async () => {
      const ok = await feedback(entry.id,kind);
      set(ok ? (vi ? "Đã ghi nhận." : "Feedback received.") : (vi ? "Vui lòng thử lại." : "Please try again."));
    });
  }
  return <div className="flex gap-4 mt-3 text-subtle flex-wrap">
    <button disabled={busy} onClick={()=>submit("HELPFUL")}>{vi ? "Hữu ích" : "Helpful"} ({entry.helpful})</button>
    <button disabled={busy} onClick={()=>submit("REPORT")}>{vi ? "Báo cáo" : "Report"}</button>
    <span role="status">{message}</span>
  </div>;
}

export function ReviewPanel({id,reviews,mine,customer,owned}: ReviewProps & {id:string}) {
  const vi = useVietnamese();
  const [filter,set] = useState<{stars:number; offset:number; items:Entry[]; source: Reviews}|null>(null);
  const [failed,fail] = useState(false);
  const [busy,start] = useTransition();
  const active = filter?.source === reviews ? filter : null;
  const {stars=0, offset=0, items=reviews?.items ?? []} = active ?? {};
  const total = stars ? reviews?.distribution.find(row=>row.rating===stars)?.total : reviews?.reviewCount;
  function load(score:number, skip=0) {
    if (!reviews) return;
    start(async () => {
      const data = await reviewPage(id,score,skip);
      fail(!data);
      if (data) set({stars:score,offset:skip,items:data.items,source:reviews});
    });
  }
  return <>
    <h2>{vi ? "Đánh giá từ người mua" : "Customer reviews"}</h2>
    {owned ? <Editor key={mine?.id ?? "new"} id={id} mine={mine} /> :
      <p className="mt-2 text-subtle">{vi ? "Chỉ người đã mua mới có thể đánh giá." : "Only verified buyers can leave a review."}</p>}
    {!reviews ? <p role="alert">{vi ? "Chưa tải được đánh giá." : "Reviews unavailable."}</p> : !reviews.reviewCount ?
      <p className="mt-3">{vi ? "Chưa có đánh giá." : "No reviews yet."}</p> :
      <div className="mt-6 grid gap-6 sm:grid-cols-[220px_1fr]">
        <div>
          <button disabled={busy} onClick={()=>load(0)} aria-pressed={!stars} className="font-medium underline mb-3">
            {reviews.ratingValue} / 5 · {vi ? "Tất cả" : "All"} ({reviews.reviewCount})
          </button>
          {[5,4,3,2,1].map(n=>{
            const count = reviews.distribution.find(r=>r.rating===n)?.total ?? 0;
            return <button key={n} onClick={()=>load(n)} disabled={busy || !count} aria-pressed={stars===n}
              className="flex items-center gap-3 w-full h-10 aria-pressed:text-brand disabled:opacity-60">
              {n} ★ <progress className="flex-1 min-w-0 h-2 accent-blue-600" value={count} max={reviews.reviewCount} /> {count}
            </button>;
          })}
        </div>
        <div aria-busy={busy} className="min-w-0">
          {failed && <p role="alert">{vi ? "Thử lại sau." : "Please try again."}</p>}
          {items.map(entry=><article key={entry.id} className="border-b pb-5 mb-5">
            <div className="flex flex-wrap items-center gap-3 text-subtle">
              <Stars value={entry.rating} /> {vi ? "Đã mua" : "Verified buyer"} · {new Date(entry.updatedAt).toLocaleDateString(vi?"vi-VN":"en-GB")}
            </div>
            <p className="mt-3 text-base whitespace-pre-wrap break-words">{entry.body}</p>
            {entry.reply && <p className="bg-soft p-4 rounded-xl mt-3 whitespace-pre-wrap break-words"><b>FebSpace</b><br/>{entry.reply}</p>}
            {customer && entry.id !== mine?.id && <Feedback entry={entry} />}
          </article>)}
          {offset>0 && <Button disabled={busy} onClick={()=>load(stars,offset-20)}>{vi?"Trước":"Previous"}</Button>}
          {offset+20 < (total ?? 0) && <Button disabled={busy} onClick={()=>load(stars,offset+20)}>{vi?"Tiếp":"Next"}</Button>}
        </div>
      </div>}
  </>;
}
