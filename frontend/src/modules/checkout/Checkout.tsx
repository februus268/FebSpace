import Payment from "./Payment";
export default async function Checkout({
  searchParams,
}: {
  searchParams: Promise<{ buy?: string }>;
}) {
  return <Payment buy={Number((await searchParams).buy)} />;
}
