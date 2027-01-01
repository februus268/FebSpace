import { Collection } from "@/modules/account/Collection";

export const metadata = { title: "recent | FebSpace", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  return <Collection kind="recent" params={await searchParams} />;
}
