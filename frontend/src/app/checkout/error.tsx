"use client";

import { LoadError } from "@/shared/ui/load-error";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <LoadError reset={reset} title="Checkout is temporarily unavailable"
    description="Check your orders before paying again." orders />;
}
