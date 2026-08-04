import { getReportInternal, markReportPaid } from "@/lib/supabase";
import { sendReportEmail } from "@/lib/mailer";
import { buildReportHtml, htmlToPdf, PdfReportData } from "@/lib/pdf";

/**
 * تأكيد الدفع المشترك بين مسارَي فتح التقرير (الـ webhook والتحقق عند العودة):
 * 1) تعليم التقرير مدفوعاً بمعرّف عملية الدفع المؤكَّد من ميسّر
 * 2) إرسال بريد التقرير مع PDF — أي فشل يُسجَّل فقط ولا يمنع فتح التقرير
 * لا يُستدعى إلا بعد تحقق مستقل من API ميسّر (status=paid + المبلغ الصحيح).
 */
export async function markPaidAndSendEmail(reportId: string, paymentId: string): Promise<void> {
  await markReportPaid(reportId, paymentId);
  console.log(`report ${reportId} marked paid via payment ${paymentId}`);

  try {
    const report = await getReportInternal(reportId);
    const rd = (report?.report_data ?? {}) as PdfReportData;
    const to = String(rd.answers?.email ?? "").trim();
    if (report && to) {
      const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
      const reportUrl = `${siteUrl}/report/${report.id}?token=${report.access_token}`;
      let pdfBuffer: Buffer | undefined;
      try {
        pdfBuffer = await htmlToPdf(buildReportHtml(rd, report.id));
      } catch (pdfErr) {
        console.error("fulfill: PDF attach failed, sending without attachment:", pdfErr);
      }
      await sendReportEmail({
        to,
        businessName: String(rd.businessName ?? rd.answers?.businessName ?? "منشأتك"),
        score: rd.score ?? 0,
        violationsCount: rd.violations?.length ?? 0,
        reportUrl,
        pdfBuffer,
        pdfFilename: "تقرير-الامتثال-ممتثل-AI.pdf",
      });
    }
  } catch (mailErr) {
    console.error("fulfill: report email failed:", mailErr);
  }
}
