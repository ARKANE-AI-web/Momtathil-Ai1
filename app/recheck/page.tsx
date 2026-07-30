"use client";

import { useState } from "react";
import Link from "next/link";
import CheckForm, { CheckData, AnalyzeTeaser } from "@/components/check-form";

interface OldReport {
  reportId: string;
  token: string;
  score: number;
  counts: Record<string, number>;
  teaser: { severity: string; title: string }[];
  answers: CheckData;
}

const SEV_AR: Record<string, string> = { critical: "حرجة", high: "عالية", medium: "متوسطة", low: "منخفضة" };

export default function RecheckPage() {
  const [rid, setRid] = useState("");
  const [tok, setTok] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [oldReport, setOldReport] = useState<OldReport | null>(null);
  const [newResult, setNewResult] = useState<(AnalyzeTeaser & { reportId?: string; token?: string }) | null>(null);

  async function loadOld() {
    if (!rid.trim() || !tok.trim()) {
      setError("أدخل معرّف التقرير ورمز الوصول معاً");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/report/${encodeURIComponent(rid.trim())}?token=${encodeURIComponent(tok.trim())}`);
      const json = await res.json().catch(() => null) as any;
      if (!res.ok || !json) throw new Error(json?.error || "تعذّر جلب التقرير — تحقق من المعرّف والرمز");
      if (!json.answers || !Object.keys(json.answers).length) throw new Error("لا توجد إجابات محفوظة لهذا التقرير");
      setOldReport({
        reportId: json.reportId,
        token: tok.trim(),
        score: json.score ?? 0,
        counts: json.counts ?? {},
        teaser: json.teaser ?? [],
        answers: json.answers,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }

  const fixed = oldReport && newResult
    ? oldReport.teaser.filter((t) => !newResult.teaser.some((n) => n.title === t.title))
    : [];

  return (
    <>
      <div className="app-bar">
        <div className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          مُمتثِل <span className="ai">AI</span>
        </div>
        <Link href="/" className="app-close" aria-label="إغلاق">✕</Link>
      </div>

      {!oldReport && !newResult && (
        <div className="stage">
          <div className="fade">
            <div className="form-head"><h2>إعادة الفحص والمقارنة</h2><p>أدخل معرّف تقريرك السابق ورمز وصوله — سنعبّئ إجاباتك القديمة وتعدّل ما تحتاج</p></div>
            <div className="fsec">
              <div className="grid2">
                <div className="field span">
                  <label>معرّف التقرير</label>
                  <input type="text" value={rid} placeholder="مثال: 3f8a…" onChange={(e) => setRid(e.target.value)} dir="ltr" />
                </div>
                <div className="field span">
                  <label>رمز الوصول</label>
                  <input type="text" value={tok} placeholder="الرمز الذي ظهر مع رابط تقريرك" onChange={(e) => setTok(e.target.value)} dir="ltr" />
                </div>
              </div>
            </div>
            <div className="form-nav">
              <button className="btn btn-primary" onClick={loadOld} disabled={loading}>
                {loading ? "جارٍ الجلب…" : "عبّئ إجاباتي السابقة"}
              </button>
            </div>
            {error && <div className="pw-error" role="alert">{error}</div>}
            <p className="privacy-note">معرّف التقرير ورمزه في الرابط الذي ظهر لك بعد الفحص، وفي البريد المُرسل بعد الدفع.</p>
          </div>
        </div>
      )}

      {oldReport && !newResult && (
        <CheckForm
          initialData={oldReport.answers}
          onSubmitted={(json) => setNewResult(json)}
        />
      )}

      {oldReport && newResult && (
        <div className="stage">
          <div className="fade">
            <div className="form-head"><h2>مقارنة قبل / بعد</h2><p>نتيجة فحصك الجديد مقابل التقرير السابق</p></div>

            <div className="cmp-grid">
              <div className="cmp-box cmp-old">
                <div className="cmp-cap">الفحص السابق</div>
                <div className="cmp-score">{oldReport.score}</div>
                <div className="cmp-count">{oldReport.teaser.length} مخالفة</div>
              </div>
              <div className="cmp-arrow">←</div>
              <div className="cmp-box cmp-new">
                <div className="cmp-cap">الفحص الجديد</div>
                <div className="cmp-score">{newResult.score}</div>
                <div className="cmp-count">{newResult.violationsCount} مخالفة</div>
              </div>
            </div>

            <div className="cmp-delta">
              {newResult.score > oldReport.score && <span className="delta-up">▲ تحسّن المؤشر بمقدار {newResult.score - oldReport.score} نقطة</span>}
              {newResult.score < oldReport.score && <span className="delta-down">▼ تراجع المؤشر بمقدار {oldReport.score - newResult.score} نقطة</span>}
              {newResult.score === oldReport.score && <span>المؤشر ثابت دون تغيير</span>}
              <span className="delta-fixed">✓ أُصلحت {fixed.length} مخالفة منذ الفحص السابق</span>
            </div>

            {fixed.length > 0 && (
              <div className="found cmp-fixed">
                <div className="found-title">مخالفات أُصلحت ✓</div>
                {fixed.map((t, i) => (
                  <div key={i} className="found-item"><span className={`sev-dot sev-${t.severity}`}></span>{t.title}<span className="fixed-tag">أُصلحت</span></div>
                ))}
              </div>
            )}

            <div className="found">
              <div className="found-title">المخالفات المتبقية ({newResult.violationsCount})</div>
              {newResult.teaser.map((t, i) => (
                <div key={i} className="found-item">
                  <span className={`sev-dot sev-${t.severity}`}></span>{t.title}
                  <span className="sev-mini">{SEV_AR[t.severity] ?? t.severity}</span>
                </div>
              ))}
              {newResult.teaser.length === 0 && <div className="found-item">✓ لا مخالفات متبقية — امتثال كامل في النطاق المفحوص</div>}
            </div>

            <div className="form-nav">
              {newResult.reportId && newResult.token && (
                <Link className="btn btn-primary" href={`/report/${newResult.reportId}?token=${newResult.token}`}>
                  افتح التقرير الجديد
                </Link>
              )}
              <button className="btn btn-line" onClick={() => { setOldReport(null); setNewResult(null); setRid(""); setTok(""); }}>
                مقارنة تقرير آخر
              </button>
            </div>
            <p className="privacy-note">هذه النتيجة أداة دعم قرار إرشادية — تُحذف بيانات تقريرك تلقائياً بعد 30 يوماً من إصداره.</p>
          </div>
        </div>
      )}
    </>
  );
}
