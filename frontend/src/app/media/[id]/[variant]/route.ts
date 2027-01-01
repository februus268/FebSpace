import { mediaResponse } from "@/lib/api";
import { isId } from "@/modules/catalog/data";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; variant: string }> }) {
  const { id, variant } = await params;
  if (!isId(id) || !["thumbnail", "medium", "large", "preview"].includes(variant)) {
    return new Response(null, { status: 404 });
  }
  const index = new URL(request.url).searchParams.get("index");
  if (variant === "preview" && index !== null && !/^[0-4]$/.test(index)) {
    return new Response(null, { status: 404 });
  }
  return mediaResponse(`products/${id}/media/${variant}`
    + (variant === "preview" && index !== null ? "?index=" + index : ""));
}
