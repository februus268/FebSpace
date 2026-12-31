import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api, ApiError, SESSION_COOKIE } from "@/lib/api";

type Profile = {
  id: string;
  fullName: string;
  email: string;
  provider: "LOCAL" | "GOOGLE" | "GITHUB";
  role: "CUSTOMER" | "ADMIN";
  createdAt: string;
};

// Share the verified profile between the layout and page within one render.
export const getProfile = cache(async () => {
  if (!(await cookies()).get(SESSION_COOKIE)?.value) redirect("/login");
  try {
    return await api<Profile>("users/me");
  } catch (error) {
    if (error instanceof ApiError && [401, 403].includes(error.status))
      redirect("/login?error=session");
    return null;
  }
});

export const accountDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Asia/Ho_Chi_Minh",
});
