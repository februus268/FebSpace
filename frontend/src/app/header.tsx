"use client";
import { Button } from "@/shared/ui/button";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandItem,
} from "@/shared/ui/command";
import { products } from "@/modules/catalog/data";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Search, ShoppingBag, UserRound } from "lucide-react";
import { useState, useEffect } from "react";
import { useCart } from "@/modules/cart";
import { Logo } from "@/shared/brand";
export default function Header() {
  const path = usePathname(),
    { ids } = useCart(),
    router = useRouter(),
    [openSearch, setOpenSearch] = useState(false),
    [query, setQuery] = useState("");
  function visit(url: string) {
    setOpenSearch(false);
    router.push(url);
  }
  useEffect(() => {
    function open(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpenSearch(true);
      }
    }
    window.addEventListener("keydown", open);
    return () => window.removeEventListener("keydown", open);
  }, []);
  return (
    <header
      className={
        "row flex-wrap py-5 mb-1 sm:py-[22px] sm:mb-0 " +
        (path === "/shop" ? "max-w-[1248px] mx-auto" : "")
      }
    >
      <Logo />
      {path === "/checkout" ? (
        <Link href="/shop" className="row ml-auto h-11">
          <ArrowLeft size={18} />
          Back to shop
        </Link>
      ) : (
        <>
          <nav className="row order-last w-full justify-between md:order-none md:w-auto md:ml-6 md:gap-7 font-medium text-subtle">
            {[
              ["Shop", "/shop"],
              ["Templates", "/shop?category=templates"],
              ["Study notes", "/shop?category=1"],
              ["About", "/about"],
            ].map(([name, url]) => (
              <Link
                key={url}
                href={url}
                className={
                  (path === "/about" ? name === "About" : name === "Shop")
                    ? "text-ink"
                    : ""
                }
              >
                {name}
              </Link>
            ))}
          </nav>
          <Button
            className={
              "ml-auto h-11 w-11 !px-0 lg:!pl-4 lg:!pr-2 " +
              (path === "/shop" ? "lg:w-[284px] lg:text-base" : "lg:w-[234px]")
            }
            aria-label="Search"
            onClick={() => setOpenSearch(true)}
          >
            <Search size={17} />
            <span className="hidden lg:block mr-auto text-subtle font-normal">
              Search
            </span>
            <span className="note hidden lg:block rounded-full bg-soft px-2 py-1">
              Cmd+K
            </span>
          </Button>
          <Button asChild>
            <Link
              href="/checkout"
              aria-label="Shopping bag"
              className="relative h-11 w-11 !p-0"
            >
              <ShoppingBag size={18} />
              {ids.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 rounded-full bg-brand text-white text-xs px-1.5 py-0.5 border-2 border-white">
                  {ids.length}
                </span>
              )}
            </Link>
          </Button>
          {path === "/account" && (
            <UserRound size={40} className="border rounded-full p-2.5" />
          )}
        </>
      )}
      <CommandDialog
        open={openSearch}
        onOpenChange={setOpenSearch}
        title="Search documents"
        description="Search by name or file type"
      >
        <CommandInput
          aria-label="Search documents"
          placeholder="Search documents"
          className="pr-10"
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandItem
            forceMount
            value="search-all"
            onSelect={() =>
              visit("/shop?q=" + encodeURIComponent(query.trim()))
            }
          >
            <Search />{" "}
            {query.trim()
              ? "Search for “" + query.trim() + "”"
              : "Browse all documents"}
          </CommandItem>
          {products.map((item) => (
            <CommandItem
              key={item.id}
              value={item.title}
              keywords={[item.format]}
              onSelect={() => visit("/product?id=" + item.id)}
            >
              {item.title}
              <span className="note ml-auto">{item.format}</span>
            </CommandItem>
          ))}
        </CommandList>
      </CommandDialog>
    </header>
  );
}
