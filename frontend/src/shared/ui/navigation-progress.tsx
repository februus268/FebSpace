"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

export default function NavigationProgress() {
  const bar = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const query = useSearchParams().toString();

  useLayoutEffect(() => {
    const element = bar.current!;
    let timeout: number | undefined;
    function finish() {
      window.clearTimeout(timeout);
      element.removeAttribute("data-navigating");
    }
    function start(event: Event) {
      const target = (event as CustomEvent<URL>).detail;
      finish();
      if (target.pathname === path && target.searchParams.toString() === query) return;
      element.setAttribute("data-navigating", "");
      // An interrupted transition might never commit another URL.
      timeout = window.setTimeout(finish, 30000);
    }
    window.addEventListener("febspace:navigate", start);
    window.addEventListener("pageshow", finish);
    return () => {
      finish();
      window.removeEventListener("febspace:navigate", start);
      window.removeEventListener("pageshow", finish);
    };
  }, [path, query]);

  return <div ref={bar} className="navigation-progress" aria-hidden="true" />;
}
