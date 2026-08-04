/**
 * توليد تقارير PDF عربية RTL على السيرفر (HTML → PDF عبر Chromium).
 * التقرير الكامل: غلاف مختوم، ملخص تنفيذي، توزيع الخطورة، أبرز المخاطر،
 * بطاقات المخالفات، قائمة الفحص، خطة التصحيح، ثم الخاتمة بترتيب إلزامي:
 * إخلاء مسؤولية → المراجع النظامية المستخدمة → بيانات جهة الإصدار → سطر التوليد الآلي.
 * الملخص التنفيذي (summary): صفحة واحدة للمشاركة مع بنك/مستثمر دون تفاصيل مخالفات.
 */

interface PdfViolation {
  id: string; authority: string; title: string; severity: string;
  displayedFine: string; reference: string; sourceUrl: string; remediation: string; when: string;
}
interface PdfChecklistItem { authority: string; item: string; status: "ok" | "fail" | "na" }

export interface PdfReportData {
  answers?: Record<string, string | number>;
  score?: number;
  counts?: { critical: number; high: number; medium: number; low?: number; compliant: number };
  violations?: PdfViolation[];
  checklist?: PdfChecklistItem[];
  businessName?: string;
  createdAt?: string;
}

const SEV_AR: Record<string, string> = { critical: "حرجة", high: "عالية", medium: "متوسطة", low: "منخفضة" };
const AUTH_ORDER = ["بلدي", "قوى", "حماية البيانات", "الغذاء والدواء", "الزكاة والضريبة", "الدفاع المدني"];
const ST_MAP: Record<string, [string, string]> = { ok: ["cs-ok", "مطابق"], fail: ["cs-fail", "غير مطابق"], na: ["cs-na", "لا ينطبق"] };
const ACTIVITY_LABEL: Record<string, string> = {
  "تجزئة": "بيع بالتجزئة", "مطعم": "مطعم / كافيه", "تجميل": "صالون / تجميل",
  "خدمات": "مكتب خدمات", "مستودع": "مستودع / تخزين", "الكتروني": "تجارة إلكترونية", "اخرى": "أخرى",
};

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function gaugeColor(s: number): string {
  return s >= 80 ? "#178A57" : s >= 55 ? "#B9941E" : s >= 35 ? "#CF7726" : "#BE352D";
}

function fmtDate(d: Date): string {
  return d.toLocaleDateString("ar-SA-u-ca-gregory", { year: "numeric", month: "long", day: "numeric" });
}

const FONTS_LINKS = `
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800;900&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet">`;

const SEAL_SVG = `<svg width="26" height="26" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" stroke-width="1.5"/><circle cx="20" cy="20" r="13" stroke="#15A07C" stroke-width="1.5" stroke-dasharray="3 2"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** بيانات جهة الإصدار من متغيرات البيئة (تُخفى الأسطر الفارغة) */
function issuerFooterHtml(): string {
  const reg = process.env.BUSINESS_REGISTRATION_NUMBER?.trim();
  const email = process.env.CONTACT_EMAIL?.trim();
  const phone = process.env.CONTACT_PHONE?.trim();
  const auth = process.env.BUSINESS_AUTH_NUMBER?.trim();
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
  const lines = [
    "<b>صادر عن: ARKANE AI</b>",
    reg ? `سجل تجاري: ${esc(reg)}` : "",
    email ? `البريد: ${esc(email)}` : "",
    phone ? `الهاتف: ${esc(phone)}` : "",
    site ? `المنصة: ${esc(site)}` : "",
    auth ? `موثّق في المركز السعودي للأعمال — رقم التوثيق: ${esc(auth)}` : "",
  ].filter(Boolean);
  return `<div class="issuer">${lines.map((l) => `<span>${l}</span>`).join('<span class="sep">·</span>')}</div>`;
}

export function buildReportHtml(rd: PdfReportData, reportId: string): string {
  const answers = rd.answers ?? {};
  const counts = rd.counts ?? { critical: 0, high: 0, medium: 0, compliant: 0 };
  const violations = rd.violations ?? [];
  const checklist = rd.checklist ?? [];
  const score = rd.score ?? 0;
  const col = gaugeColor(score);
  const circ = 2 * Math.PI * 66;
  const off = circ - (score / 100) * circ;

  const issueDate = new Date(rd.createdAt ?? Date.now());
  const today = fmtDate(issueDate);
  const rid = "MA-" + reportId.slice(0, 7).toUpperCase();
  const medTotal = (counts.medium || 0) + (counts.low || 0);
  const businessName = String(rd.businessName ?? answers.businessName ?? "—");
  const activity = ACTIVITY_LABEL[String(answers.activity)] ?? String(answers.activity ?? "—");
  const sentTo = String(answers.email ?? "—");

  const summary = violations.length
    ? `بناءً على بيانات منشأتك، بلغ مؤشر الامتثال ${score}٪، مع رصد ${violations.length} مخالفة محتملة، منها ${counts.critical} حرجة.`
    : `بناءً على بياناتك، لم تُرصد مخالفات في النطاق المفحوص، وبلغ مؤشر الامتثال ${score}٪.`;

  const exposure = (counts.critical + counts.high) > 0
    ? `<div class="exposure">التعرّض المالي المقدّر: <b>قد تصل الغرامات المحتملة إلى عشرات الآلاف من الريالات</b> عند تراكم المخالفات الحرجة والعالية. <span style="color:#8A988F">(نطاقات استرشادية)</span></div>`
    : "";

  const foundList = violations.length
    ? `<ul class="found">${violations.map((v, i) => `<li><span class="ix num">${i + 1}</span> <span class="tag t-${v.severity}">${SEV_AR[v.severity] || esc(v.severity)}</span> ${esc(v.title)}</li>`).join("")}</ul>`
    : `<div class="empty-note">✓ لم تُرصد مخالفات في النطاق المفحوص بناءً على بياناتك.</div>`;

  const vCards = violations.length
    ? violations.map((v) => `
      <div class="vcard s-${v.severity}">
        <div class="vc-head">
          <div><h4>${esc(v.title)}</h4><div class="auth">${esc(v.authority)}</div></div>
          <span class="tag t-${v.severity}">${SEV_AR[v.severity] || esc(v.severity)}</span>
        </div>
        <div class="vc-body">
          <div class="vc-row"><span class="k">الغرامة</span><span class="fine">${esc(v.displayedFine)}</span></div>
          <div class="vc-row"><span class="k">الإجراء</span><span>${esc(v.remediation)}</span></div>
          <div class="vc-row"><span class="k">المرجع</span><span>${esc(v.reference)}</span></div>
          <div class="vc-row"><span class="k">المصدر</span><span class="src">${esc(v.sourceUrl)}</span></div>
          <div class="vc-row"><span class="k">المهلة</span><span>${esc(v.when)}</span></div>
        </div>
      </div>`).join("")
    : `<div class="empty-note">لا مخالفات لعرض تفاصيلها.</div>`;

  let ckHTML = "";
  AUTH_ORDER.forEach((a) => {
    const items = checklist.filter((c) => c.authority === a);
    if (!items.length) return;
    ckHTML += `<div class="ck-group"><h5>${esc(a)}</h5>${items.map((c) => {
      const st = ST_MAP[c.status] ?? ST_MAP.na;
      return `<div class="ck-item">${esc(c.item)}<span class="ck-st ${st[0]}">${st[1]}</span></div>`;
    }).join("")}</div>`;
  });

  const buckets: Record<string, string[]> = { "فوري": [], "30 يوم": [], "90 يوم": [] };
  violations.forEach((v) => { if (buckets[v.when]) buckets[v.when].push(v.remediation); });
  const rwCls: Record<string, string> = { "فوري": "rw-now", "30 يوم": "rw-30", "90 يوم": "rw-90" };
  let roadHTML = "";
  Object.keys(buckets).forEach((k) => {
    if (!buckets[k].length) return;
    roadHTML += `<div class="road-step"><span class="road-when ${rwCls[k]}">${k}</span><div class="road-items">${buckets[k].map((x) => `<div>• ${esc(x)}</div>`).join("")}</div></div>`;
  });
  if (!roadHTML) {
    roadHTML = `<div class="road-step"><span class="road-when rw-mon">مراقبة</span><div class="road-items"><div>• إعادة التدقيق دورياً لمواكبة تحديث الأنظمة</div></div></div>`;
  }

  // المراجع النظامية المستخدمة — مستخرجة آلياً من قواعد هذا التقرير فقط (فريدة)
  const usedRefs = new Map<string, string>();
  violations.forEach((v) => { if (v.reference && !usedRefs.has(v.reference)) usedRefs.set(v.reference, v.sourceUrl); });
  const refsHTML = usedRefs.size
    ? `<ol class="refs">${Array.from(usedRefs.entries()).map(([ref, url]) => `<li><span>${esc(ref)}</span><span class="src">${esc(url)}</span></li>`).join("")}</ol>`
    : `<div class="empty-note">لا مراجع — لم تُرصد مخالفات في هذا التقرير.</div>`;

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
${FONTS_LINKS}
<style>
@page{size:A4;margin:0}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'IBM Plex Sans Arabic','Tajawal',system-ui,sans-serif;background:#fff;color:#0D1A15;line-height:1.7;font-size:13px}
h1,h2,h3,h4,h5{font-family:'Tajawal',sans-serif;line-height:1.25}
.num{font-variant-numeric:tabular-nums;direction:ltr;unicode-bidi:isolate;display:inline-block}
.cover{background:#06130F;color:#E9F1EC;padding:44px 44px 34px;position:relative}
.cover::before{content:"";position:absolute;inset:0;opacity:.06;background:repeating-radial-gradient(circle at 90% 10%, #C9A55E 0 1px, transparent 1px 16px)}
.brand-line{display:flex;align-items:center;gap:12px;position:relative;margin-bottom:26px}
.brand-line .bt{font-family:'Tajawal';font-weight:900;font-size:30px;color:#fff}
.brand-line .bt em{font-style:normal;color:#E3C892}
.brand-line .bx{font-size:11px;color:rgba(233,241,236,.65);margin-top:2px}
.cover h2{font-size:21px;color:#fff;margin-bottom:8px;position:relative}
.advisory{position:relative;font-size:14px;font-weight:700;color:#E3C892;background:rgba(201,165,94,.1);border:1px solid rgba(201,165,94,.4);border-radius:10px;padding:10px 14px;margin:14px 0 18px;line-height:1.6}
.rc-grid{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:6px 24px;font-size:12px;color:rgba(233,241,236,.85)}
.rc-grid .k{color:rgba(233,241,236,.55)}
.rc-juris{display:flex;gap:6px;margin-top:20px;position:relative;flex-wrap:wrap}
.rc-juris i{font-style:normal;font-size:10px;color:#E3C892;border:1px solid rgba(201,165,94,.3);padding:3px 9px;border-radius:6px;background:rgba(201,165,94,.06)}
.body{padding:30px 44px 40px}
.rep-block{margin-bottom:26px;page-break-inside:auto}
.rb-title{font-family:'Tajawal';font-weight:800;font-size:15px;padding-bottom:8px;margin-bottom:14px;border-bottom:2px solid #ECF0EB;display:flex;align-items:center;gap:8px}
.rb-title .bar{width:4px;height:16px;background:#C9A55E;border-radius:2px}
.sum-grid{display:flex;gap:24px;align-items:center}
.big-gauge{width:130px;height:130px;position:relative;flex:none}
.big-gauge .gv{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.big-gauge .gv b{font-family:'Tajawal';font-weight:900;font-size:34px;line-height:1;display:block}
.big-gauge .gv span{font-size:10px;color:#566860}
.sum-right{flex:1;display:flex;flex-direction:column;gap:12px}
.sev-row{display:flex;gap:8px;flex-wrap:wrap}
.sev-pill{display:flex;align-items:center;gap:6px;padding:5px 10px;border-radius:8px;font-size:11px;font-weight:600;border:1px solid}
.sev-pill .c{width:8px;height:8px;border-radius:50%}
.sp-crit{background:#FBEDEC;border-color:#F0CFCD;color:#BE352D}.sp-crit .c{background:#BE352D}
.sp-high{background:#FCF2E7;border-color:#F1DBC1;color:#CF7726}.sp-high .c{background:#CF7726}
.sp-med{background:#FAF5E2;border-color:#EDE2B5;color:#B9941E}.sp-med .c{background:#B9941E}
.sp-pass{background:#E9F4ED;border-color:#C9E6D4;color:#178A57}.sp-pass .c{background:#178A57}
.exposure{background:#FBEDEC;border:1px solid #F0CFCD;border-radius:8px;padding:12px 14px;font-size:12px}
.exposure b{color:#BE352D;font-family:'Tajawal'}
.tag{font-size:10px;font-weight:700;padding:2px 7px;border-radius:5px}
.t-critical{color:#BE352D;background:#FBEDEC}.t-high{color:#CF7726;background:#FCF2E7}
.t-medium{color:#B9941E;background:#FAF5E2}.t-low{color:#B9941E;background:#FAF5E2}
.found{list-style:none;display:flex;flex-direction:column;gap:6px}
.found li{display:flex;align-items:center;gap:8px;padding:8px 11px;background:#ECF0EB;border-radius:8px;font-size:12px}
.found li .ix{font-family:'Tajawal';font-weight:800;color:#8A988F;width:18px;flex:none}
.vcard{border:1px solid #D6DED7;border-radius:8px;margin-bottom:12px;overflow:hidden;border-right:4px solid #8A988F;page-break-inside:avoid}
.vcard.s-critical{border-right-color:#BE352D}.vcard.s-high{border-right-color:#CF7726}.vcard.s-medium{border-right-color:#B9941E}.vcard.s-low{border-right-color:#B9941E}
.vc-head{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 16px;background:#F5F7F4;flex-wrap:wrap}
.vc-head h4{font-size:13px;font-family:'Tajawal'}
.vc-head .auth{font-size:10px;color:#566860}
.vc-body{padding:6px 16px 14px;display:flex;flex-direction:column;gap:6px;font-size:12px}
.vc-row{display:grid;grid-template-columns:80px 1fr;gap:10px}
.vc-row .k{color:#8A988F;font-weight:600}
.vc-row .fine{color:#BE352D;font-weight:600}
.vc-row .src{color:#0E6147;word-break:break-all;font-size:10px}
.ck-group{margin-bottom:14px;page-break-inside:avoid}
.ck-group h5{font-family:'Tajawal';font-weight:700;font-size:12px;color:#0E6147;margin-bottom:6px}
.ck-item{display:flex;align-items:center;gap:8px;padding:6px 10px;border:1px solid #ECF0EB;border-radius:7px;margin-bottom:5px;font-size:11px}
.ck-st{font-size:10px;font-weight:700;padding:2px 8px;border-radius:5px;margin-right:auto;flex:none}
.cs-ok{background:#E9F4ED;color:#178A57}.cs-fail{background:#FBEDEC;color:#BE352D}.cs-na{background:#ECF0EB;color:#8A988F}
.road{display:flex;flex-direction:column;gap:10px}
.road-step{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:flex-start;page-break-inside:avoid}
.road-when{font-family:'Tajawal';font-weight:800;font-size:11px;padding:4px 10px;border-radius:6px;white-space:nowrap;color:#fff}
.rw-now{background:#BE352D}.rw-30{background:#CF7726}.rw-90{background:#B9941E}.rw-mon{background:#178A57}
.road-items{font-size:12px;color:#0D1A15;display:flex;flex-direction:column;gap:4px}
.disc{background:#ECF0EB;border:1px solid #D6DED7;border-radius:8px;padding:14px 16px;font-size:10px;color:#566860;line-height:1.9}
.disc b{color:#0D1A15}
.refs{margin:0;padding-right:18px;display:flex;flex-direction:column;gap:8px;font-size:11px}
.refs li{display:flex;flex-direction:column;gap:2px}
.refs .src{color:#0E6147;word-break:break-all;font-size:9.5px}
.issuer{margin-top:18px;padding:12px 16px;background:#F5F7F4;border:1px solid #E2E8E1;border-radius:8px;display:flex;flex-wrap:wrap;gap:6px 10px;font-size:10.5px;color:#0D1A15;justify-content:center}
.issuer .sep{color:#C9A55E}
.gen-line{margin-top:14px;text-align:center;font-size:10px;color:#8A988F}
.empty-note{text-align:center;color:#566860;padding:24px;background:#E9F4ED;border-radius:8px;font-size:12px}
.foot{margin-top:22px;padding-top:10px;border-top:1px solid #ECF0EB;display:flex;justify-content:space-between;font-size:10px;color:#8A988F}
</style>
</head>
<body>
  <div class="cover">
    <div class="brand-line">
      ${SEAL_SVG}
      <div>
        <div class="bt">مُمتثِل <em>AI</em></div>
        <div class="bx">منصة تدقيق امتثال المنشآت — ARKANE AI</div>
      </div>
    </div>
    <h2>تقرير تدقيق الامتثال التنظيمي</h2>
    <div class="advisory">هذا التقرير أداة دعم قرار إرشادية، وليس شهادة رسمية ولا صادراً عن جهة حكومية.</div>
    <div class="rc-grid">
      <div><span class="k">المنشأة: </span>${esc(businessName)}</div>
      <div><span class="k">الكيان: </span>${esc(answers.entityType ?? "—")}</div>
      <div><span class="k">النشاط: </span>${esc(activity)}</div>
      <div><span class="k">المنطقة: </span>${esc(answers.region ?? "—")}</div>
      <div><span class="k">رقم التقرير: </span><span class="num">${esc(rid)}</span></div>
      <div><span class="k">تاريخ الإصدار: </span>${esc(today)}</div>
      <div><span class="k">أُرسل إلى: </span>${esc(sentTo)}</div>
    </div>
    <div class="rc-juris"><i>بلدي</i><i>قوى / مدد</i><i>سدايا</i><i>الغذاء والدواء</i><i>الزكاة والضريبة</i><i>الدفاع المدني</i></div>
  </div>

  <div class="body">
    <div class="rep-block">
      <div class="rb-title"><span class="bar"></span> الملخص التنفيذي</div>
      <div class="sum-grid">
        <div class="big-gauge">
          <svg viewBox="0 0 150 150" width="130" height="130">
            <circle cx="75" cy="75" r="66" fill="none" stroke="#E2E8E1" stroke-width="12"/>
            <circle cx="75" cy="75" r="66" fill="none" stroke="${col}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${off}" transform="rotate(-90 75 75)"/>
          </svg>
          <div class="gv"><b style="color:${col}" class="num">${score}</b><span>من ١٠٠</span></div>
        </div>
        <div class="sum-right">
          <div class="sev-row">
            <div class="sev-pill sp-crit"><span class="c"></span> حرجة <b class="num">${counts.critical}</b></div>
            <div class="sev-pill sp-high"><span class="c"></span> عالية <b class="num">${counts.high}</b></div>
            <div class="sev-pill sp-med"><span class="c"></span> متوسطة <b class="num">${medTotal}</b></div>
            <div class="sev-pill sp-pass"><span class="c"></span> مطابق <b class="num">${counts.compliant}</b></div>
          </div>
          <p style="font-size:12px;color:#566860">${esc(summary)}</p>
          ${exposure}
        </div>
      </div>
    </div>

    <div class="rep-block">
      <div class="rb-title"><span class="bar"></span> أبرز المخاطر المكتشفة</div>
      ${foundList}
    </div>

    <div class="rep-block">
      <div class="rb-title"><span class="bar"></span> تفاصيل المخالفات والإجراءات</div>
      ${vCards}
    </div>

    <div class="rep-block">
      <div class="rb-title"><span class="bar"></span> قائمة الفحص الذكية</div>
      ${ckHTML}
    </div>

    <div class="rep-block">
      <div class="rb-title"><span class="bar"></span> خطة التصحيح المرتّبة زمنياً</div>
      <div class="road">${roadHTML}</div>
    </div>

    <!-- الخاتمة بترتيب إلزامي: إخلاء المسؤولية ← المراجع ← جهة الإصدار ← سطر التوليد -->
    <div class="rep-block">
      <div class="rb-title"><span class="bar"></span> إخلاء المسؤولية</div>
      <div class="disc">هذا التقرير أداة دعم قرار <b>إرشادية</b> مبنية على البيانات المُدخلة، وليس استشارة قانونية ولا شهادة رسمية ولا صادراً عن جهة حكومية. تعكس نتائجه الأنظمة المتوفرة في تاريخ الإصدار، والأنظمة عُرضة للتعديل. <b>نطاقات الغرامات استرشادية</b> ويجب التحقق منها لدى الجهات المختصة. لا تضمن المنصة تفادي المخالفات أو اجتياز التفتيش. تُحذف بيانات تقريرك تلقائياً بعد 30 يوماً من إصداره.</div>
    </div>

    <div class="rep-block">
      <div class="rb-title"><span class="bar"></span> المراجع النظامية المستخدمة</div>
      ${refsHTML}
    </div>

    ${issuerFooterHtml()}
    <div class="gen-line">هذا التقرير مُولّد آلياً بتاريخ ${esc(today)} ويعكس الأنظمة المتاحة في هذا التاريخ فقط.</div>

    <div class="foot"><span>مُمتثِل AI — من ARKANE AI</span><span class="num">${esc(rid)}</span></div>
  </div>
</body>
</html>`;
}

/**
 * ملخص تنفيذي من صفحة واحدة — للمشاركة مع بنك أو مستثمر:
 * الدرجة + توزيع الخطورة + تاريخ الفحص فقط، دون أي تفاصيل مخالفات.
 */
export function buildSummaryHtml(rd: PdfReportData, reportId: string): string {
  const answers = rd.answers ?? {};
  const counts = rd.counts ?? { critical: 0, high: 0, medium: 0, compliant: 0 };
  const score = rd.score ?? 0;
  const col = gaugeColor(score);
  const circ = 2 * Math.PI * 80;
  const off = circ - (score / 100) * circ;
  const issueDate = new Date(rd.createdAt ?? Date.now());
  const today = fmtDate(issueDate);
  const rid = "MA-" + reportId.slice(0, 7).toUpperCase();
  const medTotal = (counts.medium || 0) + (counts.low || 0);
  const businessName = String(rd.businessName ?? answers.businessName ?? "—");
  const activity = ACTIVITY_LABEL[String(answers.activity)] ?? String(answers.activity ?? "—");

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
${FONTS_LINKS}
<style>
@page{size:A4;margin:0}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'IBM Plex Sans Arabic','Tajawal',system-ui,sans-serif;background:#fff;color:#0D1A15;line-height:1.7;font-size:13px}
.sheet{height:297mm;display:flex;flex-direction:column}
.head{background:#06130F;color:#E9F1EC;padding:36px 44px 28px;position:relative}
.brand-line{display:flex;align-items:center;gap:12px;margin-bottom:16px}
.brand-line .bt{font-family:'Tajawal';font-weight:900;font-size:26px;color:#fff}
.brand-line .bt em{font-style:normal;color:#E3C892}
.head h2{font-family:'Tajawal';font-size:18px;color:#fff;margin-bottom:6px}
.advisory{font-size:12.5px;font-weight:700;color:#E3C892;background:rgba(201,165,94,.1);border:1px solid rgba(201,165,94,.4);border-radius:10px;padding:8px 14px;margin-top:10px}
.body{flex:1;padding:34px 44px;display:flex;flex-direction:column;gap:26px}
.meta-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 24px;font-size:13px}
.meta-grid .k{color:#8A988F}
.gauge-wrap{display:flex;align-items:center;gap:30px;justify-content:center;padding:16px 0}
.big-gauge{width:190px;height:190px;position:relative;flex:none}
.big-gauge .gv{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.big-gauge .gv b{font-family:'Tajawal';font-weight:900;font-size:52px;line-height:1;display:block}
.big-gauge .gv span{font-size:12px;color:#566860}
.sev-col{display:flex;flex-direction:column;gap:10px}
.sev-pill{display:flex;align-items:center;gap:8px;padding:8px 14px;border-radius:10px;font-size:13px;font-weight:700;border:1px solid;min-width:170px;justify-content:space-between}
.sev-pill .c{width:10px;height:10px;border-radius:50%}
.sp-crit{background:#FBEDEC;border-color:#F0CFCD;color:#BE352D}.sp-crit .c{background:#BE352D}
.sp-high{background:#FCF2E7;border-color:#F1DBC1;color:#CF7726}.sp-high .c{background:#CF7726}
.sp-med{background:#FAF5E2;border-color:#EDE2B5;color:#B9941E}.sp-med .c{background:#B9941E}
.sp-pass{background:#E9F4ED;border-color:#C9E6D4;color:#178A57}.sp-pass .c{background:#178A57}
.disc{background:#ECF0EB;border:1px solid #D6DED7;border-radius:8px;padding:14px 16px;font-size:10px;color:#566860;line-height:1.9}
.issuer{margin-top:auto;padding:12px 16px;background:#F5F7F4;border:1px solid #E2E8E1;border-radius:8px;display:flex;flex-wrap:wrap;gap:6px 10px;font-size:10.5px;color:#0D1A15;justify-content:center}
.issuer .sep{color:#C9A55E}
.gen-line{text-align:center;font-size:10px;color:#8A988F}
.num{font-variant-numeric:tabular-nums;direction:ltr;unicode-bidi:isolate;display:inline-block}
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div class="brand-line">${SEAL_SVG}<div class="bt">مُمتثِل <em>AI</em></div></div>
      <h2>ملخص الامتثال التنفيذي</h2>
      <div class="advisory">هذا الملخص أداة دعم قرار إرشادية، وليس شهادة رسمية ولا صادراً عن جهة حكومية.</div>
    </div>
    <div class="body">
      <div class="meta-grid">
        <div><span class="k">المنشأة: </span>${esc(businessName)}</div>
        <div><span class="k">النشاط: </span>${esc(activity)}</div>
        <div><span class="k">رقم التقرير: </span><span class="num">${esc(rid)}</span></div>
        <div><span class="k">تاريخ الفحص: </span>${esc(today)}</div>
      </div>
      <div class="gauge-wrap">
        <div class="big-gauge">
          <svg viewBox="0 0 190 190" width="190" height="190">
            <circle cx="95" cy="95" r="80" fill="none" stroke="#E2E8E1" stroke-width="14"/>
            <circle cx="95" cy="95" r="80" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${off}" transform="rotate(-90 95 95)"/>
          </svg>
          <div class="gv"><b style="color:${col}" class="num">${score}</b><span>مؤشر الامتثال من ١٠٠</span></div>
        </div>
        <div class="sev-col">
          <div class="sev-pill sp-crit"><span><span class="c"></span> حرجة</span><b class="num">${counts.critical}</b></div>
          <div class="sev-pill sp-high"><span><span class="c"></span> عالية</span><b class="num">${counts.high}</b></div>
          <div class="sev-pill sp-med"><span><span class="c"></span> متوسطة</span><b class="num">${medTotal}</b></div>
          <div class="sev-pill sp-pass"><span><span class="c"></span> مطابق</span><b class="num">${counts.compliant}</b></div>
        </div>
      </div>
      <div class="disc">هذا الملخص صفحة تعريفية بنتيجة فحص الامتثال في التاريخ الموضح أعلاه، ولا يتضمن تفاصيل المخالفات أو المراجع — التقرير الكامل لدى المنشأة. أداة دعم قرار <b>إرشادية</b>، وليست استشارة قانونية ولا شهادة رسمية. تُحذف بيانات التقرير تلقائياً بعد 30 يوماً من إصداره.</div>
      ${issuerFooterHtml()}
      <div class="gen-line">هذا الملخص مُولّد آلياً بتاريخ ${esc(today)} ويعكس الأنظمة المتاحة في هذا التاريخ فقط.</div>
    </div>
  </div>
</body>
</html>`;
}

/* ─── التحويل إلى PDF عبر Chromium ─── */
export async function htmlToPdf(html: string): Promise<Buffer> {
  const chromium = (await import("@sparticuz/chromium")).default;
  const puppeteer = await import("puppeteer-core");

  const localCandidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
  ].filter(Boolean) as string[];

  let executablePath: string | null = null;
  let args: string[] = ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"];

  if (process.env.VERCEL) {
    chromium.setGraphicsMode = false; // لا حاجة لـ WebGL في توليد PDF — أخف وأقل أعطالاً
    executablePath = await chromium.executablePath();
    args = chromium.args;
  } else {
    const fs = await import("fs");
    executablePath = localCandidates.find((p) => {
      try { fs.accessSync(p); return true; } catch { return false; }
    }) ?? null;
    if (!executablePath) {
      // لا يوجد كروم محلي — جرّب حزمة sparticuz كحل أخير
      chromium.setGraphicsMode = false;
      executablePath = await chromium.executablePath();
      args = chromium.args;
    }
  }
  if (!executablePath) throw new Error("chromium executable not found");

  const browser = await puppeteer.launch({
    args,
    executablePath,
    headless: true,
  });

  try {
    const page = await browser.newPage();
    // load يكفي لتحميل CSS — networkidle0 قد يعلّق التوليد كاملاً لو بطأت الشبكة
    await page.setContent(html, { waitUntil: "load", timeout: 30000 });
    // انتظار الخطوط العربية بحد أقصى 15 ثانية — تأخرها لا يُسقط توليد الملف
    try {
      await Promise.race([
        page.evaluate(() => document.fonts.ready),
        new Promise((resolve) => setTimeout(resolve, 15000)),
      ]);
    } catch { /* اختياري */ }
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: 0, bottom: 0, left: 0, right: 0 },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
