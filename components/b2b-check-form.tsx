"use client";

/**
 * نموذج فحص المكاتب (B2B) — نسخة من check-form ترسل إلى /api/b2b/analyze.
 * لا يطلب بريداً (حساب المكتب هو المرجع) ولا يعرض وعد «مجاني» —
 * كل فحص يخصم رصيداً واحداً حتى لو كانت النتيجة سليمة 100%.
 * محرّك القواعد نفسه دون أي تعديل — تُرسل نفس الحقول.
 */

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CHECK_STEPS,
  CHECK_DEFAULTS,
  type CheckData,
} from "@/components/check-form";

const PROC_LOGS = [
  "فحص اشتراطات بلدي",
  "فحص أنظمة قوى والأجور",
  "فحص نظام حماية البيانات",
  "فحص اشتراطات الغذاء والدواء",
  "فحص الزكاة والضريبة",
  "فحص اشتراطات الدفاع المدني",
  "حساب مؤشر الامتثال",
];

// خطوات B2B = نفس خطوات الأفراد ما عدا خطوة البريد (حساب المكتب معروف)
const B2B_STEPS = CHECK_STEPS.filter((s) => s.id !== "contact");

export default function B2bCheckForm({
  officeName,
  creditsLeft,
}: {
  officeName: string;
  creditsLeft: number;
}) {
  const router = useRouter();
  const [data, setData] = useState<CheckData>({ ...CHECK_DEFAULTS } as CheckData);
  const [stepIdx, setStepIdx] = useState(0);
  const [phase, setPhase] = useState<"form" | "proc">("form");
  const [logsOn, setLogsOn] = useState(0);
  const [warn, setWarn] = useState("");
  const [error, setError] = useState("");

  const visibleSteps = useMemo(() => B2B_STEPS.filter((s) => s.show(data)), [data]);
  const step = visibleSteps[Math.min(stepIdx, visibleSteps.length - 1)];
  const isLast = stepIdx >= visibleSteps.length - 1;

  const set = (key: string, value: string | number) => setData((p) => ({ ...p, [key]: value }));
  const TOTAL = () => (Number(data.saudis) || 0) + (Number(data.nonSaudis) || 0);

  async function submit() {
    if (!data.activity || !data.locationType) { setWarn("يرجى اختيار النشاط ونوع الموقع للمتابعة."); return; }
    if (!String(data.businessName ?? "").trim()) { setWarn("يرجى إدخال اسم منشأة العميل."); return; }
    setWarn("");
    setPhase("proc");
    setLogsOn(0);
    const timers = PROC_LOGS.map((_, i) => setTimeout(() => setLogsOn(i + 1), 500 * (i + 1)));
    try {
      const payload = { ...data, totalEmployees: TOTAL() };
      const [res] = await Promise.all([
        fetch("/api/b2b/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }),
        new Promise((r) => setTimeout(r, 500 * PROC_LOGS.length + 400)),
      ]);
      const json = await res.json().catch(() => null) as any;
      if (!res.ok || !json) {
        if (res.status === 402) {
          router.push("/business?renew=1");
          return;
        }
        if (res.status === 401) {
          router.push("/business/login");
          return;
        }
        throw new Error(json?.error || "تعذّر إتمام الفحص الآن — حاول بعد قليل");
      }
      if (json.reportId && json.token) {
        router.push(`/report/${json.reportId}?token=${json.token}`);
        return;
      }
      throw new Error("تعذّر إصدار التقرير — لم يُخصم رصيد، حاول مجدداً");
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
          <div className="form-head">
            <h2>فحص جديد — {officeName}</h2>
            <p>تقرير امتثال كامل باسم مكتبك · الرصيد المتبقي: {creditsLeft}</p>
          </div>
          <div style={{ textAlign: "center" }}>
            <span className="free-pill bz-credit-pill">سيُخصم رصيد واحد عند إصدار التقرير — حتى لو كانت النتيجة سليمة</span>
          </div>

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
                      type="text"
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
              <button className="btn btn-primary" style={{ fontSize: "1.05rem", padding: "1rem" }} onClick={submit}>إصدار التقرير (−١ رصيد)</button>
            )}
          </div>
          <p className={`req-warn${warn ? " show" : ""}`}>{warn || "أكمل الحقول الإلزامية للمتابعة."}</p>
          <p className="privacy-note">تُحفظ تقارير عملائك طوال مدة اشتراكك وتُحذف تلقائياً بعد انتهائه.</p>
          {error && <div className="pw-error" role="alert">{error}</div>}
        </div>
      )}

      {phase === "proc" && (
        <div className="proc fade">
          <div className="proc-seal">
            <svg viewBox="0 0 130 130" fill="none"><circle cx="65" cy="65" r="58" stroke="#C9A55E" strokeWidth="2" strokeDasharray="4 6"/><circle cx="65" cy="65" r="46" stroke="#15A07C" strokeWidth="2"/></svg>
            <div className="ic">⚖︎</div>
          </div>
          <h2>جارٍ تحليل امتثال المنشأة…</h2>
          <div className="proc-log">
            {PROC_LOGS.map((l, i) => (
              <div key={l} className={`plog${logsOn > i ? " on" : ""}`}>
                {logsOn > i ? <span className="pk">✓</span> : <span className="spin-s"></span>} {l}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
