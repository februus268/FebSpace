"use client";

import { useState } from "react";
import { Cover } from "./Cover";
import { ProductPreview } from "./ProductPreview";
import type { Product } from "./data";

export function ProductGallery({ item }: { item: Product }) {
  const [sample, select] = useState(false);
  const [broken, setBroken] = useState(false);
  const image = !broken && !item.previewIsPdf && item.previewUrl;
  return (
    <section aria-label="Document gallery" className="min-w-0">
      <div className="document-stage" role="img" aria-label={item.title + (sample && image ? " sample" : " cover")}>
        {image && sample ? (
          <img src={image} alt={item.title + " sample"} className="h-full w-full object-contain"
            onError={() => setBroken(true)} />
        ) : <Cover item={item} size="large" />}
      </div>
      {item.previewUrl && (
        <div className="mt-3 flex items-center gap-2">
          {image && (
            <>
              <button className="document-thumb" aria-label="Show cover" aria-pressed={!sample}
                onClick={() => select(false)}>
                <Cover item={item} size="thumbnail" />
              </button>
              <button className="document-thumb" aria-label="Show sample page" aria-pressed={sample}
                onClick={() => select(true)}>
                <img src={image} alt="" loading="lazy" className="size-full object-cover object-top"
                  onError={() => setBroken(true)} />
              </button>
            </>
          )}
          <ProductPreview src={item.previewUrl} title={item.title} />
        </div>
      )}
    </section>
  );
}
