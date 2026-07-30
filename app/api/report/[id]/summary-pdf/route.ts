import { NextRequest, NextResponse } from "next/server";
import { getSecureReport } from "@/lib/supabase";
import { buildSummaryHtml, htmlToPdf, PdfReportData } from "@/lib/pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * GET /api/report/[id]/summary-pdf?token=...
 * ملخص تنفيذي من صفحة واحدة (درجة + توزيع خطورة + تاريخ فحص فقط)
 * للمشاركة مع بنك أو مستثمر — يتطلب رمز الوصول وحالة دفع مؤكدة.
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
    return NextResponse.json({ error: "الملخص التنفيذي متاح بعد إتمام الدفع فقط" }, { status: 402 });
  }

  try {
    const html = buildSummaryHtml(report.report_data as PdfReportData, report.id);
    const pdf = await htmlToPdf(html);

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="momtathil-summary-${report.id.slice(0, 8)}.pdf"; filename*=UTF-8''${encodeURIComponent("ملخص-الامتثال-التنفيذي.pdf")}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("summary-pdf error:", e);
    return NextResponse.json({ error: "تعذّر توليد الملخص — حاول مجدداً" }, { status: 500 });
  }
}
