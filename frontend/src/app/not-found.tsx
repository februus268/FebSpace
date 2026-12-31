import { StatePanel } from "@/shared/ui/state-panel";

export default function NotFound() {
  return <StatePanel type="search" title="404 · Page not found"
    description="The link may be outdated or the document may no longer be available."
    href="/shop" label="Browse the shop" />;
}
