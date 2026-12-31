"use client";

import { useState } from "react";
import { Skeleton } from "@/shared/ui/skeleton";
import { FileText } from "lucide-react";
import { categories, coverUrl, mediaUrl, type Product } from "./data";

export function Cover({ item, size = "medium" }: {
  item: Product;
  size?: "thumbnail" | "medium" | "large";
}) {
  const [loaded, setLoaded] = useState<string>();
  const [broken, setBroken] = useState<string>();
  const original = mediaUrl(item.coverImageUrl);
  const candidate = original && coverUrl(original, size);
  const url = broken === original ? null : candidate === broken ? original : candidate;
  if (url && broken !== url)
    return (
      <div className="relative h-full w-full">
        {loaded !== url && <Skeleton className="absolute inset-0 h-full bg-zinc-200/60" />}
        <img src={url} alt="" loading={size === "medium" ? "lazy" : "eager"} decoding="async" referrerPolicy="no-referrer"
          className="cover-image relative h-full w-full object-contain"
          ref={image => {
            // Cached images may finish before hydration attaches the load handler.
            if (image?.complete) {
              if (image.naturalWidth) setLoaded(url);
              else setBroken(url);
            }
          }}
          onLoad={() => setLoaded(url)} onError={() => setBroken(url)} />
      </div>
    );
  return (
    <div className="grid h-full place-content-center justify-items-center gap-3 text-brand">
      <FileText className="size-12" strokeWidth={1.25} />
      <span className="text-sm font-medium">{categories[item.category]}</span>
    </div>
  );
}
