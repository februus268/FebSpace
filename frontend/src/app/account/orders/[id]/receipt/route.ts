import { downloadReceipt } from "@/lib/api";
import { isId } from "@/modules/catalog/data";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) return new Response(null, { status: 400 });
  const pdf = await downloadReceipt(id);
  if (!pdf.ok || pdf.headers.get("Content-Type")?.split(";")[0] !== "application/pdf") {
    await pdf.body?.cancel();
    return new Response("Receipt unavailable", { status: pdf.ok ? 502 : pdf.status });
  }
  return new Response(pdf.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": pdf.headers.get("Content-Disposition") || "attachment",
      "Cache-Control": "private, no-store",
    },
  });
}
