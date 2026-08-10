"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function ResetClient({ token }: { token: string }) {
  const router = useRouter();
  const [valid, setValid] = useState<"checking" | "yes" | "no">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) { setValid("no"); return; }
    fetch(`/api/b2b/reset?token=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setValid(j?.valid ? "yes" : "no"))
      .catch(() => setValid("no"));
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) { setError("كلمة المرور ٨ أحرف فأكثر"); return; }
    if (password !== confirm) { setError("كلمتا المرور غير متطابقتين"); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/b2b/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const json = (await res.json().catch(() => null)) as any;
      if (!res.ok) throw new Error(json?.error || "تعذّر التعيين — حاول مجدداً");
      router.push("/business/login?reset=1");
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
      </div>

      <div className="stage bz-stage">
        <div className="form-head"><h2>تعيين كلمة مرور جديدة</h2><p>تُنهى جميع جلساتك وأجهزتك الموثوقة بعد التغيير</p></div>

        {valid === "checking" && <div className="wait-box"><div className="spin-s"></div><p>جارٍ فحص الرابط…</p></div>}

        {valid === "no" && (
          <>
            <div className="pw-error" role="alert">الرابط منتهٍ أو مُستخدم — اطلب رابطاً جديداً.</div>
            <p className="bz-note"><Link href="/business/forgot">اطلب رابط استعادة جديداً</Link></p>
          </>
        )}

        {valid === "yes" && (
          <form onSubmit={submit}>
            <div className="fsec">
              <div className="grid2">
                <div className="field span"><label>كلمة المرور الجديدة (٨ أحرف فأكثر)</label><input dir="ltr" style={{ textAlign: "right" }} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} /></div>
                <div className="field span"><label>تأكيد كلمة المرور</label><input dir="ltr" style={{ textAlign: "right" }} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} /></div>
              </div>
            </div>
            <button className="btn btn-primary" style={{ width: "100%", padding: "1rem" }} disabled={busy}>
              {busy ? "جارٍ التعيين…" : "تعيين كلمة المرور"}
            </button>
            {error && <div className="pw-error" role="alert">{error}</div>}
          </form>
        )}
      </div>
    </>
  );
}
