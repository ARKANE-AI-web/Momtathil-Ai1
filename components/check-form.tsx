"use client";

/**
 * نموذج الفحص المشترك — يستخدمه /check و /recheck.
 * يطابق الحقول الـ44 الموثّقة في محرّك القواعد v3 مع منطق إظهار شرطي
 * مرآتي لدوال applies() — الحقل المخفي لا يؤثر في النتيجة إطلاقاً.
 */

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export type CheckData = Record<string, string | number>;

interface FieldDef {
  key: string;
  label: string;
  hint?: string;
  type: "select" | "number" | "text" | "email";
  options?: { value: string; label: string }[];
  show?: (d: CheckData) => boolean;
  placeholder?: string;
  span?: boolean;
}

interface StepDef {
  id: string;
  badge: string;
  title: string;
  show: (d: CheckData) => boolean;
  fields: FieldDef[];
}

const yn = [
  { value: "نعم", label: "نعم" },
  { value: "لا", label: "لا" },
];

/* ── بوابات الإظهار — مرآة applies() في المحرّك ── */
const PHYSICAL = (d: CheckData) => ["محل", "مكتب", "مستودع"].includes(String(d.locationType));
const NOT_ONLINE = (d: CheckData) => d.locationType !== "اونلاين";
const TOTAL = (d: CheckData) => (Number(d.saudis) || 0) + (Number(d.nonSaudis) || 0);
const IS_RESTAURANT = (d: CheckData) => d.activity === "مطعم";
const IS_RETAIL = (d: CheckData) => d.activity === "تجزئة";
const IS_SALON = (d: CheckData) => d.activity === "تجميل";
const FOOD_BUSINESS = (d: CheckData) => IS_RESTAURANT(d) || (IS_RETAIL(d) && NOT_ONLINE(d));
const HAS_STAFF = (d: CheckData) => TOTAL(d) >= 1;
const COLLECTS = (d: CheckData) => d.collectsData === "نعم";
const VAT = (d: CheckData) => d.vatRegistered === "نعم";

export const CHECK_STEPS: StepDef[] = [
  {
    id: "basics", badge: "القسم ١", title: "المنشأة والنشاط",
    show: () => true,
    fields: [
      { key: "businessName", label: "اسم المنشأة", type: "text", span: true, placeholder: "مثال: مطعم الديوان" },
      { key: "entityType", label: "الكيان القانوني", type: "select", options: [
        { value: "مؤسسة فردية", label: "مؤسسة فردية" },
        { value: "شركة ذات مسؤولية محدودة", label: "شركة ذات مسؤولية محدودة" },
        { value: "شركة", label: "شركة" },
      ]},
      { key: "region", label: "المنطقة", type: "select", options: [
        { value: "الرياض", label: "الرياض" }, { value: "مكة المكرمة", label: "مكة المكرمة" },
        { value: "المدينة المنورة", label: "المدينة المنورة" }, { value: "الشرقية", label: "الشرقية" },
        { value: "عسير", label: "عسير" }, { value: "القصيم", label: "القصيم" },
        { value: "أخرى", label: "أخرى" },
      ]},
      { key: "activity", label: "النشاط الرئيسي", type: "select", options: [
        { value: "تجزئة", label: "بيع بالتجزئة" },
        { value: "مطعم", label: "مطعم / كافيه" },
        { value: "تجميل", label: "صالون / تجميل" },
        { value: "خدمات", label: "مكتب خدمات" },
        { value: "مستودع", label: "مستودع / تخزين" },
        { value: "الكتروني", label: "تجارة إلكترونية" },
        { value: "اخرى", label: "أخرى" },
      ]},
      { key: "locationType", label: "نوع الموقع", hint: "— يحدّد الاشتراطات المنطبقة تلقائياً", type: "select", options: [
        { value: "محل", label: "محل تجاري" }, { value: "مكتب", label: "مكتب" },
        { value: "مستودع", label: "مستودع" }, { value: "منزلي", label: "عمل منزلي" },
        { value: "اونلاين", label: "أونلاين فقط" },
      ]},
      { key: "saudis", label: "عدد الموظفين السعوديين", type: "number" },
      { key: "nonSaudis", label: "عدد الموظفين غير السعوديين", type: "number" },
    ],
  },
  {
    id: "gates", badge: "القسم ٢", title: "نطاق الفحص",
    show: () => true,
    fields: [
      { key: "collectsData", label: "هل تجمع منشأتك بيانات عملاء؟", hint: "— أسماء، أرقام جوال، ولاء، متجر إلكتروني…", type: "select", span: true, options: [
        { value: "لا", label: "لا" }, { value: "نعم", label: "نعم" },
      ]},
      { key: "vatRegistered", label: "مسجّل في ضريبة القيمة المضافة؟", type: "select", span: true, options: [
        { value: "لا", label: "لا" }, { value: "نعم", label: "نعم" },
      ]},
    ],
  },
  {
    id: "baladi", badge: "بلدي", title: "التراخيص البلدية والتشغيل",
    show: NOT_ONLINE,
    fields: [
      { key: "license", label: "الرخصة البلدية", type: "select", options: [
        { value: "سارية", label: "سارية" }, { value: "منتهية", label: "منتهية" }, { value: "لا", label: "لا يوجد" },
      ]},
      { key: "baladiLicensing", label: "النشاط الممارس مطابق للمرخّص له وضمن حدوده؟", type: "select", options: yn },
      { key: "signage", label: "لوحة المحل", type: "select", show: PHYSICAL, options: [
        { value: "مرخصة", label: "مرخّصة" }, { value: "منتهية", label: "منتهية" }, { value: "لا", label: "لا يوجد" },
      ]},
      { key: "rentDocumented", label: "عقد الإيجار موثّق في «إيجار»", type: "select", show: PHYSICAL, options: [
        { value: "نعم", label: "نعم" }, { value: "لا", label: "لا" }, { value: "ملك", label: "العقار ملك" },
      ]},
      { key: "baladiOperational", label: "التشغيل النظامي مستوفى", hint: "— رمز QR معروض + أوقات عمل نظامية + دفع إلكتروني مفعّل + لا استخدام للرصيف دون تصريح + اللوحات الإعلانية مرخّصة", type: "select", span: true, show: PHYSICAL, options: yn },
      { key: "facilityHygiene", label: "النظافة العامة للمنشأة مستوفاة", hint: "— تنظيف وتعقيم دوري + تخلص نظامي من النفايات + مستلزمات نظافة + لا تسرب في الصرف", type: "select", span: true, options: yn },
      { key: "workerHealthCerts", label: "شهادات صحية سارية لجميع العاملين", type: "select", show: (d) => PHYSICAL(d) && HAS_STAFF(d), options: yn },
      { key: "tobaccoLicense", label: "ترخيص بيع التبغ", type: "select", show: (d) => IS_RETAIL(d) || IS_RESTAURANT(d), options: [
        { value: "لا ينطبق", label: "لا نبيع التبغ" }, { value: "نعم", label: "مرخّص" }, { value: "لا", label: "نبيع دون ترخيص" },
      ]},
      { key: "eventPermit", label: "تصريح الفعاليات العامة", type: "select", show: PHYSICAL, options: [
        { value: "لا ينطبق", label: "لا ننظّم فعاليات" }, { value: "نعم", label: "مصرّح" }, { value: "لا", label: "دون تصريح" },
      ]},
    ],
  },
  {
    id: "salon", badge: "الصالون", title: "اشتراطات نشاط التجميل",
    show: IS_SALON,
    fields: [
      { key: "salonLicensedProcedures", label: "الإجراءات مرخّصة نظامياً", hint: "— الإجراءات الطبية مرخّصة + لا تُصنع خلطات تجميلية داخل المنشأة دون ترخيص", type: "select", span: true, options: yn },
    ],
  },
  {
    id: "food", badge: "الغذاء", title: "الاشتراطات الغذائية",
    show: FOOD_BUSINESS,
    fields: [
      { key: "health", label: "الاشتراطات الصحية العامة مستوفاة", type: "select", show: (d) => IS_RESTAURANT(d) && NOT_ONLINE(d), options: yn },
      { key: "foodLicensingCompliant", label: "ترخيص المنشأة الغذائية سارٍ والمنتجات مسجّلة", type: "select", options: yn },
      { key: "foodLabelingCompliant", label: "بطاقات البيانات وتواريخ الصلاحية مطابقة", type: "select", show: NOT_ONLINE, options: yn },
      { key: "foodSafetyPractices", label: "ممارسات سلامة الغذاء مستوفاة", hint: "— مواد أولية سليمة + تعقيم/HACCP + إضافات مسموحة + منع المواد الغريبة + حاويات وأدوات قياس مطابقة", type: "select", span: true, show: IS_RESTAURANT, options: yn },
      { key: "healthRecordsAndCooperation", label: "سجل الرقابة الصحية محدَّث", hint: "— سجل رقابة صحية + التعاون مع المفتشين + إبلاغ الهيئة بأي تغيير", type: "select", span: true, options: yn },
    ],
  },
  {
    id: "civil", badge: "السلامة", title: "الدفاع المدني",
    show: PHYSICAL,
    fields: [
      { key: "civilDefense", label: "شهادة الدفاع المدني (السلامة)", type: "select", options: [
        { value: "سارية", label: "سارية" }, { value: "منتهية", label: "منتهية" }, { value: "لا", label: "لا يوجد" },
      ]},
      { key: "fireSafetyEquipment", label: "تجهيزات السلامة سليمة", hint: "— طفايات وإنذار ومخارج طوارئ سليمة + لا إشعال نار + إزالة المواد القابلة للاشتعال", type: "select", span: true, options: yn },
      { key: "evacuationDrills", label: "تدريبات إخلاء دورية", type: "select", show: (d) => TOTAL(d) >= 3, options: yn },
      { key: "warningSignage", label: "سياج ولوحات تحذيرية عند أعمال الحفر", type: "select", options: [
        { value: "لا ينطبق", label: "لا أعمال حفر" }, { value: "نعم", label: "مستوفاة" }, { value: "لا", label: "غير مستوفاة" },
      ]},
    ],
  },
  {
    id: "staff", badge: "قوى", title: "العمالة والأجور والسجلات",
    show: HAS_STAFF,
    fields: [
      { key: "gosi", label: "الاشتراك في التأمينات الاجتماعية", type: "select", options: yn },
      { key: "contracts", label: "توثيق العقود في قوى", type: "select", options: [
        { value: "الكل", label: "جميعها موثّقة" }, { value: "جزء", label: "جزئياً" }, { value: "لا", label: "غير موثّقة" },
      ]},
      { key: "wageProtection", label: "رفع ملف حماية الأجور شهرياً", type: "select", options: yn },
      { key: "workforceLegalStatus", label: "الوضع النظامي للعمالة", hint: "— رخص عمل سارية + لا عمالة في مهن مقصورة على السعوديين + لا عامل يعمل لدى الغير", type: "select", span: true, show: (d) => (Number(d.nonSaudis) || 0) >= 1, options: yn },
      { key: "laborRecordsCompliant", label: "السجلات العمالية نظامية", hint: "— سجلات بالعربية محفوظة بالمقر + بيانات قوى صحيحة + ملف مكتب العمل محدَّث + لائحة تنظيمية + ضوابط الإعلان", type: "select", span: true, options: yn },
      { key: "workerRightsCompliant", label: "حقوق العاملين مستوفاة", hint: "— نسخ العقود مُسلَّمة + الوثائق بحوزة العمال + أجور في موعدها + يوم راحة أسبوعي + لجنة تعديات سلوكية", type: "select", span: true, options: yn },
      { key: "maternityLeave", label: "إجازة الوضع للعاملات", type: "select", options: [
        { value: "لا ينطبق", label: "لا عاملات لدينا" }, { value: "نعم", label: "تُمنح نظامياً" }, { value: "لا", label: "لا تُمنح" },
      ]},
    ],
  },
  {
    id: "data", badge: "سدايا", title: "حماية البيانات الشخصية",
    show: COLLECTS,
    fields: [
      { key: "privacyPolicy", label: "سياسة خصوصية منشورة", type: "select", options: yn },
      { key: "consent", label: "آلية موافقة صريحة على جمع البيانات", type: "select", options: yn },
      { key: "dataGovernanceProcess", label: "حوكمة البيانات مستوفاة", hint: "— إجراء إبلاغ عن التسرب + سياسة إتلاف + سجل موافقات + التسجيل في بوابة سدايا + عدم نسخ وثائق الهوية", type: "select", span: true, options: yn },
      { key: "sensitiveData", label: "هل تجمع بيانات حساسة (صحية/مالية)؟", type: "select", options: [
        { value: "لا", label: "لا" }, { value: "نعم", label: "نعم" },
      ]},
      { key: "sensitiveSafeguards", label: "تدابير أمنية موثّقة للبيانات الحساسة", type: "select", show: (d) => d.sensitiveData === "نعم", options: yn },
      { key: "dpo", label: "تعيين مسؤول حماية بيانات (DPO)", type: "select", show: (d) => d.sensitiveData === "نعم", options: yn },
      { key: "crossBorder", label: "هل تُنقل البيانات خارج المملكة؟", hint: "— استضافة أو أنظمة سحابية أجنبية", type: "select", options: [
        { value: "لا", label: "لا" }, { value: "نعم", label: "نعم" },
      ]},
      { key: "crossBorderSafeguards", label: "ضمانات نظامية لنقل البيانات (تقييم أثر / آلية معتمدة)", type: "select", show: (d) => d.crossBorder === "نعم", options: yn },
    ],
  },
  {
    id: "tax", badge: "زاتكا", title: "الزكاة والضريبة",
    show: VAT,
    fields: [
      { key: "eInvoicing", label: "الفوترة الإلكترونية مطبّقة ومربوطة", type: "select", options: yn },
      { key: "taxObligationsOnTime", label: "الالتزامات في مواعيدها", hint: "— التسجيل والإقرارات والسداد ورفع الفواتير في مواعيدها", type: "select", span: true, options: yn },
      { key: "eInvoicingCompliant", label: "مواصفات الفوترة مستوفاة", hint: "— أرشفة 6 سنوات + رمز QR + لا فواتير ورقية", type: "select", span: true, options: yn },
    ],
  },
  {
    id: "contact", badge: "الأخير", title: "استلام التقرير",
    show: () => true,
    fields: [
      { key: "email", label: "بريدك الإلكتروني", hint: "— إلزامي: يُرسل إليه التقرير الكامل بعد الدفع", type: "email", span: true, placeholder: "name@example.com" },
    ],
  },
];

export const CHECK_DEFAULTS: CheckData = {
  businessName: "", entityType: "مؤسسة فردية", region: "الرياض",
  activity: "تجزئة", locationType: "محل", saudis: 0, nonSaudis: 0,
  collectsData: "لا", vatRegistered: "لا",
  license: "سارية", baladiLicensing: "نعم", signage: "مرخصة", rentDocumented: "نعم",
  baladiOperational: "نعم", facilityHygiene: "نعم", workerHealthCerts: "نعم",
  tobaccoLicense: "لا ينطبق", eventPermit: "لا ينطبق",
  salonLicensedProcedures: "نعم",
  health: "نعم", foodLicensingCompliant: "نعم", foodLabelingCompliant: "نعم",
  foodSafetyPractices: "نعم", healthRecordsAndCooperation: "نعم",
  civilDefense: "سارية", fireSafetyEquipment: "نعم", evacuationDrills: "نعم", warningSignage: "لا ينطبق",
  gosi: "نعم", contracts: "الكل", wageProtection: "نعم", workforceLegalStatus: "نعم",
  laborRecordsCompliant: "نعم", workerRightsCompliant: "نعم", maternityLeave: "لا ينطبق",
  privacyPolicy: "نعم", consent: "نعم", dataGovernanceProcess: "نعم",
  sensitiveData: "لا", sensitiveSafeguards: "نعم", dpo: "نعم",
  crossBorder: "لا", crossBorderSafeguards: "نعم",
  eInvoicing: "نعم", taxObligationsOnTime: "نعم", eInvoicingCompliant: "نعم",
  email: "",
};

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const PROC_LOGS = [
  "فحص اشتراطات بلدي",
  "فحص أنظمة قوى والأجور",
  "فحص نظام حماية البيانات",
  "فحص اشتراطات الغذاء والدواء",
  "فحص الزكاة والضريبة",
  "فحص اشتراطات الدفاع المدني",
  "حساب مؤشر الامتثال",
];

export interface AnalyzeTeaser {
  score: number;
  counts: Record<string, number>;
  violationsCount: number;
  /** الخطورة فقط — لا عناوين قبل الدفع */
  teaser: { severity: string }[];
}

const SEV_AR_FORM: Record<string, string> = { critical: "حرجة", high: "عالية", medium: "متوسطة", low: "منخفضة" };

export default function CheckForm({
  initialData,
  onSubmitted,
}: {
  initialData?: Partial<CheckData>;
  /** عند تمريرها تُستدعى بدل التحويل لصفحة التقرير (تستخدمها /recheck) */
  onSubmitted?: (json: AnalyzeTeaser & { reportId?: string; token?: string }) => void;
}) {
  const router = useRouter();
  const [data, setData] = useState<CheckData>({ ...CHECK_DEFAULTS, ...(initialData ?? {}) } as CheckData);
  const [stepIdx, setStepIdx] = useState(0);
  const [phase, setPhase] = useState<"form" | "proc" | "inline">("form");
  const [inlineResult, setInlineResult] = useState<AnalyzeTeaser | null>(null);
  const [logsOn, setLogsOn] = useState(0);
  const [warn, setWarn] = useState("");
  const [error, setError] = useState("");

  const visibleSteps = useMemo(() => CHECK_STEPS.filter((s) => s.show(data)), [data]);
  const step = visibleSteps[Math.min(stepIdx, visibleSteps.length - 1)];
  const isLast = stepIdx >= visibleSteps.length - 1;

  const set = (key: string, value: string | number) => setData((p) => ({ ...p, [key]: value }));

  async function submit() {
    if (!data.activity || !data.locationType) { setWarn("يرجى اختيار النشاط ونوع الموقع للمتابعة."); return; }
    if (!String(data.businessName ?? "").trim()) { setWarn("يرجى إدخال اسم المنشأة."); return; }
    const email = String(data.email ?? "").trim();
    if (!EMAIL_PATTERN.test(email)) { setWarn("البريد الإلكتروني إلزامي — أدخل بريداً صحيحاً ليصلك التقرير."); return; }
    setWarn("");
    setPhase("proc");
    setLogsOn(0);
    const timers = PROC_LOGS.map((_, i) => setTimeout(() => setLogsOn(i + 1), 500 * (i + 1)));
    try {
      const payload = { ...data, email, totalEmployees: TOTAL(data) };
      const [res] = await Promise.all([
        fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }),
        new Promise((r) => setTimeout(r, 500 * PROC_LOGS.length + 400)),
      ]);
      const json = await res.json().catch(() => null) as any;
      if (!res.ok || !json) throw new Error(json?.error || "تعذّر إتمام الفحص الآن — الخدمة قيد التجهيز، حاول بعد قليل");
      if (onSubmitted) {
        onSubmitted(json);
        return;
      }
      if (json.reportId && json.token) {
        router.push(`/report/${json.reportId}?token=${json.token}`);
        return;
      }
      // حفظ التقرير تعذّر — نعرض النتيجة المباشرة دون ربط (البند 12)
      setInlineResult(json as AnalyzeTeaser);
      setPhase("inline");
    } catch (e) {
      timers.forEach(clearTimeout);
      setPhase("form");
      setError(e instanceof Error ? e.message : "حدث خطأ غير متوقع — حاول مجدداً");
    }
  }

  return (
    <div className="stage">
      {phase === "form" && (
        <div className="fade">
          <div className="form-head"><h2>افحص منشأتك</h2><p>قوائم جاهزة — أقل من ثلاث دقائق</p></div>
          <div style={{ textAlign: "center" }}><span className="free-pill">✓ فحص مجاني — النتيجة تظهر فوراً دون دفع</span></div>

          <div className="flow">
            {visibleSteps.map((s, i) => (
              <i key={s.id} className={i < stepIdx ? "done" : i === stepIdx ? "act" : ""}></i>
            ))}
          </div>
          <div className="flow-lbl">الخطوة {stepIdx + 1} من {visibleSteps.length} — {step.title}</div>

          <div className="fsec">
            <div className="fsec-title"><span className="n">{step.badge}</span> {step.title}</div>
            <div className="grid2">
              {step.fields.filter((f) => !f.show || f.show(data)).map((f) => (
                <div className={`field${f.span ? " span" : ""}`} key={f.key}>
                  <label>{f.label}{f.hint && <span className="hint"> {f.hint}</span>}</label>
                  {f.type === "select" && (
                    <select value={String(data[f.key] ?? "")} onChange={(e) => set(f.key, e.target.value)}>
                      {f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  )}
                  {f.type === "number" && (
                    <input type="number" min={0} value={Number(data[f.key]) || 0} onChange={(e) => set(f.key, Math.max(0, parseInt(e.target.value || "0", 10) || 0))} />
                  )}
                  {(f.type === "text" || f.type === "email") && (
                    <input
                      type={f.type === "email" ? "text" : f.type}
                      inputMode={f.type === "email" ? "email" : undefined}
                      autoComplete={f.type === "email" ? "email" : undefined}
                      dir={f.type === "email" ? "ltr" : undefined}
                      style={f.type === "email" ? { textAlign: "right" } : undefined}
                      value={String(data[f.key] ?? "")}
                      placeholder={f.placeholder}
                      onChange={(e) => set(f.key, e.target.value)}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="form-nav">
            {stepIdx > 0 && (
              <button className="btn btn-line" onClick={() => setStepIdx((i) => Math.max(0, i - 1))}>السابق</button>
            )}
            {!isLast && (
              <button className="btn btn-primary" onClick={() => setStepIdx((i) => Math.min(visibleSteps.length - 1, i + 1))}>التالي</button>
            )}
            {isLast && (
              <button className="btn btn-primary" style={{ fontSize: "1.05rem", padding: "1rem" }} onClick={submit}>اعرض نتيجتي المجانية</button>
            )}
          </div>
          <p className={`req-warn${warn ? " show" : ""}`}>{warn || "أكمل الحقول الإلزامية للمتابعة."}</p>
          <p className="privacy-note">تُحذف بيانات تقريرك تلقائياً بعد 30 يوماً من إصداره.</p>
          {error && <div className="pw-error" role="alert">{error}</div>}
        </div>
      )}

      {phase === "proc" && (
        <div className="proc fade">
          <div className="proc-seal">
            <svg viewBox="0 0 130 130" fill="none"><circle cx="65" cy="65" r="58" stroke="#C9A55E" strokeWidth="2" strokeDasharray="4 6"/><circle cx="65" cy="65" r="46" stroke="#15A07C" strokeWidth="2"/></svg>
            <div className="ic">⚖︎</div>
          </div>
          <h2>جارٍ تحليل امتثال منشأتك…</h2>
          <div className="proc-log">
            {PROC_LOGS.map((l, i) => (
              <div key={l} className={`plog${logsOn > i ? " on" : ""}`}>
                {logsOn > i ? <span className="pk">✓</span> : <span className="spin-s"></span>} {l}
              </div>
            ))}
          </div>
        </div>
      )}

      {phase === "inline" && inlineResult && (
        <div className="fade inline-result">
          <div className="form-head"><h2>نتيجتك المباشرة</h2><p>تعذّر حفظ التقرير الآن — هذه نتيجتك الكاملة مجاناً</p></div>
          <div className="big-gauge"><span className="num">{inlineResult.score}</span><span className="cap">من 100</span></div>
          <div className="sev-row">
            <span className="sev-pill sev-critical">{inlineResult.counts.critical ?? 0} حرجة</span>
            <span className="sev-pill sev-high">{inlineResult.counts.high ?? 0} عالية</span>
            <span className="sev-pill sev-medium">{inlineResult.counts.medium ?? 0} متوسطة</span>
          </div>
          <div className="found">
            <div className="found-title">المخالفات المكتشفة ({inlineResult.violationsCount})</div>
            {inlineResult.teaser.map((t, i) => (
              <div key={i} className="found-item locked-item">
                <span className={`sev-dot sev-${t.severity}`}></span>
                <span className="lock-bar" aria-hidden="true"></span>
                <span className="lock-lbl">🔒 مخالفة {SEV_AR_FORM[t.severity] ?? t.severity} — التفاصيل في التقرير المدفوع</span>
              </div>
            ))}
          </div>
          <p className="privacy-note">هذه النتيجة لم تُحفظ — أعد الفحص لاحقاً للحصول على تقرير قابل للتحميل.</p>
        </div>
      )}
    </div>
  );
}
