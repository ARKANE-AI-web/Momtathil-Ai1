import { NextRequest, NextResponse } from "next/server";
import { getSecureReport, INVOICE_REF_PREFIX } from "@/lib/supabase";
import { fetchInvoice, isMoyasarConfigured, REPORT_PRICE_HALALAS } from "@/lib/moyasar";
import { markPaidAndSendEmail } from "@/lib/fulfill";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const ID_PATTERN = /^[a-zA-Z0-9_-]{6,64}$/;

/**
 * POST /api/verify-payment
 * مسار احتياطي لا يعتمد على وصول إشعار الـ webhook:
 * عند عودة العميل من بوابة الدفع يسأل السيرفر ميسّر مباشرة عن الفاتورة،
 * ولا يفتح التقرير إلا إذا أكّدت ميسّر status=paid والمبلغ الصحيح
 * وتطابق metadata.report_id مع التقرير المطلوب.
 * المتصفح يزوّد فقط reportId + token (رمز الوصول نفسه المطلوب لعرض التقرير)
 * — لا يُعتمد على أي حالة دفع يرسلها المتصفح إطلاقاً.
 */
export async function POST(req: NextRequest) {
  try {
    // تحديد المعدل: 12 طلباً/دقيقة لكل IP (استطلاع كل ~9 ثوانٍ أثناء الانتظار)
    const rl = rateLimit(clientIp(req), "verify-payment", 12);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "تم تجاوز الحد المسموح — أعد المحاولة بعد قليل" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    if (!isMoyasarConfigured) {
      return NextResponse.json({ paid: false, reason: "gateway not configured" });
    }

    const body = await req.json().catch(() => null);
    const reportId = body?.reportId;
    const token = body?.token;
    if (typeof reportId !== "string" || !ID_PATTERN.test(reportId)) {
      return NextResponse.json({ error: "معرّف التقرير مطلوب" }, { status: 400 });
    }

    // نفس بوابة الوصول لعرض التقرير: 404 لمعرّف غير موجود، 403 لرمز غير مطابق
    const access = await getSecureReport(reportId, typeof token === "string" ? token : null);
    if (!access.ok) {
      return NextResponse.json(
        { error: access.status === 404 ? "التقرير غير موجود" : "رمز الوصول غير صحيح أو مفقود" },
        { status: access.status }
      );
    }
    const report = access.report;

    if (report.payment_status === "paid") {
      return NextResponse.json({ paid: true });
    }

    // لا فاتورة مخزّنة (دفع قديم قبل هذه الميزة) — ننتظر الـ webhook
    const ref = report.payment_id ?? "";
    if (!ref.startsWith(INVOICE_REF_PREFIX)) {
      return NextResponse.json({ paid: false, reason: "no invoice ref" });
    }
    const invoiceId = ref.slice(INVOICE_REF_PREFIX.length);
    if (!ID_PATTERN.test(invoiceId)) {
      return NextResponse.json({ paid: false, reason: "invalid invoice ref" });
    }

    // تحقق مستقل من ميسّر — لا نثق بأي شيء سواه
    const invoice = await fetchInvoice(invoiceId);
    const paidPayment = invoice.payments?.find(
      (p) => p.status === "paid" && p.amount === REPORT_PRICE_HALALAS
    );
    if (!paidPayment) {
      return NextResponse.json({ paid: false });
    }
    const metaReportId = paidPayment.metadata?.report_id ?? invoice.metadata?.report_id ?? null;
    if (metaReportId !== reportId) {
      console.error(`verify-payment: metadata mismatch for report ${reportId}`);
      return NextResponse.json({ paid: false, reason: "report mismatch" });
    }

    await markPaidAndSendEmail(reportId, paidPayment.id);
    return NextResponse.json({ paid: true });
  } catch (e) {
    console.error("verify-payment error:", e);
    return NextResponse.json({ paid: false, reason: "verification failed" }, { status: 500 });
  }
}
