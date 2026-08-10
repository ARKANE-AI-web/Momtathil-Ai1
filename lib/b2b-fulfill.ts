/**
 * تفعيل اشتراك الشركات بعد تأكيد الدفع — سيرفر فقط.
 * idempotent: استدعاؤه ٥ مرات بنفس payment_id ينتج اشتراكاً واحداً.
 * الحالة الآمنة عند الشك: لا تفعيل.
 */
import { getSupabase } from "@/lib/supabase";
import { getB2bPackage, getActivePartner, computeCommission } from "@/lib/b2b";
import { sendB2bSubscriptionEmail } from "@/lib/b2b-mailer";

export interface VerifiedLike {
  id: string;
  status: string;
  amount: number;
  metadata?: Record<string, string>;
}

interface CheckoutRow {
  id: string; user_id: string; package: string; amount: number;
  status: string; moyasar_payment_id: string | null; ref_code: string | null;
}

export async function fulfillB2bCheckout(payment: VerifiedLike): Promise<{ ok: boolean; reason?: string }> {
  const sb = getSupabase();
  if (!sb) throw new Error("قاعدة البيانات غير مربوطة");
  const checkoutId = payment.metadata?.checkout_id;
  if (!checkoutId) return { ok: false, reason: "no checkout_id" };

  const { data: checkout } = await sb.from("b2b_checkouts").select("*").eq("id", checkoutId).maybeSingle();
  if (!checkout) return { ok: false, reason: "checkout not found" };
  const co = checkout as CheckoutRow;

  // idempotency: سبق تفعيله
  if (co.status === "paid") return { ok: true, reason: "already fulfilled" };

  // التحققات المالية: المبلغ يطابق الطلب، والمستخدم يطابق metadata
  const pkg = getB2bPackage(co.package);
  if (!pkg) return { ok: false, reason: "unknown package" };
  if (payment.status !== "paid") return { ok: false, reason: "not paid" };
  if (payment.amount !== pkg.priceHalalas || payment.amount !== Math.round(Number(co.amount) * 100)) {
    return { ok: false, reason: "amount mismatch" };
  }
  if (payment.metadata?.user_id && payment.metadata.user_id !== co.user_id) {
    return { ok: false, reason: "user mismatch" };
  }

  // ١) قفل الطلب بتحديث شرطي — لو سبقنا أحد (webhook آخر) نخرج بسلام
  const { data: locked } = await sb.from("b2b_checkouts")
    .update({ status: "paid", moyasar_payment_id: payment.id })
    .eq("id", co.id).eq("status", "pending")
    .select("id");
  if (!locked || locked.length === 0) return { ok: true, reason: "race: already fulfilled" };

  // ٢) إنشاء الاشتراك — moyasar_payment_id unique هو خط الدفاع الأخير ضد الازدواج
  const expires = new Date();
  expires.setFullYear(expires.getFullYear() + 1);
  const expiresAt = expires.toISOString().slice(0, 10);

  let commission = 0;
  if (co.ref_code) {
    const partner = await getActivePartner(co.ref_code);
    if (partner) commission = computeCommission(partner, pkg.priceSar);
  }

  const { error: subErr } = await sb.from("b2b_subscriptions").insert({
    user_id: co.user_id,
    package: co.package,
    credits_total: pkg.credits,
    price_paid: pkg.priceSar,
    moyasar_payment_id: payment.id,
    ref_code: co.ref_code ?? null,
    commission_amount: commission,
    commission_status: commission > 0 ? "pending" : "none",
    expires_at: expiresAt,
  });
  if (subErr) {
    if (subErr.code === "23505") return { ok: true, reason: "subscription exists (unique payment)" };
    // فشل إنشاء الاشتراك — نرجع حالة الطلب pending ليعاد عبر webhook لاحقاً
    await sb.from("b2b_checkouts").update({ status: "pending" }).eq("id", co.id).eq("status", "paid");
    throw new Error(`subscription insert failed: ${subErr.message}`);
  }

  // ٣) بريد التأكيد (فشله لا يؤثر في التفعيل)
  try {
    const { data: user } = await sb.from("b2b_users").select("email, office_name").eq("id", co.user_id).single();
    if (user) {
      const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
      await sendB2bSubscriptionEmail(user.email, user.office_name, pkg.name, pkg.credits, expiresAt, `${siteUrl}/business/portal`);
    }
  } catch (mailErr) {
    console.error("b2b-fulfill: confirmation email failed:", mailErr);
  }

  return { ok: true };
}
