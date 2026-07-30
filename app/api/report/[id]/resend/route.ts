import { NextRequest, NextResponse } from "next/server";
import { getSecureReport } from "@/lib/supabase";
import { sendReportEmail } from "@/lib/mailer";
import { buildReportHtml, htmlToPdf, PdfReportData } from "@/lib/pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST /api/report/[id]/resend
 * يعيد إرسال التقرير الكامل إلى بريد العميل المسجَّل في الفحص.
 * يتطلب رمز الوصول + حالة دفع مؤكدة.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { token } = await req.json().catch(() => ({}));
    const access = await getSecureReport(params.id, typeof token === "string" ? token : null);
    if (!access.ok) {
      return NextResponse.json(
        { error: access.status === 404 ? "التقرير غير موجود" : "رمز الوصول غير صحيح أو مفقود" },
        { status: access.status }
      );
    }
    const report = access.report;
    if (report.payment_status !== "paid") {
      return NextResponse.json({ error: "إعادة الإرسال متاحة بعد إتمام الدفع فقط" }, { status: 402 });
    }

    const rd = (report.report_data ?? {}) as PdfReportData;
    const to = String(rd.answers?.email ?? "").trim();
    if (!to) {
      return NextResponse.json({ error: "لا يوجد بريد مسجَّل لهذا التقرير" }, { status: 400 });
    }

    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
    const reportUrl = `${siteUrl}/report/${report.id}?token=${report.access_token}`;

    let pdfBuffer: Buffer | undefined;
    try {
      pdfBuffer = await htmlToPdf(buildReportHtml(rd, report.id));
    } catch (pdfErr) {
      console.error("resend: PDF attach failed, sending without attachment:", pdfErr);
    }

    const sent = await sendReportEmail({
      to,
      businessName: String(rd.businessName ?? rd.answers?.businessName ?? "منشأتك"),
      score: rd.score ?? 0,
      violationsCount: rd.violations?.length ?? 0,
      reportUrl,
      pdfBuffer,
      pdfFilename: "تقرير-الامتثال-ممتثل-AI.pdf",
    });

    if (!sent) {
      return NextResponse.json(
        { error: "خدمة البريد غير مربوطة أو تعذّر الإرسال — حاول لاحقاً" },
        { status: 503 }
      );
    }
    return NextResponse.json({ ok: true, to });
  } catch (e) {
    console.error("resend error:", e);
    return NextResponse.json({ error: "تعذّرت إعادة الإرسال — حاول مجدداً" }, { status: 500 });
  }
}
