import { origin } from "@/lib/seo";
export default function robots() {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/checkout", "/auth/", "/orders/", "/track-order"] },
    sitemap: origin + "/sitemap.xml" };
}
