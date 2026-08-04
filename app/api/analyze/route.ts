import { NextRequest, NextResponse } from "next/server";
import { runEngine, AuditInput } from "@/lib/rules-engine";
import {
  insertLead,
  insertReport,
  findOrCreateBusiness,
  generateAccessToken,
} from "@/lib/supabase";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * POST /api/analyze
 * يستقبل إجابات النموذج → يشغّل runEngine() على السيرفر → يحفظ lead + report
 * ويرجّع النتيجة المجانية فقط (المؤشر + عدد الثغرات + أسماؤها) دون أي تفاصيل.
 * النتيجة تُرجَع دائماً حتى لو تعذّر الحفظ في قاعدة البيانات (يُسجَّل الخطأ فقط).
 */
export async function POST(req: NextRequest) {
  try {
    // تحديد المعدل: 10 طلبات/دقيقة لكل IP
    const rl = rateLimit(clientIp(req), "analyze", 10);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "تجاوزت الحد المسموح — انتظر دقيقة ثم حاول مجدداً" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const body = await req.json();

    // تنقية الإدخال: قيم نصية/رقمية فقط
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

    const email = String(input.email || "").trim().toLowerCase();
    if (!EMAIL_PATTERN.test(email)) {
      return NextResponse.json({ error: "البريد الإلكتروني إلزامي ويجب أن يكون بصيغة صحيحة" }, { status: 400 });
    }
    const businessName = String(input.businessName || "").trim().slice(0, 120) || "منشأة بدون اسم";

    const result = runEngine(input);

    const baseResponse = {
      score: result.score,
      counts: result.counts,
      violationsCount: result.violations.length,
      // الخطورة فقط — عناوين المخالفات لا تغادر السيرفر إطلاقاً قبل تأكيد الدفع
      teaser: result.violations.map((v) => ({ severity: v.severity })),
    };

    // الحفظ منفصل عن النتيجة: فشله لا يمنع إرجاع نتيجة المحرّك (يُسجَّل فقط)
    try {
      const leadId = await insertLead(email, result.score, result.violations.length);
      const businessId = await findOrCreateBusiness(email, businessName, String(input.activity));
      const accessToken = generateAccessToken();

      const reportData = {
        answers: input,
        score: result.score,
        applicable: result.applicable,
        compliant: result.compliant,
        counts: result.counts,
        violations: result.violations,
        checklist: result.checklist,
        businessName,
        createdAt: new Date().toISOString(),
      };
      const reportId = await insertReport(leadId, businessId, accessToken, reportData);

      return NextResponse.json({ reportId, token: accessToken, ...baseResponse });
    } catch (saveError) {
      console.error("analyze: save failed, returning engine result anyway:", saveError);
      const __k = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
      const __u = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
      console.error(`analyze diag: keyPrefix=${__k.slice(0, 12)} keyLen=${__k.length} urlSet=${__u.slice(0, 45)}`);
      return NextResponse.json({ ...baseResponse, saved: false });
    }
  } catch (e) {
    console.error("analyze error:", e);
    return NextResponse.json({ error: "تعذّر تحليل البيانات — حاول مجدداً" }, { status: 500 });
  }
}
