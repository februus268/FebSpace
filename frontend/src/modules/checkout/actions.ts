"use server";

import { redirect } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { isId } from "../catalog/data";
import type { Order } from "./orders";

export async function quote(productId:string, code:string) {
  if (!isId(productId) || typeof code !== "string" || !/^[a-z0-9_-]{3,32}$/i.test(code)) return null;
  return api<import("./orders").Discount>("me/vouchers/preview", {method:"POST",body:{productId,code}}).catch(()=>null);
}

export async function placeOrder(productId: string, _previous: string, form:FormData) {
  if (!isId(productId)) return "Invalid document.";
  let order: Order;
  try {
    order = await api<Order>("orders", {
      method: "POST",
      body: { productId, voucherCode: String(form.get("voucherCode") ?? "").trim() || undefined },
      signal: AbortSignal.timeout(36000),
    });
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) redirect("/login?error=session");
      if (error.status === 403) return "An active customer account is required.";
      if (error.status === 409) return "Check My orders before trying again. If you already transferred money, wait for confirmation.";
    }
    return "Unable to start checkout. Check My orders before trying again.";
  }
  redirect("/checkout?order=" + order.id);
}

export async function checkOrder(id: string) {
  if (!isId(id)) return null;
  try {
    return await api<Order>("orders/" + id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/login?error=session");
    return null;
  }
}

export async function resendOrder(id: string) {
  if (!isId(id)) return "Invalid order.";
  try {
    await api("orders/" + id + "/resend", { method: "POST" });
    return "Delivery queued for your account email.";
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/login?error=session");
    if (error instanceof ApiError && [409, 429, 503].includes(error.status)) return error.message;
    return "Unable to queue delivery. Please try again later.";
  }
}

export async function checkPayment(id: string) {
  if (!isId(id)) return { message: "Invalid order." };
  try {
    const order = await api<Order>("orders/" + id + "/check-payment", { method: "POST" });
    return { order, message: order.status === "PENDING" ? "Still pending. Do not pay twice." : "" };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/login?error=session");
    if (error instanceof ApiError && [409, 429].includes(error.status)) return { message: error.message };
    return { message: "Unable to confirm payment yet. Wait before trying again." };
  }
}
