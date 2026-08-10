import { NextRequest, NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { fetchInvoice, fetchPayment, isMoyasarConfigured, REPORT_PRICE_HALALAS } from "@/lib/moyasar";
import { markPaidAndSendEmail } from "@/lib/fulfill";
import { rateLimit, clientIp } from "@/lib/rate-limit";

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
 * أحد مسارَي فتح التقرير: إشعار من ميسّر + تحقق مستقل بإعادة جلب العملية
 * (المسار الاحتياطي الثاني: /api/verify-payment عند عودة العميل من البوابة)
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

      // فرع حسابات الشركات (إضافة) — metadata.checkout_id يعني دفعة باقة
      if (payment.metadata?.checkout_id) {
        const { fulfillB2bCheckout } = await import("@/lib/b2b-fulfill");
        const result = await fulfillB2bCheckout({
          id: payment.id, status: payment.status, amount: payment.amount,
          metadata: payment.metadata,
        });
        return NextResponse.json({ ok: result.ok, reason: result.reason });
      }

      if (payment.status !== "paid" || payment.amount !== REPORT_PRICE_HALALAS) {
        return NextResponse.json({ ignored: true, reason: "not paid or amount mismatch" });
      }
      reportId = payment.metadata?.report_id ?? null;
      verifiedPaymentId = payment.id;

      // عمولة الإحالة على تقارير الأفراد (إضافة)
      const refCode = payment.metadata?.ref_code;
      if (refCode && reportId) {
        try {
          const { recordIndividualCommission } = await import("@/lib/referral");
          await recordIndividualCommission(reportId, refCode, REPORT_PRICE_HALALAS / 100);
        } catch (refErr) {
          console.error("webhook: individual commission failed:", refErr);
        }
      }
    } else if (invoiceId) {
      const invoice = await fetchInvoice(invoiceId);

      // فرع حسابات الشركات: أي دفعة مدفوعة تحمل checkout_id في metadata
      const paidAny = invoice.payments?.find((p) => p.status === "paid");
      const b2bMeta = (paidAny?.metadata?.checkout_id ? paidAny.metadata : invoice.metadata?.checkout_id ? invoice.metadata : null) as Record<string, string> | null;
      if (paidAny && b2bMeta?.checkout_id) {
        const { fulfillB2bCheckout } = await import("@/lib/b2b-fulfill");
        const result = await fulfillB2bCheckout({
          id: paidAny.id, status: paidAny.status, amount: paidAny.amount,
          metadata: { ...b2bMeta },
        });
        return NextResponse.json({ ok: result.ok, reason: result.reason });
      }

      const paidPayment = invoice.payments?.find((p) => p.status === "paid" && p.amount === REPORT_PRICE_HALALAS);
      if (!paidPayment) {
        return NextResponse.json({ ignored: true, reason: "no paid payment on invoice" });
      }
      reportId = paidPayment.metadata?.report_id ?? invoice.metadata?.report_id ?? null;
      verifiedPaymentId = paidPayment.id;

      // عمولة الإحالة على تقارير الأفراد (إضافة)
      const refCode = paidPayment.metadata?.ref_code ?? invoice.metadata?.ref_code;
      if (refCode && reportId) {
        try {
          const { recordIndividualCommission } = await import("@/lib/referral");
          await recordIndividualCommission(reportId, refCode, REPORT_PRICE_HALALAS / 100);
        } catch (refErr) {
          console.error("webhook: individual commission failed:", refErr);
        }
      }
    } else {
      return NextResponse.json({ ignored: true, reason: "unrecognized payload" });
    }

    if (!reportId) {
      return NextResponse.json({ ignored: true, reason: "no report_id in metadata" });
    }

    // التأكيد المشترك: تعليم مدفوع + إرسال البريد (فشل البريد لا يؤثر في نجاح الـ webhook)
    await markPaidAndSendEmail(reportId, verifiedPaymentId as string);

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("webhook error:", e);
    // 500 حتى تعيد ميسّر المحاولة
    return NextResponse.json({ error: "webhook processing failed" }, { status: 500 });
  }
}
