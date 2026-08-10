"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function SignupClient({ preselectedPackage }: { preselectedPackage: string }) {
  const router = useRouter();
  const [f, setF] = useState({ email: "", password: "", officeName: "", brandName: "", contactName: "", phone: "", crNumber: "" });
  const [logo, setLogo] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  function pickLogo(file: File | null) {
    setLogo(file);
    setLogoPreview(file ? URL.createObjectURL(file) : "");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!EMAIL_PATTERN.test(f.email)) { setError("البريد الإلكتروني غير صحيح"); return; }
    if (f.password.length < 8) { setError("كلمة المرور ٨ أحرف فأكثر"); return; }
    setBusy(true);
    try {
      const form = new FormData();
      Object.entries(f).forEach(([k, v]) => form.set(k, v));
      if (logo) form.set("logo", logo);
      const res = await fetch("/api/b2b/signup", { method: "POST", body: form });
      const json = (await res.json().catch(() => null)) as any;
      if (!res.ok) throw new Error(json?.error || "تعذّر إنشاء الحساب — حاول مجدداً");
      const q = preselectedPackage ? `&package=${encodeURIComponent(preselectedPackage)}` : "";
      router.push(`/business/verify?email=${encodeURIComponent(f.email)}${q}`);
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
        <Link href="/business/login" className="app-close" style={{ textDecoration: "none", fontSize: ".85rem" }}>دخول</Link>
      </div>

      <div className="stage bz-stage">
        <div className="form-head"><h2>إنشاء حساب مكتب</h2><p>دقيقة واحدة — ثم رمز تفعيل على بريدك</p></div>

        <form onSubmit={submit}>
          <div className="fsec">
            <div className="fsec-title"><span className="n">١</span> بيانات المكتب</div>
            <div className="grid2">
              <div className="field"><label>اسم المكتب / الشركة</label><input value={f.officeName} onChange={(e) => set("officeName", e.target.value)} required placeholder="مثال: مكتب الأمانة للمحاسبة" /></div>
              <div className="field"><label>الاسم على التقارير (اختياري)</label><input value={f.brandName} onChange={(e) => set("brandName", e.target.value)} placeholder="يظهر أعلى تقارير عملائك" /></div>
              <div className="field"><label>اسم المسؤول</label><input value={f.contactName} onChange={(e) => set("contactName", e.target.value)} required /></div>
              <div className="field"><label>جوال المسؤول</label><input dir="ltr" style={{ textAlign: "right" }} inputMode="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} required placeholder="05xxxxxxxx" /></div>
              <div className="field"><label>السجل التجاري (اختياري)</label><input dir="ltr" style={{ textAlign: "right" }} inputMode="numeric" value={f.crNumber} onChange={(e) => set("crNumber", e.target.value)} placeholder="10 أرقام" /></div>
              <div className="field">
                <label>شعار المكتب (اختياري — PNG / JPG / SVG، حد أقصى ٢ م.ب)</label>
                <input type="file" accept="image/png,image/jpeg,image/svg+xml" onChange={(e) => pickLogo(e.target.files?.[0] ?? null)} />
              </div>
              {logoPreview && (
                <div className="field span bz-logo-preview">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logoPreview} alt="معاينة الشعار" />
                  <span>سيظهر أعلى كل تقرير تصدره لعملائك</span>
                </div>
              )}
            </div>
          </div>

          <div className="fsec">
            <div className="fsec-title"><span className="n">٢</span> الدخول</div>
            <div className="grid2">
              <div className="field"><label>البريد الإلكتروني</label><input dir="ltr" style={{ textAlign: "right" }} inputMode="email" autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} required placeholder="name@office.com" /></div>
              <div className="field"><label>كلمة المرور (٨ أحرف فأكثر)</label><input dir="ltr" style={{ textAlign: "right" }} type="password" autoComplete="new-password" value={f.password} onChange={(e) => set("password", e.target.value)} required minLength={8} /></div>
            </div>
          </div>

          <button className="btn btn-primary" style={{ width: "100%", padding: "1rem", fontSize: "1.05rem" }} disabled={busy}>
            {busy ? "جارٍ إنشاء الحساب…" : "إنشاء الحساب وإرسال رمز التفعيل"}
          </button>
          {error && <div className="pw-error" role="alert">{error}</div>}
        </form>

        <p className="bz-note">لديك حساب؟ <Link href="/business/login">سجّل دخولك</Link> · <Link href="/business">الباقات</Link></p>
      </div>
    </>
  );
}
