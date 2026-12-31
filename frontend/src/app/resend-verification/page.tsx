import AccountLinkForm from "@/modules/auth/AccountLinkForm";

export const metadata = { title: "Resend verification email — FebSpace" };

export default async function Page() {
  return <AccountLinkForm mode="resend-verification" title="Resend verification email" />;
}
