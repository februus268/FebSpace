import { downloadOrder } from "@/lib/api";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
    return new Response("Invalid order ID", { status: 400 });
  const file = await downloadOrder(id);
  if (!file.ok) return new Response("Download unavailable", { status: file.status });
  return new Response(file.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": file.headers.get("Content-Disposition") || "attachment",
      "Cache-Control": "private, no-store",
    },
  });
}
