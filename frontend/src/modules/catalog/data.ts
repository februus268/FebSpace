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
  previewIsPdf?: boolean;
  previewUrl: string | null;
  previewUrls?: string[];
  downloadCount: number;
  createdAt: string;
  updatedAt: string;
};

const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
export const money = (price: number) => price === 0 ? "Free" : vnd.format(price);
export const productUrl = (slug: string) => "/product?slug=" + encodeURIComponent(slug);
export const isId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
