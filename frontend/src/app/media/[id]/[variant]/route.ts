import { mediaResponse } from "@/lib/api";
import { isId } from "@/modules/catalog/data";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; variant: string }> }) {
  const { id, variant } = await params;
  if (!isId(id) || !["thumbnail", "medium", "large", "preview"].includes(variant)) {
    return new Response(null, { status: 404 });
  }
  return mediaResponse(`products/${id}/media/${variant}`);
}
