import { NextRequest, NextResponse } from "next/server";
import { getSecureReport } from "@/lib/supabase";
import { REPORT_PRICE_SAR } from "@/lib/moyasar";

export const runtime = "nodejs";

interface StoredReportData {
  answers?: Record<string, string | number>;
  score?: number;
  applicable?: number;
  compliant?: number;
  counts?: { critical: number; high: number; medium: number; low?: number; compliant: number };
  violations?: Array<{ id?: string; severity: string; title: string }>;
  checklist?: unknown[];
  businessName?: string;
  createdAt?: string;
  /** العلامة البيضاء لتقارير المكاتب — تُرسم فوق التقرير دون المساس بإخلاء المسؤولية */
  brand?: { name?: string; hasLogo?: boolean; userId?: string };
}

/**
 * GET /api/report/[id]?token=...
 * رمز الوصول إلزامي: 403 دونه أو عند عدم مطابقته.
 * غير مدفوع → النتيجة المجانية فقط (مؤشر + عدد الثغرات وخطورتها — دون أسمائها إطلاقاً).
 * مدفوع (تم تأكيده عبر webhook ميسّر فقط) → التقرير الكامل بالعناوين والتفاصيل.
 */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.nextUrl.searchParams.get("token");
  const access = await getSecureReport(params.id, token);
  if (!access.ok) {
    return NextResponse.json(
      { error: access.status === 404 ? "التقرير غير موجود" : "رمز الوصول غير صحيح أو مفقود" },
      { status: access.status }
    );
  }
  const report = access.report;

  const rd = (report.report_data ?? {}) as StoredReportData;
  const answers = rd.answers ?? {};
  const counts = rd.counts ?? { critical: 0, high: 0, medium: 0, compliant: 0 };
  const violations = rd.violations ?? [];

  const base = {
    payment_status: report.payment_status,
    reportId: report.id,
    score: rd.score ?? 0,
    counts,
    violationsCount: violations.length,
    // الخطورة فقط قبل الدفع — العناوين والتفاصيل تُرجَع مع violations الكاملة بعد الدفع فقط
    teaser: violations.map((v) => ({ severity: v.severity })),
    // الإجابات تُرجَع لحامل الرمز لإعادة تعبئة النموذج في صفحة إعادة الفحص
    answers,
    meta: {
      entityType: answers.entityType ?? "",
      activity: answers.activity ?? "",
      region: answers.region ?? "",
      businessName: rd.businessName ?? answers.businessName ?? "",
      contact: answers.email ?? "—",
      createdAt: rd.createdAt ?? report.created_at,
    },
    price_sar: REPORT_PRICE_SAR,
  };

  // العلامة البيضاء: لا تُكشف قبل الدفع إطلاقاً (تُرجَع مع التقرير الكامل فقط)
  const brand = rd.brand && rd.brand.name
    ? { name: rd.brand.name, hasLogo: !!rd.brand.hasLogo, userId: rd.brand.userId ?? "" }
    : null;

  if (report.payment_status !== "paid") {
    return NextResponse.json(base);
  }

  return NextResponse.json({
    ...base,
    applicable: rd.applicable ?? 0,
    compliant: rd.compliant ?? 0,
    violations: rd.violations ?? [],
    checklist: rd.checklist ?? [],
    brand,
  });
}
