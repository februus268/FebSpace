import { countPublishedProducts } from "@/modules/catalog/products";
import About from "@/modules/content/About";

export default async function AboutPage() {
  const published = await countPublishedProducts().catch(() => null);
  return <About published={published} />;
}
