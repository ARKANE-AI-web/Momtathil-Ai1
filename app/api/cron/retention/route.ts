import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { sendB2bExpiryReminderEmail } from "@/lib/b2b-mailer";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * GET /api/cron/retention — مهمة الاحتفاظ اليومية (Vercel Cron).
 * محمية بـCRON_SECRET (ترويسة Authorization: Bearer).
 * ١) حذف تقارير الأفراد ومدخلاتها الأقدم من ٣٠ يوماً
 * ٢) حذف تقارير الشركات لاشتراكات منتهية منذ أكثر من ٣٠ يوماً
 * ٣) تذكير انتهاء الاشتراك قبل ٧ أيام (مرة واحدة)
 * ٤) لا تلمس الفواتير والمدفوعات إطلاقاً — تُحفظ ٦ سنوات
 */
export async function GET(req: NextRequest) {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) return NextResponse.json({ error: "CRON_SECRET غير مضبوط" }, { status: 503 });
  const auth = req.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${secret}`) return NextResponse.json({ error: "غير مصرّح" }, { status: 401 });

  const sb = getSupabase();
  if (!sb) return NextResponse.json({ error: "قاعدة البيانات غير مربوطة" }, { status: 500 });

  const results: Record<string, unknown> = {};

  try {
    // ١) تقارير الأفراد + leads الأقدم من ٣٠ يوماً (مدخلات الفحص تعيش داخل التقرير)
    const cutoff = new Date(Date.now() - 30 * 24 * 3600_000).toISOString();
    const { count: delReports } = await sb.from("reports")
      .delete({ count: "exact" })
      .lt("created_at", cutoff).is("b2b_user_id", null);
    const { count: delLeads } = await sb.from("leads")
      .delete({ count: "exact" }).lt("created_at", cutoff);
    results.individualReportsDeleted = delReports ?? 0;
    results.leadsDeleted = delLeads ?? 0;

    // ٢) تقارير الشركات لاشتراكات منتهية منذ أكثر من ٣٠ يوماً
    const graceDate = new Date(Date.now() - 30 * 24 * 3600_000).toISOString().slice(0, 10);
    const { data: expiredSubs } = await sb.from("b2b_subscriptions")
      .select("user_id").lt("expires_at", graceDate);
    const expiredUserIds = Array.from(new Set((expiredSubs ?? []).map((s) => s.user_id)));
    let delB2b = 0;
    for (const uid of expiredUserIds) {
      // لا نحذف تقارير مستخدم جدّد اشتراكه (له اشتراك فعّال الآن)
      const today = new Date().toISOString().slice(0, 10);
      const { data: active } = await sb.from("b2b_subscriptions").select("id")
        .eq("user_id", uid).eq("is_active", true).gte("expires_at", today).limit(1);
      if (active && active.length > 0) continue;
      const { count } = await sb.from("reports")
        .delete({ count: "exact" }).eq("b2b_user_id", uid);
      delB2b += count ?? 0;
    }
    results.b2bReportsDeleted = delB2b;

    // ٣) تذكير انتهاء الاشتراك قبل ٧ أيام
    const today = new Date();
    const in7 = new Date(today.getTime() + 7 * 24 * 3600_000).toISOString().slice(0, 10);
    const todayStr = today.toISOString().slice(0, 10);
    const { data: expiring } = await sb.from("b2b_subscriptions").select("*")
      .eq("is_active", true).eq("expires_reminder_sent", false)
      .gte("expires_at", todayStr).lte("expires_at", in7);
    let reminded = 0;
    for (const sub of expiring ?? []) {
      const daysLeft = Math.max(0, Math.ceil((new Date(sub.expires_at).getTime() - today.getTime()) / (24 * 3600_000)));
      const { data: user } = await sb.from("b2b_users").select("email, office_name").eq("id", sub.user_id).single();
      if (user) {
        const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
        const sent = await sendB2bExpiryReminderEmail(
          user.email, user.office_name, daysLeft,
          sub.credits_total - sub.credits_used, `${siteUrl}/business/portal`
        );
        if (sent) {
          await sb.from("b2b_subscriptions").update({ expires_reminder_sent: true }).eq("id", sub.id);
          reminded++;
        }
      }
    }
    results.expiryRemindersSent = reminded;

    // ٤) تنظيف رموز وجلسات منتهية (housekeeping)
    await sb.from("b2b_verification_codes").delete()
      .lt("expires_at", new Date(Date.now() - 24 * 3600_000).toISOString());
    await sb.from("b2b_sessions").delete().lt("expires_at", new Date().toISOString());

    // ٥) تسجيل النتيجة
    await sb.from("retention_log").insert({ details: results });
    return NextResponse.json({ ok: true, ...results });
  } catch (e) {
    console.error("cron retention error:", e);
    return NextResponse.json({ error: "فشلت المهمة" }, { status: 500 });
  }
}
