"use server";

import { api, ApiError } from "@/lib/api";
import { editorPath } from "./media";
import { addCoverVariants, optimizePreviewImage } from "./cover-variants";
import { CATALOG_TAG } from "../catalog/products";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getProfile } from "../account/profile";
import { isId } from "../catalog/data";

export type PublicMediaUploadResult = { url: string } | { error: string };

export async function uploadPublicMedia(
  form: FormData,
  folder: "covers" | "previews",
): Promise<PublicMediaUploadResult> {
  const profile = await getProfile();
  if (profile?.role !== "ADMIN") return { error: "Administrator access required." };
  if (folder !== "covers" && folder !== "previews")
    return { error: "Invalid upload destination." };

  const file = form.get("file");
  if (!(file instanceof File) || !file.size)
    return { error: "Choose a file to upload." };
  if (file.size > 25 * 1024 * 1024)
    return { error: "Choose an image or preview file up to 25 MB." };

  const body = new FormData();
  body.set("file", file);
  if (folder === "covers") {
    try {
      await addCoverVariants(body, file);
    } catch {
      return { error: "Choose a valid JPG, PNG or WebP cover up to 36 megapixels." };
    }
  } else if (file.type !== "application/pdf") {
    try {
      await optimizePreviewImage(body, file);
    } catch {
      return { error: "Choose a valid JPG, PNG or WebP preview up to 36 megapixels." };
    }
  }
  try {
    const result = await api<{ url: string }>(
      `admin/media/upload?folder=${folder}`,
      { method: "POST", body, signal: AbortSignal.timeout(120000) },
    );
    const url = editorPath(result.url);
    return url ? { url } : { error: "Invalid media path." };
  } catch (error) {
    if (error instanceof ApiError && [401, 403].includes(error.status))
      redirect("/login?error=session&next=admin");
    if (error instanceof ApiError) return { error: error.message };
    console.error("Admin media upload failed", error);
    return { error: "Unable to upload the file. Check your connection and try again." };
  }
}

export async function saveDocument(_previous: string, form: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "ADMIN") return "Administrator access required.";
  const id = form.get("id");
  if (id && !isId(id)) return "Invalid document.";
  const body = new FormData();
  if (id) body.set("id", id);
  for (const key of ["title", "slug", "description", "category", "price", "status", "coverImageUrl", "previewUrl"]) {
    const value = String(form.get(key) ?? "").trim();
    if (value) body.set(key, value);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(body.get("slug"))))
    return "Use lowercase letters, numbers and hyphens for the slug.";
  const file = form.get("file");
  if (file instanceof File && file.size) {
    if (file.size > 25 * 1024 * 1024) return "The maximum file size is 25 MB.";
    body.set("file", file);
  } else if (!id) return "Select a document to upload.";
  try {
    await api("admin/documents", { method: "POST", body, signal: AbortSignal.timeout(90000) });
  } catch (error) {
    if (error instanceof ApiError && [401, 403].includes(error.status))
      redirect("/login?error=session&next=admin");
    if (error instanceof ApiError && error.status === 409) return "This slug is already in use.";
    if (error instanceof ApiError && [400, 503].includes(error.status)) return error.message;
    return "Unable to save the document. Check your connection and try again.";
  }
  updateTag(CATALOG_TAG);
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/product");
  redirect("/admin?view=products&saved=1");
}
