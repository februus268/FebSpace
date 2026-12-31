import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card } from "@/shared/ui/card";
import { Addresses } from "@/modules/account/Addresses";
import { accountDate, getProfile } from "@/modules/account/profile";

export const metadata = { title: "Profile — FebSpace" };

const providers = { LOCAL: "Email and password", GOOGLE: "Google", GITHUB: "GitHub" };

export default async function Profile() {
  const profile = await getProfile();
  if (!profile) {
    return (
      <Card className="pad">
        <p role="alert">Unable to load your profile. Please try again later.</p>
        <a href="/account" className="text-brand">Try again</a>
      </Card>
    );
  }

  const details = [
    ["Full name", profile.fullName],
    ["Email", profile.email],
    ["Sign-in method", providers[profile.provider]],
    ["Member since", accountDate.format(new Date(profile.createdAt))],
  ];

  return (
    <>
      <Card className="pad">
        <div className="between flex-wrap gap-3">
          <h2>Profile</h2>
          <span className="rounded-full bg-soft px-3 py-1 text-sm">
            {profile.role === "ADMIN" ? "Administrator" : "Customer"}
          </span>
        </div>
        <dl className="grid sm:grid-cols-2 gap-6 my-6 border-y py-6">
          {details.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="note mb-1">{label}</dt>
              <dd className="break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <Link className="row text-brand" href={profile.role === "ADMIN" ? "/admin" : "/account/orders"}>
          {profile.role === "ADMIN" ? "Open admin dashboard" : "View my orders"} <ArrowRight size={16} />
        </Link>
      </Card>
      <Addresses key={profile.email} account={profile.email} />
    </>
  );
}
