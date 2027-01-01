"use client";

import { useState } from "react";
import { Skeleton } from "@/shared/ui/skeleton";
import { FileText } from "lucide-react";
import { categories, type Product } from "./data";

export function Cover({ item, size = "medium" }: {
  item: Product;
  size?: "thumbnail" | "medium" | "large";
}) {
  const [loaded, setLoaded] = useState<string>();
  const [broken, setBroken] = useState<string>();
  const original = item.coverImageUrl;
  const variant = (name: string) => original?.replace(/\/large(?=\?|$)/, "/" + name);
  const candidate = variant(size);
  // A missing responsive variant gets one retry using the original image.
  const responsive = size !== "thumbnail" && original && /\/large(?=\?|$)/.test(original);
  const primary = responsive ? "responsive:" + original : candidate;
  const retry = broken === primary;
  const url = retry ? original : candidate;
  const request = retry ? original : primary;
  if (url && request && broken !== request && broken !== original) {
    // Cards keep their previous 480px ceiling. Reserve the 800px cover for detail views.
    const srcSet = responsive && !retry
      ? `${variant("thumbnail")} 240w, ${variant("medium")} 480w` + (size === "large" ? `, ${original} 800w` : "")
      : undefined;
    const sizes = size === "medium"
      ? "auto, (min-width: 1024px) 320px, (min-width: 768px) 33vw, (min-width: 370px) 50vw, 100vw"
      : "(min-width: 1024px) 448px, (min-width: 768px) 352px, clamp(180px, 30svh, 280px)";
    return (
      <div className="relative h-full w-full">
        {loaded !== request && <Skeleton className="absolute inset-0 h-full bg-zinc-200/60" />}
        <img key={request} sizes={srcSet ? sizes : undefined}
          srcSet={srcSet} src={url} alt="" loading={size === "medium" ? "lazy" : "eager"} decoding="async" referrerPolicy="no-referrer"
          className="cover-image relative h-full w-full object-cover"
          ref={image => {
            // Cached images may finish before hydration attaches the load handler.
            if (image?.complete) {
              if (image.naturalWidth) setLoaded(request);
              else setBroken(request);
            }
          }}
          onLoad={() => setLoaded(request)} onError={() => setBroken(request)} />
      </div>
    );
  }
  return (
    <div className="grid h-full place-content-center justify-items-center gap-3 text-brand">
      <FileText className="size-12" strokeWidth={1.25} />
      <span className="text-sm font-medium">{categories[item.category]}</span>
    </div>
  );
}
