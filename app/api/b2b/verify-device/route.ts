import { NextRequest, NextResponse } from "next/server";
import {
  consumeCode, createSession, findUserByEmail, issueCode, trustDevice,
  SESSION_COOKIE, DEVICE_COOKIE, SESSION_DAYS, DEVICE_DAYS,
} from "@/lib/b2b";
import { sendB2bCodeEmail } from "@/lib/b2b-mailer";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * POST /api/b2b/verify-device — تأكيد رمز الجهاز الجديد → تسجيل الجهاز + جلسة
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(clientIp(req), "b2b-vdevice", 20);
  if (!rl.allowed) return NextResponse.json({ error: "محاولات كثيرة — انتظر قليلاً" }, { status: 429 });

  try {
    const { email: rawEmail, code, action } = await req.json().catch(() => ({}));
    const email = String(rawEmail ?? "").trim().toLowerCase();
    const user = email ? await findUserByEmail(email) : null;
    if (!user) return NextResponse.json({ error: "الحساب غير موجود" }, { status: 404 });

    if (action === "resend") {
      const rlMail = rateLimit(`resend:${email}`, "b2b-resend", 3);
      if (!rlMail.allowed) return NextResponse.json({ error: "طلبات كثيرة — انتظر دقيقة" }, { status: 429 });
      const { raw } = await issueCode(user.id, "new_device");
      await sendB2bCodeEmail(email, user.office_name, raw, "تسجيل الدخول من جهاز جديد");
      return NextResponse.json({ ok: true });
    }

    const codeStr = String(code ?? "").trim();
    if (!/^[0-9]{6}$/.test(codeStr)) return NextResponse.json({ error: "الرمز ٦ أرقام" }, { status: 400 });

    const result = await consumeCode(user.id, "new_device", codeStr);
    if (result !== "ok") {
      const messages: Record<string, string> = {
        wrong: "الرمز غير صحيح", expired: "انتهت صلاحية الرمز — اطلب جديداً",
        locked: "محاولات كثيرة — اطلب رمزاً جديداً", none: "لا يوجد رمز فعّال — سجّل دخولك من جديد",
      };
      return NextResponse.json({ error: messages[result] }, { status: 400 });
    }

    const { token, expiresAt } = await createSession(user.id);
    const deviceToken = await trustDevice(user.id, req.headers.get("user-agent"));
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 24 * 3600, expires: expiresAt });
    res.cookies.set(DEVICE_COOKIE, deviceToken, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: DEVICE_DAYS * 24 * 3600 });
    return res;
  } catch (e) {
    console.error("b2b-verify-device error:", e);
    return NextResponse.json({ error: "تعذّر التحقق — حاول مجدداً" }, { status: 500 });
  }
}
