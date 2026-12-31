"use client";

import { LoadError } from "@/shared/ui/load-error";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <LoadError reset={reset} title="Something went wrong"
    description="We could not load this page. Check your connection and try again." />;
}
