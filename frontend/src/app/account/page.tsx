import { Label, T } from "@/shared/language";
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
        <p role="alert"><T en="Unable to load your profile. Please try again later." vi="Không tải được hồ sơ. Vui lòng thử lại sau." /></p>
        <a href="/account" className="text-brand"><T en="Try again" vi="Thử lại" /></a>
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
          <h2><T en="Profile" vi="Hồ sơ" /></h2>
          <span className="rounded-md bg-soft px-2 py-1 text-sm">
            {profile.role === "ADMIN" ? "Administrator" : <T en="Customer" vi="Khách hàng" />}
          </span>
        </div>
        <dl className="grid sm:grid-cols-2 gap-6 my-6 border-y py-6">
          {details.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="note mb-1"><Label text={label} /></dt>
              <dd className="break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <Link className="row text-brand" href={profile.role === "ADMIN" ? "/admin" : "/account/orders"}>
          {profile.role === "ADMIN" ? "Open admin dashboard" : <T en="View my orders" vi="Xem đơn hàng" />} <ArrowRight size={16} />
        </Link>
      </Card>
      <Addresses key={profile.email} account={profile.email} />
    </>
  );
}
