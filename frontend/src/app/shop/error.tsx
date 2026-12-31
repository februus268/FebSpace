"use client";

import { Button } from "@/shared/ui/button";

export default function CatalogError({ reset }: { reset: () => void }) {
  return (
    <section className="pad">
      <p role="alert" className="mb-4">Unable to load documents right now.</p>
      <Button onClick={reset}>Try again</Button>
    </section>
  );
}
