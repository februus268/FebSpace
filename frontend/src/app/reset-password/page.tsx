import AccountLinkForm from "@/modules/auth/AccountLinkForm";

export const metadata = { title: "Reset your password — FebSpace" };

export default async function Page() {
  return <AccountLinkForm mode="reset-password" title="Reset your password" />;
}
