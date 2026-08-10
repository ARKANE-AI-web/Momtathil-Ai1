import { NextRequest, NextResponse } from "next/server";
import {
  consumeCode, destroyDevices, destroySessions, findUserByResetToken, hashPassword,
} from "@/lib/b2b";
import { sendB2bPasswordChangedEmail } from "@/lib/b2b-mailer";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { getSupabase } from "@/lib/supabase";

export const runtime = "nodejs";

/**
 * GET  /api/b2b/reset?token= — فحص صلاحية الرابط قبل عرض النموذج
 * POST /api/b2b/reset — تعيين كلمة مرور جديدة (استخدام واحد فقط)
 */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const user = token ? await findUserByResetToken(token) : null;
  return NextResponse.json({ valid: Boolean(user) });
}

export async function POST(req: NextRequest) {
  const rl = rateLimit(clientIp(req), "b2b-reset", 10);
  if (!rl.allowed) return NextResponse.json({ error: "محاولات كثيرة — انتظر قليلاً" }, { status: 429 });

  try {
    const { token, password } = await req.json().catch(() => ({}));
    const tokenStr = String(token ?? "").trim();
    const pw = String(password ?? "");
    if (!tokenStr) return NextResponse.json({ error: "الرابط غير صالح" }, { status: 400 });
    if (pw.length < 8) return NextResponse.json({ error: "كلمة المرور ٨ أحرف فأكثر" }, { status: 400 });

    const user = await findUserByResetToken(tokenStr);
    if (!user) {
      return NextResponse.json({ error: "الرابط منتهٍ أو مُستخدم — اطلب رابطاً جديداً" }, { status: 400 });
    }

    const result = await consumeCode(user.id, "reset", tokenStr);
    if (result !== "ok") {
      return NextResponse.json({ error: "الرابط منتهٍ أو مُستخدم — اطلب رابطاً جديداً" }, { status: 400 });
    }

    const sb = getSupabase();
    if (!sb) throw new Error("db");
    await sb.from("b2b_users").update({ password_hash: await hashPassword(pw) }).eq("id", user.id);

    // إبطال كل الجلسات والأجهزة الموثوقة
    await destroySessions(user.id);
    await destroyDevices(user.id);

    await sendB2bPasswordChangedEmail(user.email, user.office_name);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("b2b-reset error:", e);
    return NextResponse.json({ error: "تعذّر تغيير كلمة المرور — حاول مجدداً" }, { status: 500 });
  }
}
