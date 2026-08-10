import { NextRequest, NextResponse } from "next/server";
import { getB2bPackage, getSessionUser, SESSION_COOKIE, REF_CODE_PATTERN } from "@/lib/b2b";
import { createB2bInvoice, isMoyasarConfigured } from "@/lib/moyasar";
import { getSupabase } from "@/lib/supabase";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST /api/b2b/checkout { package }
 * يتطلب جلسة + بريداً مفعّلاً. السعر من الخادم فقط.
 * idempotent: pending حديث لنفس الباقة يُعاد استخدامه.
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(clientIp(req), "b2b-checkout", 10);
  if (!rl.allowed) return NextResponse.json({ error: "محاولات كثيرة — انتظر قليلاً" }, { status: 429 });

  try {
    const user = await getSessionUser(req.cookies.get(SESSION_COOKIE)?.value);
    if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً" }, { status: 401 });
    if (!user.email_verified) return NextResponse.json({ error: "فعّل بريدك أولاً" }, { status: 403 });

    const { package: pkgId } = await req.json().catch(() => ({}));
    const pkg = getB2bPackage(String(pkgId ?? ""));
    if (!pkg) return NextResponse.json({ error: "الباقة غير معروفة" }, { status: 400 });

    if (!isMoyasarConfigured) {
      return NextResponse.json({ error: "بوابة الدفع غير مربوطة — حاول لاحقاً" }, { status: 503 });
    }

    const sb = getSupabase();
    if (!sb) throw new Error("db");
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");

    // إعادة استخدام checkout معلّق حديث (أقل من ٣٠ دقيقة) لنفس الباقة
    const since = new Date(Date.now() - 30 * 60_000).toISOString();
    const { data: existing } = await sb.from("b2b_checkouts").select("*")
      .eq("user_id", user.id).eq("package", pkg.id).eq("status", "pending")
      .gt("created_at", since).order("created_at", { ascending: false }).limit(1);
    let checkout = existing?.[0];

    // كود الإحالة من الكوكي (أول لمسة — لا يُكتب فوقه)
    const refRaw = req.cookies.get("mref")?.value ?? "";
    const refCode = REF_CODE_PATTERN.test(refRaw) ? refRaw : null;

    if (!checkout) {
      const { data: created, error: coErr } = await sb.from("b2b_checkouts").insert({
        user_id: user.id, package: pkg.id, amount: pkg.priceSar, ref_code: refCode,
      }).select("*").single();
      if (coErr) throw new Error(`checkout create failed: ${coErr.message}`);
      checkout = created;
    }

    const metadata: Record<string, string> = { checkout_id: checkout.id, user_id: user.id, package: pkg.id };
    if (checkout.ref_code) metadata.ref_code = checkout.ref_code;

    const invoice = await createB2bInvoice({
      amountHalalas: pkg.priceHalalas,
      description: `مُمتثِل AI — ${pkg.name} (${pkg.credits} فحصاً)`,
      successUrl: `${siteUrl}/business/success?id=${checkout.id}`,
      backUrl: `${siteUrl}/business/checkout?package=${pkg.id}`,
      metadata,
    });

    await sb.from("b2b_checkouts").update({ moyasar_payment_id: invoice.id }).eq("id", checkout.id);
    return NextResponse.json({ url: invoice.url, checkoutId: checkout.id });
  } catch (e) {
    console.error("b2b-checkout error:", e);
    return NextResponse.json({ error: "تعذّر إنشاء عملية الدفع — حاول مجدداً" }, { status: 500 });
  }
}
