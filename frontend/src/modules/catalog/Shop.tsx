import Filters from "./Filters";
export default async function Shop({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const { category = "0", q = "" } = await searchParams;
  return (
    <Filters
      key={category + ":" + q}
      initial={String(category)}
      query={String(q)}
    />
  );
}
