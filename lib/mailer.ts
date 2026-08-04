/**
 * إرسال البريد عبر Resend — سيرفر فقط.
 * يُستدعى بعد تأكيد الدفع في الـ webhook. أي فشل يُسجَّل فقط ولا يوقف المعالجة.
 */

export interface ReportEmailPayload {
  to: string;
  businessName: string;
  score: number;
  violationsCount: number;
  reportUrl: string;
  pdfBuffer?: Buffer;
  pdfFilename?: string;
}

export const isMailConfigured = Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildReportEmailHtml(p: ReportEmailPayload): string {
  const name = escapeHtml(p.businessName || "منشأتك");
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F5F7F4;font-family:'Tajawal','IBM Plex Sans Arabic',Tahoma,Arial,sans-serif;">
  <div style="max-width:560px;margin:0 auto;padding:24px;">
    <div style="background:#06130F;border-radius:16px;padding:28px 24px;text-align:center;">
      <div style="width:56px;height:56px;margin:0 auto 12px;border:2px solid #C9A55E;border-radius:50%;line-height:52px;color:#E3C892;font-size:24px;">✓</div>
      <div style="color:#F5F7F4;font-size:22px;font-weight:800;">مُمتثِل <span style="color:#C9A55E;">AI</span></div>
      <div style="color:#9DB3AA;font-size:12px;margin-top:6px;">تقرير تدقيق الامتثال — ${name}</div>
    </div>

    <div style="background:#ffffff;border-radius:16px;padding:24px;margin-top:16px;border:1px solid #E3E8E4;">
      <div style="text-align:center;">
        <div style="font-size:44px;font-weight:900;color:#15A07C;line-height:1;">${p.score}<span style="font-size:16px;color:#6B7B73;">/100</span></div>
        <div style="color:#6B7B73;font-size:13px;margin-top:6px;">مؤشر الامتثال</div>
      </div>
      <div style="background:#FBF3EA;color:#8A5A1E;border-radius:10px;padding:12px;text-align:center;margin-top:16px;font-size:14px;font-weight:700;">
        اكتشفنا ${p.violationsCount} مخالفة — التقرير الكامل مرفق بهذا البريد
      </div>
      <a href="${p.reportUrl}" style="display:block;background:#15A07C;color:#ffffff;text-decoration:none;text-align:center;border-radius:12px;padding:14px;margin-top:16px;font-weight:800;font-size:15px;">
        افتح تقريرك الكامل
      </a>
      <div style="color:#6B7B73;font-size:11px;text-align:center;margin-top:10px;">الرابط خاص بك ويحمل رمز وصولك — لا تشاركه إلا مع من تثق به.</div>
    </div>

    <div style="color:#8A978F;font-size:10.5px;line-height:1.8;text-align:center;margin-top:16px;padding:0 8px;">
      هذا التقرير أداة دعم قرار إرشادية، وليس شهادة رسمية ولا صادراً عن جهة حكومية.<br>
      تُحذف بيانات تقريرك تلقائياً بعد 30 يوماً من إصداره.<br>
      صادر عن: مؤسسة فيصل ناصر عسيري (ARKANE AI) · س.ت ${process.env.BUSINESS_REGISTRATION_NUMBER?.trim() || "7054904631"} · موثّق في المركز السعودي للأعمال — رقم التوثيق ${process.env.BUSINESS_AUTH_NUMBER?.trim() || "0000314992"}
    </div>
  </div>
</body>
</html>`;
}

/** إرسال بريد التقرير. يعيد true عند النجاح، ويسجّل الخطأ ويعيد false عند الفشل. */
export async function sendReportEmail(p: ReportEmailPayload): Promise<boolean> {
  if (!isMailConfigured) {
    console.warn("mailer: RESEND_API_KEY / MAIL_FROM غير مضبوطة — تخطّي الإرسال");
    return false;
  }
  try {
    const attachments = p.pdfBuffer
      ? [{ filename: p.pdfFilename || "momtathil-report.pdf", content: p.pdfBuffer.toString("base64") }]
      : [];
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.MAIL_FROM,
        to: [p.to],
        subject: `تقرير امتثال ${p.businessName || "منشأتك"} جاهز — مُمتثِل AI`,
        html: buildReportEmailHtml(p),
        ...(attachments.length ? { attachments } : {}),
      }),
    });
    if (!res.ok) {
      console.error(`mailer: Resend failed (${res.status}): ${await res.text()}`);
      return false;
    }
    return true;
  } catch (e) {
    console.error("mailer: send failed:", e);
    return false;
  }
}
