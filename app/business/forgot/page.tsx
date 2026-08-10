"use client";

import { useState } from "react";
import Link from "next/link";

export default function ForgotPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/b2b/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const json = (await res.json().catch(() => null)) as any;
      if (!res.ok && res.status !== 200) throw new Error(json?.error || "تعذّر الإرسال — حاول مجدداً");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="app-bar">
        <Link href="/" className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          مُمتثِل <span className="ai">AI</span>
        </Link>
      </div>

      <div className="stage bz-stage">
        <div className="form-head"><h2>استعادة كلمة المرور</h2><p>رابط إعادة تعيين يصل بريدك — صالح ٦٠ دقيقة</p></div>

        {done ? (
          <div className="bz-banner">إن كان البريد مسجّلاً لدينا فستصلك رسالة استعادة خلال دقائق — تحقق من صندوق الوارد والرسائل غير المرغوبة.</div>
        ) : (
          <form onSubmit={submit}>
            <div className="fsec">
              <div className="grid2">
                <div className="field span"><label>البريد الإلكتروني للحساب</label><input dir="ltr" style={{ textAlign: "right" }} inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
              </div>
            </div>
            <button className="btn btn-primary" style={{ width: "100%", padding: "1rem" }} disabled={busy}>
              {busy ? "جارٍ الإرسال…" : "أرسل رابط الاستعادة"}
            </button>
            {error && <div className="pw-error" role="alert">{error}</div>}
          </form>
        )}

        <p className="bz-note"><Link href="/business/login">عودة لتسجيل الدخول</Link></p>
      </div>
    </>
  );
}
