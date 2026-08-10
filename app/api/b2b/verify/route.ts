import { NextRequest, NextResponse } from "next/server";
import {
  consumeCode, createSession, findUserByEmail, issueCode, trustDevice,
  SESSION_COOKIE, DEVICE_COOKIE, SESSION_DAYS, DEVICE_DAYS,
} from "@/lib/b2b";
import { sendB2bCodeEmail } from "@/lib/b2b-mailer";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { getSupabase } from "@/lib/supabase";

export const runtime = "nodejs";

/**
 * POST /api/b2b/verify
 * action=verify: تأكيد رمز التفعيل → جلسة + جهاز موثوق
 * action=resend: إعادة إرسال رمز (يبطل القديم) — rate-limited
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(clientIp(req), "b2b-verify", 20);
  if (!rl.allowed) return NextResponse.json({ error: "محاولات كثيرة — انتظر قليلاً" }, { status: 429 });

  try {
    const { email: rawEmail, code, action } = await req.json().catch(() => ({}));
    const email = String(rawEmail ?? "").trim().toLowerCase();
    if (!email) return NextResponse.json({ error: "البريد مطلوب" }, { status: 400 });
    const user = await findUserByEmail(email);
    if (!user) return NextResponse.json({ error: "الحساب غير موجود" }, { status: 404 });

    if (action === "resend") {
      const rlMail = rateLimit(`resend:${email}`, "b2b-resend", 3);
      if (!rlMail.allowed) return NextResponse.json({ error: "طلبات إعادة إرسال كثيرة — انتظر دقيقة" }, { status: 429 });
      if (user.email_verified) return NextResponse.json({ error: "الحساب مفعّل مسبقاً — سجّل دخولك" }, { status: 409 });
      const { raw } = await issueCode(user.id, "signup");
      await sendB2bCodeEmail(email, user.office_name, raw, "تفعيل الحساب");
      return NextResponse.json({ ok: true });
    }

    if (user.email_verified) return NextResponse.json({ error: "الحساب مفعّل مسبقاً — سجّل دخولك" }, { status: 409 });
    const codeStr = String(code ?? "").trim();
    if (!/^[0-9]{6}$/.test(codeStr)) return NextResponse.json({ error: "الرمز ٦ أرقام" }, { status: 400 });

    const result = await consumeCode(user.id, "signup", codeStr);
    if (result === "ok") {
      const sb = getSupabase();
      if (sb) await sb.from("b2b_users").update({ email_verified: true }).eq("id", user.id);
      const { token, expiresAt } = await createSession(user.id);
      const deviceToken = await trustDevice(user.id, req.headers.get("user-agent"));
      const res = NextResponse.json({ ok: true });
      res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 24 * 3600, expires: expiresAt });
      res.cookies.set(DEVICE_COOKIE, deviceToken, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: DEVICE_DAYS * 24 * 3600 });
      return res;
    }
    const messages: Record<string, string> = {
      wrong: "الرمز غير صحيح — تأكد وحاول مرة أخرى",
      expired: "انتهت صلاحية الرمز — اطلب رمزاً جديداً",
      locked: "محاولات خاطئة كثيرة — اطلب رمزاً جديداً",
      none: "لا يوجد رمز فعّال — اطلب رمزاً جديداً",
    };
    return NextResponse.json({ error: messages[result] }, { status: 400 });
  } catch (e) {
    console.error("b2b-verify error:", e);
    return NextResponse.json({ error: "تعذّر التحقق — حاول مجدداً" }, { status: 500 });
  }
}
