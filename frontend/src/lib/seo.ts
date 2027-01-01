import type { Metadata } from "next";

export const origin = "https://febspace.nvcongquyen.tech";
export function pageMeta(path: string, title: string, description: string, cover?: string): Metadata {
  const url = origin + path;
  const images = cover ? [new URL(cover, origin).href] : undefined;
  return {
    title, description, alternates: { canonical: url },
    openGraph: { type: "website", siteName: "FebSpace", url, title, description, images },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images },
  };
}
