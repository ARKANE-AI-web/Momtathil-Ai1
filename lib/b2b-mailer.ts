/**
 * قوالب بريد حسابات الشركات — سيرفر فقط (Resend).
 * كل الدوال تعيد true/false وتسجّل الفشل دون إيقاف المعالجة.
 */

const isConfigured = Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

async function sendRaw(to: string, subject: string, html: string): Promise<boolean> {
  if (!isConfigured) {
    console.warn("b2b-mailer: RESEND غير مضبوط — تخطّي الإرسال");
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, html }),
    });
    if (!res.ok) { console.error(`b2b-mailer: Resend failed (${res.status})`); return false; }
    return true;
  } catch (e) {
    console.error("b2b-mailer: send failed:", e);
    return false;
  }
}

function shell(title: string, inner: string): string {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#F5F7F4;font-family:Tajawal,Tahoma,Arial,sans-serif;">
<div style="max-width:560px;margin:0 auto;padding:24px;">
  <div style="background:#06130F;border-radius:16px;padding:24px;text-align:center;">
    <div style="color:#F5F7F4;font-size:20px;font-weight:800;">مُمتثِل <span style="color:#C9A55E;">AI</span> — حسابات المكاتب</div>
    <div style="color:#9DB3AA;font-size:12px;margin-top:6px;">${esc(title)}</div>
  </div>
  <div style="background:#fff;border-radius:16px;padding:24px;margin-top:16px;border:1px solid #E3E8E4;color:#1C2B25;font-size:14px;line-height:2;">${inner}</div>
  <div style="color:#8A978F;font-size:10.5px;text-align:center;margin-top:14px;">مؤسسة فيصل ناصر عسيري · س.ت 7054904631 · موثّق في المركز السعودي للأعمال</div>
</div></body></html>`;
}

export async function sendB2bCodeEmail(to: string, officeName: string, code: string, purposeLabel: string): Promise<boolean> {
  const digits = code.split("").map((d) => `<span style="display:inline-block;width:34px;height:44px;line-height:44px;margin:0 3px;background:#F0F5F2;border:1px solid #DCE5DF;border-radius:8px;font-size:22px;font-weight:800;color:#0E6147;">${d}</span>`).join("");
  return sendRaw(to, `${code} — رمز ${purposeLabel} | مُمتثِل AI`, shell(purposeLabel, `
    <div>مرحباً <b>${esc(officeName)}</b>،</div>
    <div style="margin-top:8px;">رمز <b>${esc(purposeLabel)}</b> الخاص بك:</div>
    <div style="text-align:center;margin:18px 0;direction:ltr;">${digits}</div>
    <div style="color:#6B7B73;font-size:12.5px;">صالح لمدة ١٥ دقيقة ومرة واحدة فقط. إن لم تطلبه فتجاهل هذه الرسالة.</div>`));
}

export async function sendB2bSubscriptionEmail(to: string, officeName: string, pkgName: string, credits: number, expiresAt: string, portalUrl: string): Promise<boolean> {
  return sendRaw(to, `اشتراكك فعّال — ${pkgName} | مُمتثِل AI`, shell("تم تفعيل اشتراكك", `
    <div>مبروك <b>${esc(officeName)}</b> 🎉</div>
    <div style="background:#F0F9F5;border:1px solid #CBE8DC;border-radius:10px;padding:14px;margin-top:12px;text-align:center;">
      <div style="font-size:16px;font-weight:800;color:#0E6147;">${esc(pkgName)}</div>
      <div style="margin-top:6px;">الرصيد: <b>${credits}</b> فحصاً · صالح حتى <b>${esc(expiresAt)}</b></div>
    </div>
    <a href="${portalUrl}" style="display:block;background:#15A07C;color:#fff;text-decoration:none;text-align:center;border-radius:12px;padding:13px;margin-top:16px;font-weight:800;">ادخل بوابتك وابدأ أول فحص</a>
    <div style="color:#6B7B73;font-size:12px;margin-top:12px;">تقاريرك محفوظة في بوابتك طوال مدة الاشتراك. مدخلات الفحص تُحذف بعد ٣٠ يوماً — نزّل نسخة PDF لأرشيفك.</div>`));
}

export async function sendB2bResetEmail(to: string, officeName: string, resetUrl: string): Promise<boolean> {
  return sendRaw(to, "استعادة كلمة المرور | مُمتثِل AI", shell("استعادة كلمة المرور", `
    <div>مرحباً <b>${esc(officeName)}</b>،</div>
    <div style="margin-top:8px;">طلبت إعادة تعيين كلمة مرور حسابك. اضغط الزر أدناه:</div>
    <a href="${resetUrl}" style="display:block;background:#15A07C;color:#fff;text-decoration:none;text-align:center;border-radius:12px;padding:13px;margin-top:16px;font-weight:800;">تعيين كلمة مرور جديدة</a>
    <div style="color:#6B7B73;font-size:12.5px;margin-top:12px;">الرابط صالح ٦٠ دقيقة ومرة واحدة فقط. إن لم تطلب الاستعادة فتجاهل الرسالة — كلمة مرورك لم تتغير.</div>`));
}

export async function sendB2bPasswordChangedEmail(to: string, officeName: string): Promise<boolean> {
  return sendRaw(to, "تم تغيير كلمة مرور حسابك | مُمتثِل AI", shell("تنبيه أمني", `
    <div>مرحباً <b>${esc(officeName)}</b>،</div>
    <div style="margin-top:8px;">تم تغيير كلمة مرور حسابك للتو، وسُجّل خروج كل الأجهزة.</div>
    <div style="background:#FBF3EA;color:#8A5A1E;border-radius:10px;padding:12px;margin-top:12px;font-size:12.5px;">إن لم تكن أنت من فعل ذلك تواصل معنا فوراً عبر واتساب ‎+966 56 583 3185.</div>`));
}

export async function sendB2bExpiryReminderEmail(to: string, officeName: string, daysLeft: number, creditsLeft: number, portalUrl: string): Promise<boolean> {
  return sendRaw(to, `اشتراكك ينتهي خلال ${daysLeft} أيام | مُمتثِل AI`, shell("تذكير بانتهاء الاشتراك", `
    <div>مرحباً <b>${esc(officeName)}</b>،</div>
    <div style="margin-top:8px;">اشتراكك ينتهي خلال <b>${daysLeft}</b> أيام، ومتبقٍ في رصيدك <b>${creditsLeft}</b> فحصاً.</div>
    <a href="${portalUrl}" style="display:block;background:#15A07C;color:#fff;text-decoration:none;text-align:center;border-radius:12px;padding:13px;margin-top:16px;font-weight:800;">جدّد اشتراكك من البوابة</a>
    <div style="color:#6B7B73;font-size:12px;margin-top:12px;">بعد الانتهاء تبقى تقاريرك متاحة للاطلاع ٣٠ يوماً ثم تُحذف — نزّل نسخ PDF لأرشيفك.</div>`));
}
