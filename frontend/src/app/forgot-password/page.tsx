import AccountLinkForm from "@/modules/auth/AccountLinkForm";
import { api } from "@/lib/api";

export const metadata = { title: "Forgot password? — FebSpace" };

export default async function Page() {
  const mail = await api<{configured: boolean}>("auth/mail-status", { auth: false }).catch(() => null);
  return <AccountLinkForm mode="forgot-password" title="Forgot password?" configured={mail?.configured} />;
}
