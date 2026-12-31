import { redirect } from "next/navigation";
import { api, ApiError } from "@/lib/api";

export async function adminApi<T>(path: string) {
  try {
    return await api<T>(path);
  } catch (error) {
    if (error instanceof ApiError && [401, 403].includes(error.status))
      redirect("/login?error=session&next=admin");
    console.error("Dashboard request failed", path.split("?")[0],
      error instanceof ApiError ? error.status : "connection error");
    throw error;
  }
}
