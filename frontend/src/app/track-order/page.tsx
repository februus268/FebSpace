import { redirect } from "next/navigation";
import Tracker from "@/modules/account/Tracker";
import { getSession } from "@/modules/auth/session";

export const metadata = { title: "Track an order — FebSpace" };

export default async function TrackOrder({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login?next=track-order");
  const { code } = await searchParams;
  return <Tracker email={session.email} code={typeof code === "string" ? code.trim().toUpperCase() : ""} />;
}
