import { NextRequest, NextResponse } from "next/server";
import { getSecureReport } from "@/lib/supabase";
import { buildReportHtml, htmlToPdf, PdfReportData } from "@/lib/pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * GET /api/report/[id]/pdf?token=...
 * رمز الوصول إلزامي (403 دونه) + الدفع مؤكَّد عبر webhook ميسّر فقط (402 دونه).
 */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.nextUrl.searchParams.get("token");
  const access = await getSecureReport(params.id, token);
  if (!access.ok) {
    return NextResponse.json(
      { error: access.status === 404 ? "التقرير غير موجود" : "رمز الوصول غير صحيح أو مفقود" },
      { status: access.status }
    );
  }
  const report = access.report;
  if (report.payment_status !== "paid") {
    return NextResponse.json({ error: "التقرير مقفل — يلزم إتمام الدفع أولاً" }, { status: 402 });
  }

  try {
    const html = buildReportHtml(report.report_data as PdfReportData, report.id);
    const pdf = await htmlToPdf(html);

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="momtathil-report-${report.id.slice(0, 8)}.pdf"; filename*=UTF-8''${encodeURIComponent("تقرير-الامتثال-ممتثل-AI.pdf")}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("pdf error:", e);
    return NextResponse.json({ error: "تعذّر توليد ملف PDF — حاول مجدداً" }, { status: 500 });
  }
}
