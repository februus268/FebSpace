"use client";

import { LoadError } from "@/shared/ui/load-error";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <LoadError reset={reset} title="Unable to load documents right now."
    description="Check your connection and try again." />;
}
