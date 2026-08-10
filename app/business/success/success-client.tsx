"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

/**
 * صفحة العودة من ميسّر — لا نثق بأي حالة من المتصفح:
 * نسأل الخادم (الذي يتحقق سيرفر↔ميسّر) حتى يتأكد الدفع أو نستنفد المحاولات.
 */
export default function SuccessClient({ checkoutId }: { checkoutId: string }) {
  const [state, setState] = useState<"polling" | "paid" | "timeout" | "error">(checkoutId ? "polling" : "error");
  const tries = useRef(0);

  useEffect(() => {
    if (!checkoutId) return;
    let alive = true;
    const timer = setInterval(async () => {
      tries.current += 1;
      try {
        const res = await fetch(`/api/b2b/checkout-status?id=${encodeURIComponent(checkoutId)}`, { cache: "no-store" });
        const json = (await res.json().catch(() => null)) as any;
        if (!alive) return;
        if (json?.status === "paid") { setState("paid"); clearInterval(timer); return; }
      } catch { /* نعيد المحاولة */ }
      if (tries.current >= 20) { setState("timeout"); clearInterval(timer); }
    }, 3000);
    return () => { alive = false; clearInterval(timer); };
  }, [checkoutId]);

  return (
    <div className="stage bz-stage">
      {state === "polling" && (
        <div className="wait-box"><div className="spin-s"></div><p>بانتظار تأكيد الدفع من بوابة ميسّر… تُفعّل باقتك تلقائياً فور التأكيد.</p></div>
      )}
      {state === "paid" && (
        <>
          <div className="form-head"><h2>✓ تم تفعيل باقتك</h2><p>أُضيف رصيدك وأُرسل تأكيد إلى بريدك</p></div>
          <Link className="btn btn-primary" style={{ width: "100%", padding: "1rem", textAlign: "center" }} href="/business/portal">افتح بوابتي</Link>
        </>
      )}
      {state === "timeout" && (
        <>
          <div className="bz-banner">لم يصلنا تأكيد الدفع بعد — إن خُصم المبلغ ستُفعّل باقتك تلقائياً خلال دقائق، وستصلك رسالة تأكيد.</div>
          <p className="bz-note"><Link href="/business/portal">تحقق من بوابتي</Link></p>
        </>
      )}
      {state === "error" && (
        <>
          <div className="pw-error" role="alert">رابط غير مكتمل — توجه لبوابتك للتحقق من حالة اشتراكك.</div>
          <p className="bz-note"><Link href="/business/portal">بوابتي</Link></p>
        </>
      )}
    </div>
  );
}
