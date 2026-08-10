import { NextRequest, NextResponse } from "next/server";
import { runEngine, AuditInput } from "@/lib/rules-engine";
import {
  deductCredit, getActiveSubscription, refundCredit,
  getSessionUser, SESSION_COOKIE,
} from "@/lib/b2b";
import { getSupabase, generateAccessToken } from "@/lib/supabase";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST /api/b2b/analyze — فحص من بوابة الشركات.
 * الخصم ذرّي على الخادم قبل إصدار التقرير، حتى لو النتيجة سليمة ١٠٠٪.
 * فشل الإصدار بعد الخصم → إرجاع فوري (compensating).
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(clientIp(req), "b2b-analyze", 20);
  if (!rl.allowed) return NextResponse.json({ error: "طلبات كثيرة — انتظر قليلاً" }, { status: 429 });

  try {
    const user = await getSessionUser(req.cookies.get(SESSION_COOKIE)?.value);
    if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً" }, { status: 401 });
    if (!user.email_verified) return NextResponse.json({ error: "فعّل بريدك أولاً" }, { status: 403 });

    const sub = await getActiveSubscription(user.id);
    if (!sub) {
      return NextResponse.json({ error: "لا يوجد اشتراك فعّال أو انتهى رصيدك — جدّد باقتك", needsRenewal: true }, { status: 402 });
    }

    const body = await req.json().catch(() => ({}));
    const input: AuditInput = {};
    for (const [k, v] of Object.entries(body ?? {})) {
      if (typeof v === "string") input[k] = v.slice(0, 500);
      else if (typeof v === "number" && Number.isFinite(v)) input[k] = v;
    }
    input.saudis = Math.max(0, Number(input.saudis) || 0);
    input.nonSaudis = Math.max(0, Number(input.nonSaudis) || 0);
    input.totalEmployees = (input.saudis as number) + (input.nonSaudis as number);
    if (!input.activity || !input.locationType) {
      return NextResponse.json({ error: "بيانات النموذج ناقصة" }, { status: 400 });
    }
    const facilityName = String(input.businessName || "").trim().slice(0, 120) || "منشأة";

    // ١) خصم ذرّي — null يعني رصيد نفد أو اشتراك انتهى: ممنوع الإصدار
    const newUsed = await deductCredit(sub.id);
    if (newUsed === null) {
      return NextResponse.json({ error: "نفد رصيدك أو انتهى اشتراكك — جدّد باقتك", needsRenewal: true }, { status: 402 });
    }

    // ٢) إصدار التقرير — أي فشل هنا يُرجع الرصيد
    try {
      const result = runEngine(input);
      const sb = getSupabase();
      if (!sb) throw new Error("db");
      const accessToken = generateAccessToken();
      const reportData = {
        answers: input,
        score: result.score,
        applicable: result.applicable,
        compliant: result.compliant,
        counts: result.counts,
        violations: result.violations,
        checklist: result.checklist,
        businessName: facilityName,
        brand: { name: user.brand_name, hasLogo: Boolean(user.logo_path), userId: user.id },
        createdAt: new Date().toISOString(),
      };
      // lead_id إلزامي في الجدول القائم — ننشئ lead بنفس بنية مسار الأفراد
      const { data: lead, error: leadErr } = await sb.from("leads").insert({
        contact: user.email, score: result.score, violations_count: result.violations.length,
      }).select("id").single();
      if (leadErr) throw new Error(`lead insert failed: ${leadErr.message}`);

      const { data: report, error: repErr } = await sb.from("reports").insert({
        lead_id: lead.id,
        business_id: null,
        access_token: accessToken,
        payment_id: "b2b",
        payment_status: "paid",
        b2b_user_id: user.id,
        report_data: reportData,
      }).select("id").single();
      if (repErr) throw new Error(`report insert failed: ${repErr.message}`);

      await sb.from("b2b_usage").insert({
        subscription_id: sub.id, report_id: report.id, facility_name: facilityName,
      });

      return NextResponse.json({
        reportId: report.id,
        token: accessToken,
        score: result.score,
        counts: result.counts,
        violationsCount: result.violations.length,
        creditsLeft: sub.credits_total - newUsed,
      });
    } catch (issueErr) {
      await refundCredit(sub.id).catch(() => {});
      throw issueErr;
    }
  } catch (e) {
    console.error("b2b-analyze error:", e);
    return NextResponse.json({ error: "تعذّر إتمام الفحص — لم يُخصم من رصيدك، حاول مجدداً" }, { status: 500 });
  }
}
