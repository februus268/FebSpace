export const categories = {
  TECH: "Technology",
  ACADEMIC: "Study notes",
  TEMPLATE: "Templates",
  CAREER: "Career",
} as const;

export type Product = {
  id: string;
  title: string;
  slug: string;
  category: keyof typeof categories;
  description: string;
  price: number;
  coverImageUrl: string | null;
  previewUrl: string | null;
  downloadCount: number;
  createdAt: string;
  updatedAt: string;
};

const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
export const money = (price: number) => price === 0 ? "Free" : vnd.format(price);
export const productUrl = (slug: string) => "/product?slug=" + encodeURIComponent(slug);
export const isId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);

// Only versioned cover sets have sibling renditions. Legacy and external URLs stay intact.
export function coverUrl(url: string, size: "thumbnail" | "medium" | "large") {
  return url.replace(/(\/covers\/[0-9a-f-]{36}\/)large\.webp$/i, "$1" + size + ".webp");
}

export function mediaUrl(value: string | null) {
  if (!value) return null;
  if (/^\/(?![\\/])/.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {}
  return null;
}
