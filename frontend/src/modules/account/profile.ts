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
export const readProfile = cache(async () => {
  if (!(await cookies()).get(SESSION_COOKIE)?.value) return undefined;
  try {
    return await api<Profile>("users/me");
  } catch (error) {
    if (error instanceof ApiError && [401, 403].includes(error.status))
      return undefined;
    return null;
  }
});

// Only the page knows which destination to preserve after sign-in.
export async function getProfile(login = "/login") {
  const profile = await readProfile();
  if (profile === undefined) redirect(login);
  return profile;
}

export const accountDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Asia/Ho_Chi_Minh",
});
