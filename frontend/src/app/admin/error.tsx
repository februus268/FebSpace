"use client";
import { Button } from "@/shared/ui/button";

export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <div className="pad">
      <p role="alert" className="mb-4">Unable to load the dashboard. Check your access and connection.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
