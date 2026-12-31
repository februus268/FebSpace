import AccountLinkForm from "@/modules/auth/AccountLinkForm";

export const metadata = { title: "Verify your email — FebSpace" };

export default async function Page() {
  return <AccountLinkForm mode="verify-email" title="Verify your email" />;
}
