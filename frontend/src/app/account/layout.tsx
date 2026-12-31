import Account from "@/modules/account/Account";
import { getProfile } from "@/modules/account/profile";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  return (
    <Account name={profile?.fullName} email={profile?.email}>
      {children}
    </Account>
  );
}
