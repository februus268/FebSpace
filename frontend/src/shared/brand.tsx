import { T } from "@/shared/language";
import Link from "next/link";
const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() ?? "";
export const email = /^[^@\s?#&,;]+@[^@\s?#&,;]+\.[^@\s?#&,;]+$/.test(support) ? support : "";
export function Logo() {
  return (
    <Link href="/" className="row text-lg tracking-tight font-semibold">
      <svg width="22" height="22" fill="currentColor">
        <rect width="12" height="22" rx="3.5" />
        <rect x="14" width="8" height="10" rx="3" />
        <rect x="14" y="12" width="8" height="10" rx="3" />
      </svg>
      FebSpace
    </Link>
  );
}
export function Footer() {
  return (
    <footer className="row flex-wrap !gap-6 border-t border-line mt-24 pt-10 text-subtle">
      <Logo />© {new Date().getFullYear()} FebSpace
      <Link className="sm:ml-auto" href="/shop">
        <T en="Shop" vi="Cửa hàng" />
      </Link>
      <Link href="/track-order"><T en="Track an order" vi="Tra cứu đơn hàng" /></Link>
      <Link href="/policies">Policies & legal</Link>
      {email && <a href={"mailto:" + email}>{email}</a>}
    </footer>
  );
}
