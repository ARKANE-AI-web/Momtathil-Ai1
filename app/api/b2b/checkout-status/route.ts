import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, SESSION_COOKIE } from "@/lib/b2b";
import { fetchInvoice, isMoyasarConfigured } from "@/lib/moyasar";
import { fulfillB2bCheckout } from "@/lib/b2b-fulfill";
import { getSupabase } from "@/lib/supabase";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST /api/b2b/checkout-status { checkoutId }
 * صفحة النجاح تستعلم كل ٣ ثوانٍ. إن تأخر الـwebhook نتحقق من ميسّر مباشرة
 * (نفس نمط verify-payment المجرّب) — التفعيل idempotent في كل الأحوال.
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(clientIp(req), "b2b-costatus", 30);
  if (!rl.allowed) return NextResponse.json({ error: "too many" }, { status: 429 });

  try {
    const user = await getSessionUser(req.cookies.get(SESSION_COOKIE)?.value);
    if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً" }, { status: 401 });

    const { checkoutId } = await req.json().catch(() => ({}));
    if (typeof checkoutId !== "string" || !checkoutId) {
      return NextResponse.json({ error: "معرّف الطلب مطلوب" }, { status: 400 });
    }

    const sb = getSupabase();
    if (!sb) throw new Error("db");
    const { data: checkout } = await sb.from("b2b_checkouts").select("*")
      .eq("id", checkoutId).eq("user_id", user.id).maybeSingle(); // تحقق الملكية
    if (!checkout) return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });

    if (checkout.status === "paid") {
      return NextResponse.json({ status: "paid", package: checkout.package });
    }

    // webhook لم يصل بعد — تحقق مستقل من ميسّر إن وُجدت فاتورة
    if (isMoyasarConfigured && checkout.moyasar_payment_id) {
      try {
        const invoice = await fetchInvoice(checkout.moyasar_payment_id);
        const paidPayment = invoice.payments?.find((p) => p.status === "paid");
        if (paidPayment) {
          await fulfillB2bCheckout({
            id: paidPayment.id,
            status: paidPayment.status,
            amount: paidPayment.amount,
            metadata: { ...(paidPayment.metadata ?? {}), ...(invoice.metadata ?? {}) } as Record<string, string>,
          });
          return NextResponse.json({ status: "paid", package: checkout.package });
        }
      } catch (verifyErr) {
        console.error("b2b-checkout-status: independent verify failed:", verifyErr);
      }
    }

    return NextResponse.json({ status: "pending" });
  } catch (e) {
    console.error("b2b-checkout-status error:", e);
    return NextResponse.json({ error: "تعذّر الاستعلام — حاول مجدداً" }, { status: 500 });
  }
}
