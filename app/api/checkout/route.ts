import { NextRequest, NextResponse } from "next/server";
import { getSecureReport, setReportInvoiceRef } from "@/lib/supabase";
import { createInvoice, isMoyasarConfigured } from "@/lib/moyasar";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * POST /api/checkout
 * ينشئ فاتورة دفع Moyasar ويرجع رابطها. لا يفتح أي تقرير هنا.
 * يتطلب رمز وصول التقرير، وروابط العودة في الفاتورة تحمل الرمز نفسه.
 */
export async function POST(req: NextRequest) {
  try {
    // تحديد المعدل: 5 طلبات/دقيقة لكل IP
    const rl = rateLimit(clientIp(req), "checkout", 5);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "محاولات دفع كثيرة — انتظر دقيقة ثم حاول مجدداً" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const { reportId, token } = await req.json();
    if (!reportId || typeof reportId !== "string") {
      return NextResponse.json({ error: "معرّف التقرير مطلوب" }, { status: 400 });
    }

    const access = await getSecureReport(reportId, typeof token === "string" ? token : null);
    if (!access.ok) {
      return NextResponse.json(
        { error: access.status === 404 ? "التقرير غير موجود" : "رمز الوصول غير صحيح أو مفقود" },
        { status: access.status }
      );
    }
    const report = access.report;
    if (report.payment_status === "paid") {
      return NextResponse.json({ error: "هذا التقرير مدفوع مسبقاً", alreadyPaid: true }, { status: 409 });
    }

    if (!isMoyasarConfigured) {
      return NextResponse.json(
        { error: "بوابة الدفع غير مربوطة بعد — أضف مفاتيح Moyasar في متغيرات البيئة ثم أعد المحاولة" },
        { status: 503 }
      );
    }

    // كود الإحالة (إضافة): يُقرأ من كوكي mref ويُمرَّر في metadata دون تغيير السعر
    const refRaw = req.cookies.get("mref")?.value ?? "";
    const refCode = /^[a-zA-Z0-9_-]{2,32}$/.test(refRaw) ? refRaw : null;

    const invoice = await createInvoice(reportId, report.access_token, { refCode });
    // تخزين مرجع الفاتورة ليتمكن /api/verify-payment من سؤال ميسّر عنها عند العودة.
    // فشل التخزين لا يمنع الدفع — يبقى الـ webhook مساراً عاملاً.
    try {
      await setReportInvoiceRef(reportId, invoice.id);
    } catch (refErr) {
      console.error("checkout: invoice ref store failed:", refErr);
    }
    return NextResponse.json({ url: invoice.url, invoiceId: invoice.id });
  } catch (e) {
    console.error("checkout error:", e);
    return NextResponse.json({ error: "تعذّر إنشاء عملية الدفع — حاول مجدداً" }, { status: 500 });
  }
}
