"use client";

import { LoadError } from "@/shared/ui/load-error";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <LoadError reset={reset} title="Unable to load the dashboard"
    description="Check your access and connection." />;
}
