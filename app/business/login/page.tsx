"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function BusinessLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/b2b/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      const json = (await res.json().catch(() => null)) as any;
      if (res.ok && json?.ok) { router.push("/business/portal"); return; }
      if (json?.needsDevice) { router.push(`/business/verify-device?email=${encodeURIComponent(email.trim().toLowerCase())}`); return; }
      if (json?.needsVerify) { router.push(`/business/verify?email=${encodeURIComponent(email.trim().toLowerCase())}`); return; }
      throw new Error(json?.error || "تعذّر تسجيل الدخول — حاول مجدداً");
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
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
        <Link href="/business/signup" className="app-close" style={{ textDecoration: "none", fontSize: ".85rem" }}>حساب جديد</Link>
      </div>

      <div className="stage bz-stage">
        <div className="form-head"><h2>دخول المكاتب</h2><p>بوابتك ورصيدك وتقارير عملائك</p></div>

        <form onSubmit={submit}>
          <div className="fsec">
            <div className="grid2">
              <div className="field span"><label>البريد الإلكتروني</label><input dir="ltr" style={{ textAlign: "right" }} inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
              <div className="field span"><label>كلمة المرور</label><input dir="ltr" style={{ textAlign: "right" }} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
            </div>
          </div>
          <button className="btn btn-primary" style={{ width: "100%", padding: "1rem" }} disabled={busy}>
            {busy ? "جارٍ التحقق…" : "دخول"}
          </button>
          {error && <div className="pw-error" role="alert">{error}</div>}
        </form>

        <p className="bz-note"><Link href="/business/forgot">نسيت كلمة المرور؟</Link> · <Link href="/business">الباقات</Link></p>
      </div>
    </>
  );
}
