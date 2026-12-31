"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Receipt, UserRound } from "lucide-react";
import { signOut } from "@/modules/auth/actions";
import { Card } from "@/shared/ui/card";

export default function Account({
  name,
  email,
  children,
}: {
  name?: string;
  email?: string;
  children: React.ReactNode;
}) {
  const path = usePathname();
  return (
    <>
      <h1 className="mt-4 mb-7">My account</h1>
      <div className="grid lg:grid-cols-[264px_minmax(0,1fr)] items-start gap-5">
        <Card className="p-3">
          {email && (
            <div className="p-3">
              <p className="font-semibold break-words">{name}</p>
              <p className="note break-all">{email}</p>
            </div>
          )}
          <nav aria-label="Account" className="border-y py-3">
            {[
              { href: "/account", label: "Profile", Icon: UserRound },
              { href: "/account/orders", label: "My orders", Icon: Receipt },
            ].map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={path === href ? "page" : undefined}
                className="row p-3 rounded-xl text-subtle hover:bg-soft aria-[current=page]:bg-soft aria-[current=page]:text-ink"
              >
                <Icon size={17} />
                {label}
              </Link>
            ))}
          </nav>
          <form action={signOut}>
            <button className="row p-3 mt-2 text-subtle">
              <LogOut size={17} /> Sign out
            </button>
          </form>
        </Card>
        <div className="grid gap-5 min-w-0">{children}</div>
      </div>
    </>
  );
}
