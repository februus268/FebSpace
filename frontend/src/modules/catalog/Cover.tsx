"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { categories, mediaUrl, type Product } from "./data";

export function Cover({ item }: { item: Product }) {
  const [broken, setBroken] = useState(false);
  const url = mediaUrl(item.coverImageUrl);
  if (url && !broken)
    return (
      <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer"
        className="h-full w-full object-contain" onError={() => setBroken(true)} />
    );
  return (
    <div className="grid h-full place-content-center justify-items-center gap-3 text-brand">
      <FileText className="size-12" strokeWidth={1.25} />
      <span className="text-sm font-medium">{categories[item.category]}</span>
    </div>
  );
}
