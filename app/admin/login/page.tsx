"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const json = (await res.json().catch(() => null)) as any;
      if (!res.ok) throw new Error(json?.error || "تعذّر تسجيل الدخول");
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
      setBusy(false);
    }
  }

  return (
    <div className="stage bz-stage" style={{ maxWidth: 420 }}>
      <div className="form-head"><h2>لوحة المالك</h2><p>أدخل كلمة المرور</p></div>
      <form onSubmit={submit}>
        <div className="fsec">
          <div className="field span"><label>كلمة المرور</label><input dir="ltr" style={{ textAlign: "right" }} type="password" value={passcode} onChange={(e) => setPasscode(e.target.value)} autoFocus required /></div>
        </div>
        <button className="btn btn-primary" style={{ width: "100%", padding: "1rem" }} disabled={busy}>
          {busy ? "جارٍ التحقق…" : "دخول"}
        </button>
        {error && <div className="pw-error" role="alert">{error}</div>}
      </form>
      <p className="bz-note"><Link href="/">عودة للموقع</Link></p>
    </div>
  );
}
