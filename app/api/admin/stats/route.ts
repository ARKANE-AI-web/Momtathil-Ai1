import { NextRequest, NextResponse } from "next/server";
import { getAdminStats, getSupabase } from "@/lib/supabase";
import { REPORT_PRICE_HALALAS } from "@/lib/moyasar";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { requireAdmin } from "@/lib/admin-auth";

export const runtime = "nodejs";

/**
 * GET /api/admin/stats
 * إحصاءات المالك فقط — محمي بمفتاح ADMIN_DASHBOARD_KEY (ترويسة x-admin-key).
 * مقارنة timing-safe ضد هجمات التوقيت. لا يُرجع بيانات عملاء حساسة:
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
    return NextResponse.json({
      ...stats,
      priceSar: REPORT_PRICE_HALALAS / 100,
      revenueSar: (stats.paidReports * REPORT_PRICE_HALALAS) / 100,
      conversionRate: stats.totalReports > 0 ? Math.round((stats.paidReports / stats.totalReports) * 1000) / 10 : 0,
    });
  } catch (e) {
    console.error("admin stats error:", e);
    const detail = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: `تعذّر جلب الإحصاءات — السبب: ${detail}` }, { status: 500 });
  }
}
