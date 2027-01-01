import { mediaResponse } from "@/lib/api";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const path = params.get("path");
  const cover = path?.startsWith("/covers/");
  const preview = path?.startsWith("/previews/");
  if ((!cover && !preview) || !path || path.length > 100) return new Response(null, { status: 404 });
  return mediaResponse("admin/media/cover?path=" + encodeURIComponent(path)
    + "&variant=" + (preview ? "preview" : "medium"), true);
}
