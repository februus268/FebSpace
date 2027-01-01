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
