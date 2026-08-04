import { NextRequest, NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { getReportInternal, markReportPaid } from "@/lib/supabase";
import { fetchInvoice, fetchPayment, isMoyasarConfigured, REPORT_PRICE_HALALAS } from "@/lib/moyasar";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { sendReportEmail } from "@/lib/mailer";
import { buildReportHtml, htmlToPdf, PdfReportData } from "@/lib/pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * التحقق من هوية مرسل الإشعار عند ضبط MOYASAR_WEBHOOK_SECRET:
 * 1) آلية ميسّر الرسمية: secret_token داخل جسم الإشعار (مقارنة timing-safe)
 * 2) بديل: توقيع sha256(secret + rawBody) في الترويسة
 * الطبقة الثانية دائماً: إعادة جلب العملية من API ميسّر والتأكد من paid + المبلغ.
 */
function verifySender(rawBody: string, req: NextRequest, parsed: any): boolean {
  const secret = process.env.MOYASAR_WEBHOOK_SECRET;
  if (!secret) {
    console.warn("webhook: MOYASAR_WEBHOOK_SECRET غير مضبوط — متابعة بالتحقق المستقل فقط");
    return true;
  }
  const expected = Buffer.from(secret, "utf8");

  const token = parsed?.secret_token;
  if (typeof token === "string" && token) {
    const provided = Buffer.from(token, "utf8");
    if (provided.length === expected.length && timingSafeEqual(provided, expected)) return true;
  }

  const signature =
    req.headers.get("x-moyasar-signature") ??
    req.headers.get("moyasar-signature") ??
    req.headers.get("x-signature") ??
    "";
  if (signature) {
    const expectedHex = createHash("sha256").update(secret + rawBody).digest("hex");
    const a = Buffer.from(signature.replace(/^sha256=/, ""), "utf8");
    const b = Buffer.from(expectedHex, "utf8");
    if (a.length === b.length && timingSafeEqual(a, b)) return true;
  }

  return false;
}

/**
 * POST /api/webhook/moyasar
 * الطريقة الوحيدة لفتح التقرير: إشعار من ميسّر + تحقق مستقل بإعادة جلب العملية
 * من API ميسّر مباشرة والتأكد من status=paid والمبلغ الصحيح.
 * لا يُعتمد على أي بيانات من المتصفح إطلاقاً.
 */
export async function POST(req: NextRequest) {
  if (!isMoyasarConfigured) {
    return NextResponse.json({ error: "gateway not configured" }, { status: 503 });
  }

  // تحديد المعدل: 30 طلباً/دقيقة لكل IP
  const rl = rateLimit(clientIp(req), "webhook", 30);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "تم تجاوز الحد المسموح — أعد المحاولة بعد قليل" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const rawBody = await req.text();
    let body: any = null;
    try {
      body = JSON.parse(rawBody || "null");
    } catch {
      return NextResponse.json({ error: "invalid json" }, { status: 400 });
    }
    if (!verifySender(rawBody, req, body)) {
      return NextResponse.json({ error: "invalid signature" }, { status: 401 });
    }

    const type: string | undefined = body?.type;
    const d = body?.data ?? body;

    let paymentId: string | null = null;
    let invoiceId: string | null = null;

    if (d?.object === "payment" || type === "payment_paid" || type === "payment_initiated" || type === "payment_updated") {
      paymentId = d?.id ?? null;
    } else if (d?.object === "invoice" || type === "invoice_paid" || type === "invoice_updated") {
      invoiceId = d?.id ?? null;
    } else if (d?.id && d?.status) {
      paymentId = d.id; // احتياط: كائن يحمل id وstatus
    }

    let reportId: string | null = null;
    let verifiedPaymentId: string | null = null;

    if (paymentId) {
      // تحقق مستقل من ميسّر — لا نثق بمحتوى الإشعار وحده
      const payment = await fetchPayment(paymentId);
      if (payment.status !== "paid" || payment.amount !== REPORT_PRICE_HALALAS) {
        return NextResponse.json({ ignored: true, reason: "not paid or amount mismatch" });
      }
      reportId = payment.metadata?.report_id ?? null;
      verifiedPaymentId = payment.id;
    } else if (invoiceId) {
      const invoice = await fetchInvoice(invoiceId);
      const paidPayment = invoice.payments?.find((p) => p.status === "paid" && p.amount === REPORT_PRICE_HALALAS);
      if (!paidPayment) {
        return NextResponse.json({ ignored: true, reason: "no paid payment on invoice" });
      }
      reportId = paidPayment.metadata?.report_id ?? invoice.metadata?.report_id ?? null;
      verifiedPaymentId = paidPayment.id;
    } else {
      return NextResponse.json({ ignored: true, reason: "unrecognized payload" });
    }

    if (!reportId) {
      return NextResponse.json({ ignored: true, reason: "no report_id in metadata" });
    }

    await markReportPaid(reportId, verifiedPaymentId as string);
    console.log(`report ${reportId} marked paid via payment ${verifiedPaymentId}`);

    // إرسال بريد التقرير — أي فشل يُسجَّل فقط ولا يؤثر في نجاح الـ webhook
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
          console.error("webhook: PDF attach failed, sending without attachment:", pdfErr);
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
      console.error("webhook: report email failed:", mailErr);
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("webhook error:", e);
    // 500 حتى تعيد ميسّر المحاولة
    return NextResponse.json({ error: "webhook processing failed" }, { status: 500 });
  }
}
