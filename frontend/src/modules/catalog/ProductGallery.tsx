import { Cover } from "./Cover";
import type { Product } from "./data";

export function ProductGallery({ item }: { item: Product }) {
  return (
    <section aria-label="Document cover" className="min-w-0">
      <div className="document-stage" role="img" aria-label={item.title + " cover"}>
        <Cover item={item} size="large" />
      </div>
    </section>
  );
}
