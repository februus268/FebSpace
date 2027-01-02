"use client";
import { Label, T } from "@/shared/language";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SubmitButton } from "@/shared/ui/submit-button";
import { Gift, LogOut, Receipt, UserRound, Heart, History, Library } from "lucide-react";
import { signOut } from "@/modules/auth/actions";
import { Card } from "@/shared/ui/card";

export default function Account({
  identity,
  children,
}: {
  identity: React.ReactNode;
  children: React.ReactNode;
}) {
  const path = usePathname();
  return (
    <>
      <h1 className="mt-4 mb-7"><T en="My account" vi="Tài khoản của tôi" /></h1>
      <div className="grid lg:grid-cols-[264px_minmax(0,1fr)] items-start gap-5">
        <Card className="p-3">
          {identity}
          <nav aria-label="Account" className="border-y py-3">
            {[
              { href: "/account", label: "Profile", Icon: UserRound },
              { href: "/account/library", label: "My library", Icon: Library },
              { href: "/account/wishlist", label: "Wishlist", Icon: Heart },
              { href: "/account/recent", label: "Recently viewed", Icon: History },
              { href: "/account/growth", label: "Email & referrals", Icon: Gift },
              { href: "/account/orders", label: "My orders", Icon: Receipt },
            ].map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={path === href ? "page" : undefined}
                className="row px-3 py-2.5 rounded-lg text-subtle hover:bg-soft aria-[current=page]:bg-soft aria-[current=page]:text-ink"
              >
                <Icon size={16} />
                <Label text={label} />
              </Link>
            ))}
          </nav>
          <form action={signOut}>
            <SubmitButton variant="ghost" pendingLabel="Signing out…" className="p-3 mt-2 text-subtle">
              <LogOut size={16} /> <T en="Sign out" vi="Đăng xuất" />
            </SubmitButton>
          </form>
        </Card>
        <div className="grid gap-5 min-w-0">{children}</div>
      </div>
    </>
  );
}
