import { NextRequest, NextResponse } from "next/server";
import {
  destroyDevices, destroySessions, getSessionUser, hashPassword, verifyPassword,
  SESSION_COOKIE, DEVICE_COOKIE,
} from "@/lib/b2b";
import { getSupabase } from "@/lib/supabase";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_LOGO = 2 * 1024 * 1024;

function sniffImage(buf: Buffer): "png" | "jpg" | "svg" | null {
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  const head = buf.subarray(0, 512).toString("utf8").trimStart();
  if (head.startsWith("<svg") || head.startsWith("<?xml")) { if (/<svg[\s>]/i.test(head)) return "svg"; }
  return null;
}

/**
 * POST /api/b2b/account (multipart)
 * action=brand: تعديل الاسم التجاري · action=logo: استبدال الشعار
 * action=password: تغيير كلمة المرور (يبطل الجلسات والأجهزة)
 * action=logout-all: تسجيل الخروج من كل الأجهزة
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(clientIp(req), "b2b-account", 20);
  if (!rl.allowed) return NextResponse.json({ error: "طلبات كثيرة — انتظر قليلاً" }, { status: 429 });

  try {
    const user = await getSessionUser(req.cookies.get(SESSION_COOKIE)?.value);
    if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً" }, { status: 401 });
    const sb = getSupabase();
    if (!sb) throw new Error("db");

    const form = await req.formData();
    const action = String(form.get("action") ?? "");

    if (action === "brand") {
      const brandName = String(form.get("brandName") ?? "").trim().slice(0, 120);
      const officeName = String(form.get("officeName") ?? "").trim().slice(0, 120);
      if (!brandName || !officeName) return NextResponse.json({ error: "الاسم إلزامي" }, { status: 400 });
      await sb.from("b2b_users").update({ brand_name: brandName, office_name: officeName }).eq("id", user.id);
      return NextResponse.json({ ok: true });
    }

    if (action === "logo") {
      const logo = form.get("logo");
      if (!(logo instanceof File) || logo.size === 0) return NextResponse.json({ error: "اختر ملفاً" }, { status: 400 });
      if (logo.size > MAX_LOGO) return NextResponse.json({ error: "الحد الأقصى ٢ ميغابايت" }, { status: 400 });
      const buf = Buffer.from(await logo.arrayBuffer());
      const kind = sniffImage(buf);
      if (!kind) return NextResponse.json({ error: "صيغة غير مسموحة — PNG أو JPG أو SVG فقط" }, { status: 400 });
      const path = `${user.id}/logo.${kind}`;
      const { error: upErr } = await sb.storage.from("b2b-logos").upload(path, buf, {
        contentType: kind === "svg" ? "image/svg+xml" : `image/${kind === "jpg" ? "jpeg" : "png"}`,
        upsert: true,
      });
      if (upErr) throw new Error(`logo upload failed: ${upErr.message}`);
      await sb.from("b2b_users").update({ logo_path: path }).eq("id", user.id);
      return NextResponse.json({ ok: true });
    }

    if (action === "password") {
      const current = String(form.get("current") ?? "");
      const next = String(form.get("next") ?? "");
      if (!(await verifyPassword(current, user.password_hash))) {
        return NextResponse.json({ error: "كلمة المرور الحالية غير صحيحة" }, { status: 400 });
      }
      if (next.length < 8) return NextResponse.json({ error: "كلمة المرور الجديدة ٨ أحرف فأكثر" }, { status: 400 });
      await sb.from("b2b_users").update({ password_hash: await hashPassword(next) }).eq("id", user.id);
      await destroySessions(user.id);
      await destroyDevices(user.id);
      const res = NextResponse.json({ ok: true });
      res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
      res.cookies.set(DEVICE_COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
      return res;
    }

    if (action === "logout-all") {
      await destroySessions(user.id);
      await destroyDevices(user.id);
      const res = NextResponse.json({ ok: true });
      res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
      res.cookies.set(DEVICE_COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
      return res;
    }

    if (action === "logout") {
      await destroySessions(user.id);
      const res = NextResponse.json({ ok: true });
      res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
      return res;
    }

    return NextResponse.json({ error: "إجراء غير معروف" }, { status: 400 });
  } catch (e) {
    console.error("b2b-account error:", e);
    return NextResponse.json({ error: "تعذّر تنفيذ الطلب — حاول مجدداً" }, { status: 500 });
  }
}
