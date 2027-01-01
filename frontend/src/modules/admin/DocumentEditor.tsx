"use client";
import { useToast } from "@/shared/ui/toast";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { categories, type Product, money } from "../catalog/data";
import { saveDocument, uploadPublicMedia } from "./actions";

export type Document = Omit<Product, "createdAt" | "updatedAt" | "downloadCount"> & {
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
};

const field = "block mt-2 border rounded-xl py-3 px-4 w-full bg-white font-normal";
export default function DocumentEditor({ document }: { document?: Document }) {
  const notify = useToast();
  const [error, action, busy] = useActionState(saveDocument, "");
  const [title, setTitle] = useState(document?.title ?? "");
  const [price, setPrice] = useState(String(document?.price ?? 0));
  const [cover, setCover] = useState(document?.coverImageUrl ?? "");
  const [preview, setPreview] = useState(document?.previewUrl ?? "");
  const [slug, setSlug] = useState(document?.slug ?? "");
  const [custom, setCustom] = useState(!!document);
  const [fileName, setFileName] = useState("");
  const [coverFileName, setCoverFileName] = useState("");
  const [previewFileName, setPreviewFileName] = useState("");
  const [mediaError, setMediaError] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState({ covers: false, previews: false });

  async function uploadMedia(file: File, folder: "covers" | "previews") {
    setMediaError("");
    setUploadingMedia(previous => ({ ...previous, [folder]: true }));
    if (folder === "covers") setCoverFileName(file.name);
    else setPreviewFileName(file.name);

    const form = new FormData();
    form.set("file", file);
    try {
      const result = await uploadPublicMedia(form, folder);
      if ("error" in result) {
        setMediaError(result.error);
        notify(result.error, "error");
        return;
      }
      if (folder === "covers") setCover(result.url);
      else setPreview(result.url);
      notify(folder === "covers" ? "Cover uploaded." : "Preview uploaded.");
    } catch {
      setMediaError("Unable to upload the file. Check your connection and try again.");
    } finally {
      setUploadingMedia(previous => ({ ...previous, [folder]: false }));
    }
  }

  return (
    <Card className="pad grid gap-7 lg:grid-cols-[minmax(0,1fr)_260px]">
      <form action={action} className="grid gap-5 min-w-0 font-medium">
        <h1>{document ? "Edit document" : "New document"}</h1>
        {document && <input type="hidden" name="id" value={document.id} />}
        <label>Title
          <input name="title" className={field} required maxLength={255} value={title}
            onChange={event => {
              const name = event.target.value;
              setTitle(name);
              if (!custom) setSlug(name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                .replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
            }} />
        </label>
        <label>URL slug
          <input name="slug" className={field} required maxLength={255} pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={slug} onChange={e => { setSlug(e.target.value); setCustom(true); }} />
        </label>
        <label>Description
          <textarea name="description" className={field} required rows={5} defaultValue={document?.description} />
          <span className="note font-normal">Start a line with “- ” for a highlight or “&gt; ” for a note.</span>
        </label>
        <div className="grid sm:grid-cols-2 gap-4">
          <label>Category
            <select name="category" className={field} defaultValue={document?.category}>
              {Object.entries(categories).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
            </select>
          </label>
          <label>Price (VND)
            <input name="price" type="number" min="0" step="1" required className={field}
              value={price} onChange={e => setPrice(e.target.value)} />
          </label>
        </div>
        <div>
          <span id="document-file-label">Private document</span>
          <div className="mt-2 flex min-w-0 items-center gap-3 rounded-xl border bg-white p-2 focus-within:ring-[3px] focus-within:ring-ring/50">
            <input
              id="document-file"
              name="file"
              type="file"
              accept=".pdf,.zip,.fig"
              className="sr-only"
              aria-labelledby="document-file-label"
              aria-describedby="document-file-hint"
              required={!document}
              onChange={e => {
                const input = e.currentTarget;
                const file = input.files?.[0];
                setFileName(file?.name ?? "");
                input.setCustomValidity(file && file.size > 25 * 1024 * 1024 ? "Choose a file up to 25 MB." : "");
              }}
            />
            <label
              htmlFor="document-file"
              className="inline-flex h-10 shrink-0 cursor-pointer items-center rounded-lg bg-soft px-4 text-sm font-medium"
            >
              Choose file
            </label>
            <span className="min-w-0 truncate text-sm text-subtle" aria-live="polite">
              {fileName || (document ? "No replacement selected" : "No file selected")}
            </span>
          </div>
          <span id="document-file-hint" className="note">
            PDF, ZIP or FIG up to 25 MB. {document && "Leave empty to keep the existing file."}
          </span>
        </div>
        <input type="hidden" name="coverImageUrl" value={cover} />
        <input type="hidden" name="previewUrl" value={preview} />
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <span id="cover-upload-label">Public cover</span>
            <div className="mt-2 flex min-w-0 items-center gap-3 rounded-xl border bg-white p-2 focus-within:ring-[3px] focus-within:ring-ring/50">
              <input
                id="cover-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-labelledby="cover-upload-label"
                aria-describedby="cover-upload-hint"
                disabled={busy || uploadingMedia.covers}
                onChange={event => {
                  const input = event.currentTarget;
                  const file = input.files?.[0];
                  input.value = "";
                  if (file) void uploadMedia(file, "covers");
                }}
              />
              <label
                htmlFor="cover-upload"
                className="inline-flex h-10 shrink-0 cursor-pointer items-center rounded-lg bg-soft px-4 text-sm font-medium"
              >
                {uploadingMedia.covers ? "Uploading…" : "Choose image"}
              </label>
              <span className="min-w-0 truncate text-sm text-subtle" aria-live="polite">
                {coverFileName || (cover ? "Existing cover will be kept" : "No cover uploaded")}
              </span>
            </div>
            <span id="cover-upload-hint" className="note">PNG, JPG or WEBP.</span>
          </div>
          <div className="min-w-0">
            <span id="preview-upload-label">Public preview</span>
            <div className="mt-2 flex min-w-0 items-center gap-3 rounded-xl border bg-white p-2 focus-within:ring-[3px] focus-within:ring-ring/50">
              <input
                id="preview-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="sr-only"
                aria-labelledby="preview-upload-label"
                aria-describedby="preview-upload-hint"
                disabled={busy || uploadingMedia.previews}
                onChange={event => {
                  const input = event.currentTarget;
                  const file = input.files?.[0];
                  input.value = "";
                  if (file) void uploadMedia(file, "previews");
                }}
              />
              <label
                htmlFor="preview-upload"
                className="inline-flex h-10 shrink-0 cursor-pointer items-center rounded-lg bg-soft px-4 text-sm font-medium"
              >
                {uploadingMedia.previews ? "Uploading…" : "Choose file"}
              </label>
              <span className="min-w-0 truncate text-sm text-subtle" aria-live="polite">
                {previewFileName || (preview ? "Existing preview will be kept" : "No preview uploaded")}
              </span>
            </div>
            <span id="preview-upload-hint" className="note">PNG, JPG, WEBP or PDF.</span>
          </div>
        </div>
        {mediaError && <p role="alert" className="text-red-700">{mediaError}</p>}
        <label>Visibility
          <select name="status" className={field} defaultValue={document?.status ?? "DRAFT"}>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </label>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <div className="row">
          <Button
            type="submit"
            variant="default"
            loading={busy || uploadingMedia.covers || uploadingMedia.previews}
          >
            {busy ? "Saving…" : uploadingMedia.covers || uploadingMedia.previews ? "Uploading media…" : "Save document"}
          </Button>
          <Link href="/admin?view=products">Cancel</Link>
        </div>
      </form>
      <aside className="min-w-0">
        <h3>Shop preview</h3>
        <div className="bg-soft rounded-xl aspect-[4/3] my-4 overflow-hidden">
          {cover.startsWith("/covers/") && <img className="w-full h-full object-contain" src={"/media/draft?path=" + encodeURIComponent(cover)} referrerPolicy="no-referrer" alt="" />}
        </div>
        <p className="break-words">{title}</p>
        <strong>{money(Number(price))}</strong>
      </aside>
    </Card>
  );
}
