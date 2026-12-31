import { redirect } from "next/navigation";
import { getSession } from "@/modules/auth/session";
import { getProfile } from "@/modules/account/profile";
import Dashboard, { type AdminParams } from "@/modules/admin/Dashboard";

export const metadata = {
  title: "Admin — FebSpace",
  robots: { index: false, follow: false },
};

export default async function Admin({ searchParams }: { searchParams: Promise<AdminParams> }) {
  const session = await getSession();
  if (!session) redirect("/login?next=admin");
  const profile = await getProfile();
  if (!profile) return <p role="alert">Unable to verify your account. Please try again.</p>;
  if (profile.role !== "ADMIN") redirect("/account");
  // The database role may have changed since Spring issued the current JWT.
  if (session.role !== profile.role) redirect("/login?error=role&next=admin");
  return <Dashboard params={await searchParams} />;
}
