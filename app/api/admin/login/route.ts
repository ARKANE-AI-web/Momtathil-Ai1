import { NextRequest, NextResponse } from "next/server";
import { checkPasscode, setAdminCookie, clearAdminCookie, adminPasscode } from "@/lib/admin-auth";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

/** POST /api/admin/login — باسكود → كوكي موقّع ٧ أيام. action=logout يمسحه */
export async function POST(req: NextRequest) {
  const rl = rateLimit(clientIp(req), "admin-login", 10);
  if (!rl.allowed) return NextResponse.json({ error: "محاولات كثيرة — انتظر قليلاً" }, { status: 429 });

  try {
    const { passcode, action } = await req.json().catch(() => ({}));
    if (action === "logout") {
      const res = NextResponse.json({ ok: true });
      clearAdminCookie(res);
      return res;
    }
    if (!adminPasscode()) {
      return NextResponse.json({ error: "باسكود الأدمن غير مضبوط في متغيرات البيئة" }, { status: 503 });
    }
    if (!checkPasscode(String(passcode ?? ""))) {
      return NextResponse.json({ error: "مفتاح غير صحيح" }, { status: 401 });
    }
    const res = NextResponse.json({ ok: true });
    setAdminCookie(res);
    return res;
  } catch (e) {
    console.error("admin-login error:", e);
    return NextResponse.json({ error: "تعذّر تسجيل الدخول" }, { status: 500 });
  }
}
