"use client";

import { useState } from "react";
import { Cover } from "./Cover";
import { ProductPreview } from "./ProductPreview";
import type { Product } from "./data";

export function ProductGallery({ item }: { item: Product }) {
  const [sample, select] = useState<number | null>(null);
  const [broken, setBroken] = useState(false);
  const previews = item.previewUrls?.length ? item.previewUrls : item.previewUrl ? [item.previewUrl] : [];
  const image = !broken && !item.previewIsPdf && sample !== null ? previews[sample] : null;
  return (
    <section aria-label="Document gallery" className="min-w-0">
      <div className={image ? "document-stage document-stage-preview" : "document-stage"}
        role="img" aria-label={item.title + (image ? " sample" : " cover")}>
        {image ? (
          <img src={image} alt={item.title + " sample"} className="h-auto w-full"
            onError={() => setBroken(true)} />
        ) : <Cover item={item} size="large" />}
      </div>
      {(item.previewUrl || item.previewUrls?.length) && (
        <div className="mt-3 flex items-center gap-2 overflow-x-auto">
          <button className="document-thumb" aria-label="Show cover" aria-pressed={sample === null}
            onClick={() => select(null)}>
            <Cover item={item} size="thumbnail" />
          </button>
          {!item.previewIsPdf && previews.map((src, index) => (
            <button key={src} className="document-thumb" aria-label={`Show sample image ${index + 1}`}
              aria-pressed={sample === index} onClick={() => select(index)}>
              <img src={src} alt="" loading="lazy" className="size-full object-cover object-top"
                onError={() => setBroken(true)} />
            </button>
          ))}
          {item.previewUrl && <ProductPreview src={item.previewUrl} sources={previews} title={item.title} />}
        </div>
      )}
    </section>
  );
}
