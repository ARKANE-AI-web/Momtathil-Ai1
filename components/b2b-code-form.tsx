"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/** نموذج رمز ٦ خانات مشترك — تفعيل البريد وتفعيل الأجهزة الجديدة */
export default function B2bCodeForm({
  email,
  endpoint,
  title,
  subtitle,
  nextUrl,
}: {
  email: string;
  endpoint: "/api/b2b/verify" | "/api/b2b/verify-device";
  title: string;
  subtitle: string;
  nextUrl: string;
}) {
  const router = useRouter();
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resent, setResent] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  function setDigit(i: number, v: string) {
    const clean = v.replace(/[^0-9]/g, "").slice(-1);
    setDigits((p) => { const n = [...p]; n[i] = clean; return n; });
    if (clean && i < 5) inputs.current[i + 1]?.focus();
  }

  function onKey(i: number, e: React.KeyboardEvent) {
    if (e.key === "Backspace" && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
  }

  function onPaste(e: React.ClipboardEvent) {
    const text = e.clipboardData.getData("text").replace(/[^0-9]/g, "").slice(0, 6);
    if (text.length === 6) {
      e.preventDefault();
      setDigits(text.split(""));
      inputs.current[5]?.focus();
    }
  }

  const code = digits.join("");

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (code.length !== 6 || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, action: "verify" }),
      });
      const json = (await res.json().catch(() => null)) as any;
      if (!res.ok) throw new Error(json?.error || "تعذّر التحقق — حاول مجدداً");
      router.push(nextUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
      setBusy(false);
    }
  }

  async function resend() {
    if (countdown > 0) return;
    setResent(false);
    setError("");
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, action: "resend" }),
    });
    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok) { setError(json?.error || "تعذّر الإرسال — حاول بعد قليل"); return; }
    setResent(true);
    setCountdown(60);
  }

  return (
    <div className="stage bz-stage">
      <div className="form-head"><h2>{title}</h2><p>{subtitle}</p></div>
      <p className="bz-sent">أرسلنا رمزاً من ٦ أرقام إلى <b dir="ltr">{email}</b> — صالح لمدة ١٥ دقيقة.</p>

      <form onSubmit={submit}>
        <div className="bz-code" dir="ltr" onPaste={onPaste}>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => { inputs.current[i] = el; }}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              value={d}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => onKey(i, e)}
              autoFocus={i === 0}
            />
          ))}
        </div>
        <button className="btn btn-primary" style={{ width: "100%", padding: "1rem" }} disabled={code.length !== 6 || busy}>
          {busy ? "جارٍ التحقق…" : "تأكيد"}
        </button>
      </form>

      {error && <div className="pw-error" role="alert">{error}</div>}
      {resent && <p className="resend-msg">أُرسل رمز جديد — الرمز السابق أصبح غير صالح.</p>}

      <p className="bz-note">
        لم يصلك الرمز؟{" "}
        {countdown > 0
          ? <>أعد الإرسال بعد <b className="num">{countdown}</b> ثانية</>
          : <button className="bz-link-btn" onClick={resend}>أعد إرسال الرمز</button>}
      </p>
      <p className="bz-note"><Link href="/business/login">عودة لتسجيل الدخول</Link></p>
    </div>
  );
}
