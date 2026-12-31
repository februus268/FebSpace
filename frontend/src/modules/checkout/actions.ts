"use server";

import { redirect } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { isId } from "../catalog/data";
import type { Order } from "./orders";

export async function placeOrder(productId: string, _previous: string) {
  if (!isId(productId)) return "Invalid document.";
  let order: Order;
  try {
    order = await api<Order>("orders", {
      method: "POST",
      body: { productId },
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
