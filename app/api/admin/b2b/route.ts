import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getSupabase } from "@/lib/supabase";
import { issueCode } from "@/lib/b2b";
import { sendB2bCodeEmail } from "@/lib/b2b-mailer";

export const runtime = "nodejs";

/** GET: اشتراكات الشركات للمتابعة · POST: إجراءات (تعطيل/تفعيل/تمديد/رصيد استثنائي/إعادة تفعيل البريد) */
export async function GET(req: NextRequest) {
  const deny = requireAdmin(req);
  if (deny) return deny;
  try {
    const sb = getSupabase();
    if (!sb) throw new Error("db");
    const { data: subs } = await sb.from("b2b_subscriptions")
      .select("*, b2b_users(office_name, email, is_active)")
      .order("created_at", { ascending: false }).limit(200);
    const { data: usersNoSub } = await sb.from("b2b_users")
      .select("id, email, office_name, email_verified, is_active, created_at")
      .order("created_at", { ascending: false }).limit(100);
    return NextResponse.json({ subscriptions: subs ?? [], users: usersNoSub ?? [] });
  } catch (e) {
    console.error("admin-b2b GET error:", e);
    return NextResponse.json({ error: "تعذّر جلب البيانات" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const deny = requireAdmin(req);
  if (deny) return deny;
  try {
    const { action, userId, subscriptionId, days, credits } = await req.json();
    const sb = getSupabase();
    if (!sb) throw new Error("db");

    if (action === "toggle-user" && userId) {
      const { data: u } = await sb.from("b2b_users").select("is_active").eq("id", userId).single();
      if (!u) return NextResponse.json({ error: "المستخدم غير موجود" }, { status: 404 });
      await sb.from("b2b_users").update({ is_active: !u.is_active }).eq("id", userId);
      return NextResponse.json({ ok: true, isActive: !u.is_active });
    }

    if (action === "extend" && subscriptionId) {
      const extraDays = Math.min(365, Math.max(1, Number(days) || 30));
      const { data: sub } = await sb.from("b2b_subscriptions").select("expires_at").eq("id", subscriptionId).single();
      if (!sub) return NextResponse.json({ error: "الاشتراك غير موجود" }, { status: 404 });
      const base = new Date(sub.expires_at);
      const today = new Date();
      const from = base > today ? base : today;
      from.setDate(from.getDate() + extraDays);
      await sb.from("b2b_subscriptions").update({
        expires_at: from.toISOString().slice(0, 10), expires_reminder_sent: false,
      }).eq("id", subscriptionId);
      return NextResponse.json({ ok: true });
    }

    if (action === "add-credits" && subscriptionId) {
      const extra = Math.min(500, Math.max(1, Number(credits) || 0));
      if (!extra) return NextResponse.json({ error: "عدد الفحوصات مطلوب" }, { status: 400 });
      const { data: sub } = await sb.from("b2b_subscriptions").select("credits_total").eq("id", subscriptionId).single();
      if (!sub) return NextResponse.json({ error: "الاشتراك غير موجود" }, { status: 404 });
      await sb.from("b2b_subscriptions").update({ credits_total: sub.credits_total + extra }).eq("id", subscriptionId);
      return NextResponse.json({ ok: true });
    }

    if (action === "resend-activation" && userId) {
      const { data: u } = await sb.from("b2b_users").select("email, office_name, email_verified").eq("id", userId).single();
      if (!u) return NextResponse.json({ error: "المستخدم غير موجود" }, { status: 404 });
      if (u.email_verified) return NextResponse.json({ error: "البريد مفعّل مسبقاً" }, { status: 409 });
      const { raw } = await issueCode(userId, "signup");
      const sent = await sendB2bCodeEmail(u.email, u.office_name, raw, "تفعيل الحساب");
      return NextResponse.json({ ok: sent });
    }

    return NextResponse.json({ error: "إجراء غير معروف أو بيانات ناقصة" }, { status: 400 });
  } catch (e) {
    console.error("admin-b2b POST error:", e);
    return NextResponse.json({ error: "تعذّر تنفيذ الإجراء" }, { status: 500 });
  }
}
