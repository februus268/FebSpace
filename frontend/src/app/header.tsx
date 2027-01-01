"use client";
import { Label, T, LanguageSwitch, useVietnamese } from "@/shared/language";
import { Button } from "@/shared/ui/button";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandItem,
} from "@/shared/ui/command";
import { categories, productUrl } from "@/modules/catalog/data";
import { suggestions } from "@/modules/catalog/actions";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ArrowLeft,
  Search,
  ShoppingCart,
  UserRound,
} from "lucide-react";
import { useState, useEffect } from "react";
import { LoadingStatus, Skeleton } from "@/shared/ui/skeleton";
import { Logo } from "@/shared/brand";
export default function Header({ signedIn }: { signedIn: boolean }) {
  const [shortcut, setShortcut] = useState("Ctrl K");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut("⌘ K");
  }, []);
  const accountUrl = signedIn ? "/account" : "/login";
  const vi = useVietnamese();
  const path = usePathname(),
    router = useRouter(),
    [openSearch, setOpenSearch] = useState(false),
    [query, setQuery] = useState(""),
    [products, setProducts] = useState<Awaited<ReturnType<typeof suggestions>> | null>(null);
  useEffect(() => {
    if (!openSearch) return;
    setProducts(null);
    let active = true;
    const timer = setTimeout(async () => {
      const items = await suggestions(query).catch(() => []);
      if (active) setProducts(items);
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [openSearch, query]);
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
    if (path === "/admin") return;
    window.addEventListener("keydown", open);
    return () => window.removeEventListener("keydown", open);
  }, [path]);
  if (path === "/admin")
    return (
      <header className="row h-[88px] max-[380px]:gap-0.5 max-[380px]:[&_[data-slot=button]]:size-9.5">
        <Logo />
        <span className="max-[380px]:hidden rounded-full bg-white border px-2.5 py-0.5 text-[13px] font-medium text-subtle">
          Admin
        </span>
        <Button asChild className="ml-auto px-2 gap-1.5 sm:px-[18px]">
          <Link href="/shop">
            View shop <ArrowUpRight size={16} />
          </Link>
        </Button>
        <Button asChild className="size-[42px] shrink-0 !p-0">
          <Link href={accountUrl} aria-label={signedIn ? "Profile" : "Log in"}>
            <UserRound size={18} />
          </Link>
        </Button>
      </header>
    );
  const auth = path === "/login" || path === "/register";
  return (
    <header className="store-header row flex-wrap gap-2 max-[380px]:gap-0.5 max-[380px]:[&_[data-slot=button]]:size-9 py-3 md:py-5">
      <Logo />
      {path === "/checkout" ? (
        <Link href="/shop" className="row ml-auto h-11">
          <ArrowLeft size={18} />
          <T en="Back to shop" vi="Về cửa hàng" />
        </Link>
      ) : (
        <>
          <nav aria-label="Main" className="row order-last w-full justify-between lg:order-none lg:w-auto lg:gap-5 lg:ml-4 font-medium text-subtle">
            {[
              [vi ? "Cửa hàng" : "Shop", "/shop"],
              [vi ? "Biểu mẫu" : "Templates", "/shop?category=TEMPLATE"],
              [vi ? "Ôn tập" : "Study notes", "/shop?category=ACADEMIC"],
              [vi ? "Giới thiệu" : "About", "/about"],
            ].map(([name, url]) => (
              <Link
                key={url}
                href={url}
                aria-current={path === url ? "page" : undefined}
                className="aria-[current=page]:text-ink"
              >
                {name}
              </Link>
            ))}
          </nav>
          <LanguageSwitch />
          <Button
            className="size-11 !px-0 lg:w-44 lg:!pl-4 lg:!pr-2"
            aria-label="Search"
            onClick={() => setOpenSearch(true)}
          >
            <Search size={18} />
            <span className="hidden lg:block mr-auto text-subtle font-normal">
              <T en="Search" vi="Tìm kiếm" />
            </span>
            <kbd className="hidden lg:block rounded-md border bg-soft px-2 py-1 font-sans text-xs text-subtle">{shortcut}</kbd>
          </Button>
          <Button asChild className="size-11 !p-0">
            <Link href="/account/orders" aria-label={vi ? "Giỏ hàng và đơn hàng" : "Cart and orders"} title={vi ? "Giỏ hàng và đơn hàng" : "Cart and orders"}
              aria-current={path === "/account/orders" ? "page" : undefined}>
              <ShoppingCart size={20} />
            </Link>
          </Button>
          {!auth && (
            <Button asChild className="size-11 !p-0">
              <Link href={accountUrl} aria-label={signedIn ? "Profile" : "Log in"}>
                <UserRound size={18} />
              </Link>
            </Button>
          )}
        </>
      )}
      <CommandDialog
        open={openSearch}
        onOpenChange={setOpenSearch}
        title="Search documents"
        description="Search by title or description"
      >
        <CommandInput
          aria-label="Search documents"
          placeholder={vi ? "Tìm tài liệu" : "Search documents"}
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
              ? (vi ? "Tìm “" : "Search for “") + query.trim() + "”"
              : vi ? "Xem tất cả tài liệu" : "Browse all documents"}
          </CommandItem>
          {products === null && (
            <div className="grid gap-5 p-3">
              <LoadingStatus><T en="Searching documents…" vi="Đang tìm tài liệu…" /></LoadingStatus>
              <Skeleton className="w-3/4" />
              <Skeleton className="w-1/2" />
              <Skeleton className="w-2/3" />
            </div>
          )}
          {products?.map((item) => (
            <CommandItem
              key={item.id}
              value={item.id}
              forceMount
              onSelect={() => visit(productUrl(item.slug))}
            >
              {item.title}
              <span className="note ml-auto"><Label text={categories[item.category]} /></span>
            </CommandItem>
          ))}
        </CommandList>
      </CommandDialog>
    </header>
  );
}
