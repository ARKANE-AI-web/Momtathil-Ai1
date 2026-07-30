"use client";

import { useState } from "react";
import Link from "next/link";
import { EMAIL_PATTERN } from "@/components/check-form";

interface BusinessItem {
  id: string;
  business_name: string;
  activity: string;
  latestScore: number | null;
  latestCreatedAt: string | null;
}

function scoreColor(s: number | null): string {
  if (s === null) return "var(--ink-3, #566860)";
  return s >= 80 ? "var(--pass)" : s >= 55 ? "var(--med)" : s >= 35 ? "var(--high)" : "var(--crit)";
}

export default function DashboardPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [businesses, setBusinesses] = useState<BusinessItem[] | null>(null);

  async function load() {
    const e = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(e)) {
      setError("أدخل البريد الإلكتروني المستخدم في الفحص بصيغة صحيحة");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?contact=${encodeURIComponent(e)}`);
      const json = await res.json().catch(() => null) as any;
      if (!res.ok || !json) throw new Error(json?.error || "تعذّر جلب المنشآت — حاول بعد قليل");
      setBusinesses(json.businesses ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="app-bar">
        <div className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          مُمتثِل <span className="ai">AI</span>
        </div>
        <Link href="/" className="app-close" aria-label="إغلاق">✕</Link>
      </div>

      <div className="stage">
        <div className="fade">
          <div className="form-head"><h2>لوحة منشآتك</h2><p>أدخل بريدك المستخدم في الفحص لعرض منشآتك وأحدث درجاتها</p></div>

          <div className="fsec">
            <div className="grid2">
              <div className="field span">
                <label>البريد الإلكتروني</label>
                <input
                  type="text"
                  inputMode="email"
                  autoComplete="email"
                  dir="ltr"
                  style={{ textAlign: "right" }}
                  value={email}
                  placeholder="name@example.com"
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && load()}
                />
              </div>
            </div>
          </div>
          <div className="form-nav">
            <button className="btn btn-primary" onClick={load} disabled={loading}>
              {loading ? "جارٍ الجلب…" : "اعرض منشآتي"}
            </button>
          </div>
          {error && <div className="pw-error" role="alert">{error}</div>}

          {businesses !== null && (
            <div className="biz-list">
              {businesses.length === 0 && (
                <div className="found">
                  <div className="found-title">لا توجد منشآت مسجّلة بهذا البريد</div>
                  <div style={{ padding: "12px", fontSize: "0.9rem", color: "var(--ink-3, #566860)" }}>
                    تأكد من استخدام البريد نفسه الذي أدخلته في نموذج الفحص.
                  </div>
                </div>
              )}
              {businesses.map((b) => (
                <div className="biz-card" key={b.id}>
                  <div className="biz-info">
                    <div className="biz-name">{b.business_name}</div>
                    <div className="biz-meta">
                      {b.activity}
                      {b.latestCreatedAt && ` · آخر فحص: ${new Date(b.latestCreatedAt).toLocaleDateString("ar-SA")}`}
                    </div>
                  </div>
                  <div className="biz-score" style={{ color: scoreColor(b.latestScore) }}>
                    {b.latestScore ?? "—"}
                  </div>
                  <Link href="/recheck" className="btn btn-line biz-recheck">أعد الفحص</Link>
                </div>
              ))}
              {businesses.length > 0 && (
                <p className="privacy-note">لعرض تقرير سابق أو مقارنته، استخدم صفحة إعادة الفحص مع معرّف التقرير ورمز الوصول اللذين وصلاك عند إصداره.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
