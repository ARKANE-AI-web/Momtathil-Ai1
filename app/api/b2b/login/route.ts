import { NextRequest, NextResponse } from "next/server";
import {
  createSession, findUserByEmail, isTrustedDevice, issueCode, trustDevice, verifyPassword,
  SESSION_COOKIE, DEVICE_COOKIE, SESSION_DAYS, DEVICE_DAYS,
} from "@/lib/b2b";
import { sendB2bCodeEmail } from "@/lib/b2b-mailer";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * POST /api/b2b/login
 * جهاز معروف → جلسة مباشرة. جهاز جديد → رمز على البريد (needsDevice).
 * ٥ محاولات فاشلة لكل بريد كل ١٥ دقيقة.
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(clientIp(req), "b2b-login", 20);
  if (!rl.allowed) return NextResponse.json({ error: "محاولات كثيرة — انتظر قليلاً" }, { status: 429 });

  try {
    const { email: rawEmail, password } = await req.json().catch(() => ({}));
    const email = String(rawEmail ?? "").trim().toLowerCase();
    if (!email || !password) return NextResponse.json({ error: "البريد وكلمة المرور مطلوبان" }, { status: 400 });

    const rlMail = rateLimit(`login:${email}`, "b2b-login-mail", 5);
    if (!rlMail.allowed) {
      return NextResponse.json({ error: "محاولات دخول فاشلة كثيرة — انتظر ١٥ دقيقة" }, { status: 429 });
    }

    const user = await findUserByEmail(email);
    // رد موحّد — لا نكشف وجود البريد
    const wrongMsg = "البريد أو كلمة المرور غير صحيحة";
    if (!user || !(await verifyPassword(String(password), user.password_hash))) {
      return NextResponse.json({ error: wrongMsg }, { status: 401 });
    }
    if (!user.is_active) return NextResponse.json({ error: "هذا الحساب موقوف — تواصل مع الدعم" }, { status: 403 });

    if (!user.email_verified) {
      const rlRes = rateLimit(`resend:${email}`, "b2b-resend", 3);
      if (rlRes.allowed) {
        const { raw } = await issueCode(user.id, "signup");
        await sendB2bCodeEmail(email, user.office_name, raw, "تفعيل الحساب");
      }
      return NextResponse.json({ error: "بريدك غير مفعّل — أرسلنا لك رمز تفعيل جديداً", needsVerify: true }, { status: 403 });
    }

    const deviceToken = req.cookies.get(DEVICE_COOKIE)?.value;
    if (await isTrustedDevice(user.id, deviceToken)) {
      const { token, expiresAt } = await createSession(user.id);
      const res = NextResponse.json({ ok: true });
      res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 24 * 3600, expires: expiresAt });
      return res;
    }

    // جهاز جديد — رمز تحقق على البريد
    const { raw } = await issueCode(user.id, "new_device");
    await sendB2bCodeEmail(email, user.office_name, raw, "تسجيل الدخول من جهاز جديد");
    return NextResponse.json({ needsDevice: true });
  } catch (e) {
    console.error("b2b-login error:", e);
    return NextResponse.json({ error: "تعذّر تسجيل الدخول — حاول مجدداً" }, { status: 500 });
  }
}
