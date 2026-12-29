"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Search, ShoppingBag, UserRound } from "lucide-react";
import { useRef, useEffect } from "react";
import { useCart } from "@/modules/cart";
import { Logo } from "@/shared/brand";
export default function Header() {
  const path = usePathname(),
    { ids } = useCart(),
    search = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    function open(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        search.current?.showModal();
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
          <nav className="row order-last w-full justify-between md:order-none md:w-auto md:ml-6 md:gap-7 font-medium text-muted">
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
          <button
            className={
              "btn ml-auto h-11 w-11 !px-0 lg:!pl-4 lg:!pr-2 " +
              (path === "/shop" ? "lg:w-[284px] lg:text-base" : "lg:w-[234px]")
            }
            aria-label="Search"
            onClick={() => search.current?.showModal()}
          >
            <Search size={17} />
            <span className="hidden lg:block mr-auto text-muted font-normal">
              Search
            </span>
            <span className="note hidden lg:block rounded-full bg-soft px-2 py-1">
              Cmd+K
            </span>
          </button>
          <Link
            href="/checkout"
            aria-label="Shopping bag"
            className="btn relative h-11 w-11 !p-0"
          >
            <ShoppingBag size={18} />
            {ids.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 rounded-full bg-accent text-white text-xs px-1.5 py-0.5 border-2 border-white">
                {ids.length}
              </span>
            )}
          </Link>
          {path === "/account" && (
            <UserRound size={40} className="border rounded-full p-2.5" />
          )}
        </>
      )}
      <dialog ref={search} className="panel pad">
        <form action="/shop" className="grid gap-4">
          <div className="between">
            <h3>Search documents</h3>
            <button type="button" onClick={() => search.current?.close()}>
              Close
            </button>
          </div>
          <input
            name="q"
            placeholder="Search"
            aria-label="Search documents"
            autoFocus
          />
          <button className="btn primary">Search</button>
        </form>
      </dialog>
    </header>
  );
}
