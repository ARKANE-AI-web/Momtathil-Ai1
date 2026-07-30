import { NextRequest, NextResponse } from "next/server";
import { listBusinessesByContact } from "@/lib/supabase";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * GET /api/dashboard?contact=...
 * منشآت العميل مع أحدث درجة لكل منشأة — لا تُرجِع معرّفات تقارير ولا رموز وصول.
 */
export async function GET(req: NextRequest) {
  const rl = rateLimit(clientIp(req), "dashboard", 10);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "تجاوزت الحد المسموح — انتظر دقيقة ثم حاول مجدداً" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const contact = (req.nextUrl.searchParams.get("contact") || "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(contact)) {
    return NextResponse.json({ error: "أدخل البريد الإلكتروني المستخدم في الفحص بصيغة صحيحة" }, { status: 400 });
  }

  try {
    const businesses = await listBusinessesByContact(contact);
    return NextResponse.json({
      businesses: businesses.map((b) => ({
        id: b.id,
        business_name: b.business_name,
        activity: b.activity,
        latestScore: b.latestScore,
        latestCreatedAt: b.latestCreatedAt,
      })),
    });
  } catch (e) {
    console.error("dashboard error:", e);
    return NextResponse.json({ error: "تعذّر جلب المنشآت — حاول مجدداً" }, { status: 500 });
  }
}
