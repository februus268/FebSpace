"use client";
import { GeminiDraft } from "./GeminiDraft";
import { useToast } from "@/shared/ui/toast";

import Link from "next/link";
import { useActionState, useState, type ClipboardEvent } from "react";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { categories, type Product, money } from "../catalog/data";
import { saveDocument, uploadPublicMedia } from "./actions";
import { editorPreviewPaths } from "./media";

export type Document = Omit<Product, "createdAt" | "updatedAt" | "downloadCount"> & {
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
};

const field = "block mt-2 border rounded-xl py-3 px-4 w-full bg-white font-normal";
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function clipboardImages(event: ClipboardEvent<HTMLDivElement>) {
  return Array.from(event.clipboardData.items).flatMap(item => {
    if (item.kind !== "file" || !imageTypes.has(item.type)) return [];
    const file = item.getAsFile();
    if (!file) return [];
    return [new File([file], file.name || `clipboard-image.${item.type.split("/")[1]}`, { type: item.type })];
  });
}

export default function DocumentEditor({ document, bundle=false }: { document?: Document; bundle?:boolean }) {
  const [description,setDescription] = useState(document?.description??"");
  const [category,setCategory] = useState<string>(document?.category??"TECH");
  const notify = useToast();
  const [error, action, busy] = useActionState(saveDocument, "");
  const [title, setTitle] = useState(document?.title ?? "");
  const [price, setPrice] = useState(String(document?.price ?? 0));
  const [cover, setCover] = useState(document?.coverImageUrl ?? "");
  const [previews, setPreviews] = useState(() =>
    (document?.previewUrls ?? editorPreviewPaths(document?.previewUrl ?? null))
      .map(url => ({ url, name: url.split("/").at(-1) || "Existing preview" })),
  );
  const [slug, setSlug] = useState(document?.slug ?? "");
  const [custom, setCustom] = useState(!!document);
  const [fileName, setFileName] = useState("");
  const [coverFileName, setCoverFileName] = useState("");
  const [mediaError, setMediaError] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState({ covers: false, previews: false });

  function showMediaError(message: string) {
    setMediaError(message);
    notify(message, "error");
  }

  async function uploadCover(file: File) {
    setMediaError("");
    setUploadingMedia(previous => ({ ...previous, covers: true }));
    setCoverFileName(file.name);

    const form = new FormData();
    form.set("file", file);
    try {
      const result = await uploadPublicMedia(form, "covers");
      if ("error" in result) {
        showMediaError(result.error);
        return;
      }
      setCover(result.url);
      notify("Cover uploaded.");
    } catch {
      showMediaError("Unable to upload the file. Check your connection and try again.");
    } finally {
      setUploadingMedia(previous => ({ ...previous, covers: false }));
    }
  }

  async function uploadPreviews(files: File[]) {
    if (!files.length) return;
    const hasPdf = files.some(file => file.type === "application/pdf");
    const containsPdf = previews.some(item => item.url.toLowerCase().endsWith(".pdf"));
    if (files.some(file => !imageTypes.has(file.type) && file.type !== "application/pdf")
      || (hasPdf && (files.length !== 1 || previews.length > 0))
      || (!hasPdf && containsPdf)) {
      showMediaError("Upload one PDF or up to five JPG, PNG, or WebP images. Do not mix PDFs and images.");
      return;
    }
    if (previews.length + files.length > 5) {
      showMediaError("A public preview can contain up to five images.");
      return;
    }
    if (files.some(file => file.size > 25 * 1024 * 1024)) {
      showMediaError("Each preview file must be no larger than 25 MB.");
      return;
    }

    setMediaError("");
    setUploadingMedia(previous => ({ ...previous, previews: true }));
    try {
      for (const file of files) {
        const form = new FormData();
        form.set("file", file);
        const result = await uploadPublicMedia(form, "previews");
        if ("error" in result) {
          showMediaError(result.error);
          return;
        }
        setPreviews(current => [...current, { url: result.url, name: file.name || "Pasted image" }]);
      }
      notify(hasPdf ? "Preview uploaded." : "Preview images uploaded.");
    } catch {
      showMediaError("Unable to upload the preview. Check your connection and try again.");
    } finally {
      setUploadingMedia(previous => ({ ...previous, previews: false }));
    }
  }

  function pasteCover(event: ClipboardEvent<HTMLDivElement>) {
    const [file] = clipboardImages(event);
    if (!file) return;
    event.preventDefault();
    void uploadCover(file);
  }

  function pastePreviews(event: ClipboardEvent<HTMLDivElement>) {
    const files = clipboardImages(event);
    if (!files.length) return;
    event.preventDefault();
    void uploadPreviews(files);
  }

  return (
    <Card className="pad grid gap-7 lg:grid-cols-[minmax(0,1fr)_260px]">
      <form action={action} className="grid gap-5 min-w-0 font-medium">
        <h1>{document ? "Edit document" : "New document"}</h1>
        {document && <input type="hidden" name="id" value={document.id} />}
        <GeminiDraft bundle={bundle} apply={draft=>{
          setTitle(draft.title);
          if (!custom) setSlug(draft.title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
            .replace(/đ/g,"d").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""));
          setDescription(draft.description);
          setCategory(draft.category);
        }}/>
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
          <textarea name="description" className={field} required rows={5} value={description} onChange={e=>setDescription(e.target.value)} />
          <span className="note font-normal">Start a line with “- ” for a highlight or “&gt; ” for a note.</span>
        </label>
        <div className="grid sm:grid-cols-2 gap-4">
          <label>Category
            <select name="category" className={field} value={category} onChange={e=>setCategory(e.target.value)}>
              {Object.entries(categories).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
            </select>
          </label>
          <label>Price (VND)
            <input name="price" type="number" min="0" step="1" required className={field}
              value={price} onChange={e => setPrice(e.target.value)} />
          </label>
        </div>
        {!bundle && <div>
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
        </div>}
        <input type="hidden" name="coverImageUrl" value={cover} />
        <input type="hidden" name="previewUrl"
          value={previews.length ? JSON.stringify(previews.map(item => item.url)) : ""} />
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <span id="cover-upload-label">Public cover</span>
            <div tabIndex={0} onPaste={pasteCover}
              className="mt-2 flex min-w-0 items-center gap-3 rounded-xl border bg-white p-2 focus-visible:ring-[3px] focus-visible:ring-ring/50">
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
                  if (file) void uploadCover(file);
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
            <span id="cover-upload-hint" className="note">
              PNG, JPG or WEBP up to 25 MB. Focus this area and paste a copied image.
            </span>
          </div>
          <div className="min-w-0">
            <span id="preview-upload-label">Public preview</span>
            <div tabIndex={0} onPaste={pastePreviews}
              className="mt-2 flex min-w-0 items-center gap-3 rounded-xl border bg-white p-2 focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <input
                id="preview-upload"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="sr-only"
                aria-labelledby="preview-upload-label"
                aria-describedby="preview-upload-hint"
                disabled={busy || uploadingMedia.previews}
                onChange={event => {
                  const input = event.currentTarget;
                  const files = Array.from(input.files ?? []);
                  input.value = "";
                  if (files.length) void uploadPreviews(files);
                }}
              />
              <label
                htmlFor="preview-upload"
                className="inline-flex h-10 shrink-0 cursor-pointer items-center rounded-lg bg-soft px-4 text-sm font-medium"
              >
                {uploadingMedia.previews ? "Uploading…" : "Choose files"}
              </label>
              <span className="min-w-0 truncate text-sm text-subtle" aria-live="polite">
                {previews.length} of 5 preview items
              </span>
            </div>
            <span id="preview-upload-hint" className="note">
              One PDF or up to five PNG, JPG, or WebP images. Focus this area and paste copied images.
            </span>
            {previews.length > 0 && (
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                {previews.map((item, index) => (
                  <div key={item.url} className="min-w-0 overflow-hidden rounded-lg border bg-soft">
                    {item.url.toLowerCase().endsWith(".pdf") ? (
                      <div className="grid aspect-[2/3] place-items-center text-sm text-subtle">PDF preview</div>
                    ) : (
                      <img src={"/media/draft?path=" + encodeURIComponent(item.url) + "&variant=preview"}
                        alt={`Preview image ${index + 1}`} className="block h-auto w-full" />
                    )}
                    <div className="flex items-center justify-between gap-2 p-2">
                      <span className="min-w-0 truncate text-xs text-subtle">{item.name}</span>
                      <button type="button" className="shrink-0 text-sm text-red-700 underline"
                        aria-label={`Remove preview item ${index + 1}`}
                        onClick={() => setPreviews(current => current.filter((_, i) => i !== index))}>
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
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
        <div className="bg-soft rounded-xl aspect-[2/3] my-4 overflow-hidden">
          {cover.startsWith("/covers/") && <img className="w-full h-full object-cover" src={"/media/draft?path=" + encodeURIComponent(cover)} referrerPolicy="no-referrer" alt="" />}
        </div>
        <p className="break-words">{title}</p>
        <strong>{money(Number(price))}</strong>
      </aside>
    </Card>
  );
}
