"use server";

import { api } from "@/lib/api";
import { isId } from "./data";
import { revalidatePath } from "next/cache";

export async function setSaved(id: string, saved: boolean) {
  if (!isId(id) || typeof saved !== "boolean") return false;
  try {
    await api("me/wishlist/" + id, { method: saved ? "PUT" : "DELETE" });
    return true;
  } catch {
    return false;
  }
}

export async function publishReview(id: string, _: string, form: FormData) {
  const rating = Number(form.get("rating"));
  const body = String(form.get("body") ?? "").trim();
  if (!isId(id) || !Number.isInteger(rating) || rating < 1 || rating > 5 || !body || body.length > 1500)
    return "Choose a rating and write up to 1,500 characters.";
  try {
    await api("me/reviews/" + id, { method: "PUT", body: { rating, body } });
  } catch {
    return "Unable to save your review. Check your purchase and try again.";
  }
  revalidatePath("/product");
  return "Review saved";
}

export async function recordView(id: string) {
  if (isId(id)) await api("me/recent/" + id, { method: "PUT" }).catch(() => null);
}

export async function deleteReview(id: string) {
  if (!isId(id)) return false;
  try {
    await api("me/reviews/" + id, { method: "DELETE" });
    revalidatePath("/product");
    return true;
  } catch { return false; }
}

export async function feedback(id: string, kind: "HELPFUL" | "REPORT") {
  if (!isId(id) || !["HELPFUL","REPORT"].includes(kind)) return false;
  try {
    await api("me/feedback/" + id + "/" + kind, { method: "PUT" });
    revalidatePath("/product");
    return true;
  } catch { return false; }
}

export async function reviewPage(id: string, stars: number, offset: number) {
  if (!isId(id) || !Number.isInteger(stars) || stars < 0 || stars > 5 || !Number.isSafeInteger(offset) || offset < 0) return null;
  return api<import("./Reviews").Reviews>("products/" + id + "/reviews?stars=" + stars + "&offset=" + offset, {auth:false}).catch(() => null);
}
