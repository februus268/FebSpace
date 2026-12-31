import { CircleAlert, FileSearch, Inbox } from "lucide-react";
import { Button } from "./button";
import Link from "next/link";

export function StatePanel({ title, description, type = "empty", href, label, children }: {
  title: string; description: string; type?: "error" | "empty" | "search";
  href?: string; label?: string; children?: React.ReactNode;
}) {
  const Icon = type === "error" ? CircleAlert : type === "search" ? FileSearch : Inbox;
  return (
    <section className="grid justify-items-center text-center gap-3 py-12 px-5 rounded-[20px] border bg-white">
      <span className="grid place-items-center size-14 rounded-full bg-blue-50 text-brand">
        <Icon aria-hidden size={26} />
      </span>
      <h2 role={type === "error" ? "alert" : undefined}>{title}</h2>
      <p className="max-w-md text-subtle">{description}</p>
      <div className="row justify-center flex-wrap mt-2">
        {children}
        {href && label && <Button asChild><Link href={href}>{label}</Link></Button>}
      </div>
    </section>
  );
}
