import { NextRequest, NextResponse } from "next/server";
import { findUserByEmail, issueCode, randomToken } from "@/lib/b2b";
import { sendB2bResetEmail } from "@/lib/b2b-mailer";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

const UNIFORM = "إن كان البريد مسجّلاً لدينا فستصلك رسالة استعادة خلال دقائق";

/**
 * POST /api/b2b/forgot — طلب رابط استعادة.
 * الرد دائماً موحّد (منع تعداد الحسابات). ٣ طلبات لكل بريد كل ساعة.
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(clientIp(req), "b2b-forgot", 10);
  if (!rl.allowed) return NextResponse.json({ error: "طلبات كثيرة — انتظر قليلاً" }, { status: 429 });

  try {
    const { email: rawEmail } = await req.json().catch(() => ({}));
    const email = String(rawEmail ?? "").trim().toLowerCase();
    if (!email) return NextResponse.json({ ok: true, message: UNIFORM });

    const rlMail = rateLimit(`forgot:${email}`, "b2b-forgot-mail", 3);
    if (!rlMail.allowed) return NextResponse.json({ ok: true, message: UNIFORM });

    const user = await findUserByEmail(email);
    if (user && user.is_active) {
      const token = randomToken();
      await issueCode(user.id, "reset", token); // يُبطل روابط الاستعادة السابقة تلقائياً
      const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
      await sendB2bResetEmail(email, user.office_name, `${siteUrl}/business/reset?token=${token}`);
    }
    return NextResponse.json({ ok: true, message: UNIFORM });
  } catch (e) {
    console.error("b2b-forgot error:", e);
    return NextResponse.json({ ok: true, message: UNIFORM });
  }
}
