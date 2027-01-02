"use client";
import { useRef, useState } from "react";
import { Button } from "@/shared/ui/button";
import { categories } from "../catalog/data";
import { type Draft, generateDraft } from "./gemini";

export function GeminiDraft({apply,bundle}:{apply:(draft:Draft)=>void;bundle:boolean}) {
  const notes=useRef<HTMLTextAreaElement>(null);
  const attach=useRef<HTMLInputElement>(null);
  const [draft,setDraft]=useState<Draft>();
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function generate() {
    const form=new FormData();
    form.set("notes",notes.current?.value??"");
    setDraft(undefined);
    if (attach.current?.checked) {
      const file=document.querySelector<HTMLInputElement>("#document-file")?.files?.[0];
      if (!file || file.size>3000000 || file.type!=="application/pdf") {
        setMessage("Select a PDF up to 3 MB under Private document.");
        return;
      }
      form.set("pdf",file);
      attach.current.checked=false;
    }
    setMessage("");
    setBusy(true);
    try {
      const result=await generateDraft(form);
      if ("error" in result) setMessage(result.error);
      else setDraft(result);
    } catch {setMessage("Unable to reach Gemini. Try again later.");}
    finally {setBusy(false);}
  }
  return <details className="rounded-xl border p-4">
    <summary className="cursor-pointer">Draft with Gemini</summary>
    <div className="grid gap-3 mt-4 text-sm font-normal">
      <label>Source notes sent to Google Gemini
        <textarea ref={notes} rows={4} className="w-full p-3 rounded-lg border mt-2" maxLength={10000}/>
      </label>
      {!bundle && <label><input type="checkbox" ref={attach}/> Also send the selected private PDF to Google for this request (up to 3 MB).</label>}
      <Button type="button" disabled={busy} onClick={generate}>{busy?"Generating…":"Generate draft"}</Button>
      {message && <p role="status">{message}</p>}
      {draft && <div className="grid gap-3 rounded-xl bg-soft p-4">
        <b>{draft.title} · {categories[draft.category]}</b>
        <p className="whitespace-pre-line">{draft.description}</p>
        <Button type="button" onClick={()=>{apply(draft);setDraft(undefined);setMessage("Applied to the editor. Review before saving.");}}>Use draft in editor</Button>
      </div>}
    </div>
  </details>;
}
