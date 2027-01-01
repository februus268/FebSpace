import { Suspense } from "react";
import Account from "@/modules/account/Account";
import { readProfile } from "@/modules/account/profile";
import { Skeleton } from "@/shared/ui/skeleton";

async function Identity() {
  const profile = await readProfile();
  if (!profile) return null;
  return (
    <div className="p-3">
      <p className="font-semibold break-words">{profile.fullName}</p>
      <p className="note break-all">{profile.email}</p>
    </div>
  );
}

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const identity = (
    <Suspense fallback={<div className="p-3"><Skeleton className="w-2/3 mb-2" /><Skeleton /></div>}>
      <Identity />
    </Suspense>
  );
  return <Account identity={identity}>{children}</Account>;
}
