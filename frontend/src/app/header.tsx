"use client";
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
  Inbox,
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
      <header className="row h-[88px] max-[380px]:gap-1.5">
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
    <header className="store-header row flex-wrap gap-2 py-3 md:py-5">
      <Logo />
      {path === "/checkout" ? (
        <Link href="/shop" className="row ml-auto h-11">
          <ArrowLeft size={18} />
          Back to shop
        </Link>
      ) : (
        <>
          <nav aria-label="Main" className="row order-last w-full justify-between md:order-none md:w-auto md:gap-6 md:ml-6 font-medium text-subtle">
            {[
              ["Shop", "/shop"],
              ["Templates", "/shop?category=TEMPLATE"],
              ["Study notes", "/shop?category=ACADEMIC"],
              ["About", "/about"],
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
          <Button
            className="ml-auto size-11 !px-0 lg:w-60 lg:!pl-4 lg:!pr-2"
            aria-label="Search"
            onClick={() => setOpenSearch(true)}
          >
            <Search size={18} />
            <span className="hidden lg:block mr-auto text-subtle font-normal">
              Search
            </span>
            <kbd className="hidden lg:block rounded-md border bg-soft px-2 py-1 font-sans text-xs text-subtle">{shortcut}</kbd>
          </Button>
          <Button asChild className="size-11 !p-0">
            <Link href="/account/orders" aria-label="My orders" title="My orders"
              aria-current={path === "/account/orders" ? "page" : undefined}>
              <Inbox size={18} />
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
          {products === null && (
            <div className="grid gap-5 p-3">
              <LoadingStatus>Searching documents…</LoadingStatus>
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
              <span className="note ml-auto">{categories[item.category]}</span>
            </CommandItem>
          ))}
        </CommandList>
      </CommandDialog>
    </header>
  );
}
