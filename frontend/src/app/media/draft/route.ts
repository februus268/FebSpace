import { mediaResponse } from "@/lib/api";

export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get("path");
  if (!path?.startsWith("/covers/") || path.length > 100) return new Response(null, { status: 404 });
  return mediaResponse("admin/media/cover?path=" + encodeURIComponent(path), true);
}
