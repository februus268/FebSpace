"use client";
import { Card as Panel } from "@/shared/ui/card";
import { Button } from "@/shared/ui/button";
import Link from "next/link";
import { Check, Plus, FileText, Figma, BookOpen } from "lucide-react";
import { useCart } from "../cart";
import { money, image, Product } from "./data";
export function Card({
  item,
  home = false,
  wide = false,
}: {
  item: Product;
  home?: boolean;
  wide?: boolean;
}) {
  const { ids, toggle } = useCart(),
    added = ids.includes(item.id),
    Icon =
      item.format === "PDF"
        ? FileText
        : item.format === "Figma"
          ? Figma
          : BookOpen;
  return (
    <Panel asChild>
      <article
        className={
          "p-2 flex flex-col relative " + (wide ? "sm:col-span-2" : "")
        }
      >
        <div
          className={
            "rounded-xl bg-soft overflow-hidden flex justify-center " +
            (wide
              ? "aspect-[2.84] max-sm:aspect-[2] max-sm:items-center"
              : "aspect-[4/3]")
          }
        >
          {home ? (
            <img
              alt=""
              className={
                "mt-6 h-fit rounded shadow-[0_3px_14px_#0002] " +
                (item.format === "PDF" ? "w-[64%]" : "w-[86%]")
              }
              src={image(item)}
            />
          ) : (
            <img
              alt=""
              className="w-full object-contain"
              src={"/art/shop" + item.art + ".svg"}
            />
          )}
        </div>
        <div className="pt-4 px-2.5 pb-2 flex-1 flex flex-col">
          <div className="row note">
            <span className="row !gap-1 border border-line rounded-full text-ink px-2 py-1 font-medium">
              <Icon size={13} />
              {item.format}
            </span>
            {item.detail}
          </div>
          <h3
            className={
              (home ? "mt-3 mb-4 " : "mt-4 mb-[17px] ") +
              (wide ? "sm:text-[26px]" : "")
            }
          >
            <Link
              className="after:absolute after:inset-0"
              href={"/product?id=" + item.id}
            >
              {item.title}
            </Link>
          </h3>
          <div className="between mt-auto">
            <b className="text-lg">{money(item.price)}</b>
            <Button
              className="relative"
              aria-pressed={added}
              onClick={() => toggle(item.id)}
            >
              {added ? <Check size={16} /> : <Plus size={16} />}
              {added ? "Added" : "Add"}
            </Button>
          </div>
        </div>
      </article>
    </Panel>
  );
}
