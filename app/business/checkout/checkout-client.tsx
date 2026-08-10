"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/** صفحة إنشاء عملية دفع الباقة — تستدعي الخادم ثم تحوّل لبوابة ميسّر */
export default function CheckoutClient({ packageId }: { packageId: string }) {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!packageId) { router.replace("/business"); return; }
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/b2b/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ package: packageId }),
        });
        const json = (await res.json().catch(() => null)) as any;
        if (!alive) return;
        if (res.status === 401) { router.replace(`/business/login`); return; }
        if (res.status === 403) { router.replace(`/business/login`); return; }
        if (!res.ok || !json?.url) throw new Error(json?.error || "تعذّر إنشاء عملية الدفع — حاول مجدداً");
        window.location.href = json.url as string;
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "حدث خطأ غير متوقع");
      }
    })();
    return () => { alive = false; };
  }, [packageId, router]);

  return (
    <div className="stage bz-stage">
      {error ? (
        <>
          <div className="pw-error" role="alert">{error}</div>
          <p className="bz-note"><Link href="/business">عودة للباقات</Link></p>
        </>
      ) : (
        <div className="wait-box"><div className="spin-s"></div><p>جارٍ تجهيز عملية الدفع الآمنة عبر ميسّر…</p></div>
      )}
    </div>
  );
}
