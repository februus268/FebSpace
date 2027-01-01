import { Label, T } from "@/shared/language";
import { MagicCard } from "@/shared/magicui/magic-card";
import { Button } from "@/shared/ui/button";
import Link from "next/link";
import { categories, money, productUrl, type Product } from "./data";
import { Cover } from "./Cover";

export function Card({ item }: { item: Product }) {
  return (
    <MagicCard>
      <article className="product-card h-full p-2 flex flex-col relative min-w-0">
        <div className="rounded-xl bg-soft overflow-hidden aspect-[2/3]">
          <Cover item={item} />
        </div>
        <div className="pt-4 px-2 sm:px-3 pb-2 sm:pb-3 flex-1 flex flex-col">
          <div className="between flex-wrap gap-1 note">
            <span className="category-label font-medium">
              <Label text={categories[item.category]} />
            </span>
            {item.downloadCount} <T en={item.downloadCount === 1 ? "download" : "downloads"} vi="lượt tải" />
          </div>
          <h3 className="mt-2 mb-5 break-words">
            <Link className="after:absolute after:inset-0" href={productUrl(item.slug)}>
              {item.title}
            </Link>
          </h3>
          <div className="card-actions between flex-wrap gap-2 mt-auto">
            <b className="text-lg">{money(item.price)}</b>
            <Button asChild className="relative max-sm:px-1">
              <Link href={"/checkout?buy=" + item.id}>
                {item.price ? <T en="Buy now" vi="Mua ngay" /> : <T en="Get document" vi="Nhận tài liệu" />}
              </Link>
            </Button>
          </div>
        </div>
      </article>
    </MagicCard>
  );
}
