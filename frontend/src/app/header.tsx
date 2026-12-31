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
    <header
      className={
        "row flex-wrap py-5 mb-1 sm:py-[22px] sm:mb-0 " +
        (path === "/shop"
          ? "max-w-[1248px] mx-auto"
          : auth
            ? "sm:py-[23px] gap-3"
            : "")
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
          <nav
            className={`row order-last w-full justify-between md:order-none md:w-auto md:gap-7 font-medium text-subtle ${auth ? "md:ml-9" : "md:ml-6"}`}
          >
            {[
              ["Shop", "/shop"],
              ["Templates", "/shop?category=TEMPLATE"],
              ["Study notes", "/shop?category=ACADEMIC"],
              ["About", "/about"],
            ].map(([name, url]) => (
              <Link
                key={url}
                href={url}
                className={
                  ((path === "/about" && name === "About") ||
                    (path === "/shop" && name === "Shop"))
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
              "ml-auto w-11 !px-0 lg:!pl-4 lg:!pr-2 " +
              (auth ? "h-[42px] " : "h-11 ") +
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
          <Button asChild className={auth ? "size-[42px] !p-0" : "size-11 !p-0"}>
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
