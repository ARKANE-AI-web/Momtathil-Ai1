import { NextRequest, NextResponse } from "next/server";
import { createUser, findUserByEmail, hashPassword, issueCode, EMAIL_PATTERN, SAUDI_PHONE } from "@/lib/b2b";
import { sendB2bCodeEmail } from "@/lib/b2b-mailer";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { getSupabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_LOGO = 2 * 1024 * 1024;

/** فحص نوع الملف بمحتواه (magic bytes) لا بامتداده */
function sniffImage(buf: Buffer): "png" | "jpg" | "svg" | null {
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  const head = buf.subarray(0, 512).toString("utf8").trimStart();
  if (head.startsWith("<svg") || head.startsWith("<?xml")) {
    if (/<svg[\s>]/i.test(head)) return "svg";
  }
  return null;
}

/**
 * POST /api/b2b/signup — multipart/form-data
 * ينشئ الحساب غير مفعّل + يرسل رمز التفعيل. فشل رفع الشعار لا يوقف التسجيل.
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(clientIp(req), "b2b-signup", 5);
  if (!rl.allowed) {
    return NextResponse.json({ error: "محاولات كثيرة — انتظر قليلاً" }, { status: 429 });
  }
  try {
    const form = await req.formData();
    const str = (k: string) => String(form.get(k) ?? "").trim();
    const email = str("email").toLowerCase();
    const password = String(form.get("password") ?? "");
    const officeName = str("officeName").slice(0, 120);
    const brandName = (str("brandName") || officeName).slice(0, 120);
    const contactName = str("contactName").slice(0, 120);
    const phone = str("phone");
    const crNumber = str("crNumber").slice(0, 10) || null;

    if (!EMAIL_PATTERN.test(email)) return NextResponse.json({ error: "البريد الإلكتروني غير صحيح" }, { status: 400 });
    if (password.length < 8) return NextResponse.json({ error: "كلمة المرور ٨ أحرف فأكثر" }, { status: 400 });
    if (!officeName || !contactName) return NextResponse.json({ error: "اسم المكتب واسم المسؤول إلزاميان" }, { status: 400 });
    if (!SAUDI_PHONE.test(phone)) return NextResponse.json({ error: "رقم الجوال بصيغة غير صحيحة (05xxxxxxxx)" }, { status: 400 });
    if (crNumber && !/^[0-9]{10}$/.test(crNumber)) return NextResponse.json({ error: "السجل التجاري ١٠ أرقام" }, { status: 400 });

    if (await findUserByEmail(email)) {
      return NextResponse.json({ error: "هذا البريد مسجّل مسبقاً — سجّل دخولك أو استعد كلمة المرور" }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);
    const user = await createUser({ email, passwordHash, officeName, brandName, contactName, phone, crNumber });

    // الشعار (اختياري) — التحقق من المحتوى على الخادم، bucket غير عام
    const logo = form.get("logo");
    if (logo instanceof File && logo.size > 0) {
      try {
        if (logo.size > MAX_LOGO) throw new Error("too big");
        const buf = Buffer.from(await logo.arrayBuffer());
        const kind = sniffImage(buf);
        if (!kind) throw new Error("bad type");
        const sb = getSupabase();
        if (sb) {
          const path = `${user.id}/logo.${kind}`;
          const { error: upErr } = await sb.storage.from("b2b-logos").upload(path, buf, {
            contentType: kind === "svg" ? "image/svg+xml" : `image/${kind === "jpg" ? "jpeg" : "png"}`,
            upsert: true,
          });
          if (!upErr) await sb.from("b2b_users").update({ logo_path: path }).eq("id", user.id);
        }
      } catch (logoErr) {
        console.warn("b2b-signup: logo rejected/skipped:", logoErr instanceof Error ? logoErr.message : logoErr);
      }
    }

    const { raw } = await issueCode(user.id, "signup");
    await sendB2bCodeEmail(email, officeName, raw, "تفعيل الحساب");

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("b2b-signup error:", e);
    return NextResponse.json({ error: "تعذّر إنشاء الحساب — حاول مجدداً" }, { status: 500 });
  }
}
