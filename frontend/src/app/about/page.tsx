import { pageMeta } from "@/lib/seo";
export const metadata = pageMeta("/about", "Giới thiệu và hỗ trợ | FebSpace", "Tìm hiểu về FebSpace và liên hệ hỗ trợ đơn hàng hoặc tài liệu.");
import { countPublishedProducts } from "@/modules/catalog/products";
import About from "@/modules/content/About";
import { Footer } from "@/shared/brand";

export default async function AboutPage() {
  const published = await countPublishedProducts().catch(() => null);
  return (
    <>
      <About published={published} />
      <Footer />
    </>
  );
}
