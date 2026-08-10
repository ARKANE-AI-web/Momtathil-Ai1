import { NextRequest, NextResponse } from "next/server";
import { getAdminStats, getSupabase } from "@/lib/supabase";
import { REPORT_PRICE_HALALAS } from "@/lib/moyasar";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { requireAdmin } from "@/lib/admin-auth";

export const runtime = "nodejs";

/**
 * GET /api/admin/stats
 * إحصاءات المالك فقط — محمي بجلسة مسؤول (كوكي httpOnly بعد إدخال كلمة المرور).
 * لا يُرجع بيانات عملاء حساسة:
 * أسماء منشآت وتواريخ فقط — بلا بريد ولا رموز وصول ولا معرّفات تقارير.
 */
export async function GET(req: NextRequest) {
  const rl = rateLimit(clientIp(req), "admin-stats", 20);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "تجاوزت الحد المسموح — انتظر قليلاً" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const deny = requireAdmin(req);
  if (deny) return deny;

  try {
    // أخطاء الاتصال بقاعدة البيانات عابرة غالباً — إعادة محاولة واحدة قبل الفشل
    let stats;
    try {
      stats = await getAdminStats();
    } catch {
      await new Promise((r) => setTimeout(r, 400));
      stats = await getAdminStats();
    }
    // مؤشرات المكاتب (B2B) — إضافية، لا تؤثر على مؤشرات الأفراد
    const sb = getSupabase();
    if (!sb) throw new Error("db");
    const nowIso = new Date().toISOString();
    const since30 = new Date(Date.now() - 30 * 86400_000).toISOString();

    const activeSubsRes = await sb
      .from("b2b_subscriptions")
      .select("id", { count: "exact" })
      .gt("expires_at", nowIso.slice(0, 10))
      .limit(0);

    const pendingCommReports = await sb
      .from("reports")
      .select("commission_amount")
      .eq("commission_status", "pending")
      .gt("commission_amount", 0);
    const pendingCommSubs = await sb
      .from("b2b_subscriptions")
      .select("commission_amount")
      .eq("commission_status", "pending")
      .gt("commission_amount", 0);
    const pendingCommissionsSar =
      (pendingCommReports.data ?? []).reduce((s, r) => s + (Number(r.commission_amount) || 0), 0) +
      (pendingCommSubs.data ?? []).reduce((s, r) => s + (Number(r.commission_amount) || 0), 0);

    // مبيعات آخر ٣٠ يوماً (أفراد مدفوعة + اشتراكات مكاتب) للرسم اليومي
    const paidReports30 = await sb
      .from("reports")
      .select("created_at")
      .eq("payment_status", "paid")
      .is("b2b_user_id", null)
      .gte("created_at", since30);
    const subs30 = await sb
      .from("b2b_subscriptions")
      .select("created_at, price_sar")
      .gte("created_at", since30);
    const daily: Record<string, { individual: number; b2b: number; revenueSar: number }> = {};
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
      daily[d] = { individual: 0, b2b: 0, revenueSar: 0 };
    }
    for (const r of paidReports30.data ?? []) {
      const d = String(r.created_at).slice(0, 10);
      if (daily[d]) { daily[d].individual++; daily[d].revenueSar += REPORT_PRICE_HALALAS / 100; }
    }
    for (const s of subs30.data ?? []) {
      const d = String(s.created_at).slice(0, 10);
      if (daily[d]) { daily[d].b2b++; daily[d].revenueSar += Number(s.price_sar) || 0; }
    }

    return NextResponse.json({
      ...stats,
      priceSar: REPORT_PRICE_HALALAS / 100,
      revenueSar: (stats.paidReports * REPORT_PRICE_HALALAS) / 100,
      conversionRate: stats.totalReports > 0 ? Math.round((stats.paidReports / stats.totalReports) * 1000) / 10 : 0,
      b2b: {
        activeSubscriptions: activeSubsRes.count ?? 0,
        pendingCommissionsSar: Math.round(pendingCommissionsSar * 100) / 100,
        dailySales30: Object.entries(daily).map(([date, v]) => ({ date, ...v })),
      },
    });
  } catch (e) {
    console.error("admin stats error:", e);
    const detail = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: `تعذّر جلب الإحصاءات — السبب: ${detail}` }, { status: 500 });
  }
}
