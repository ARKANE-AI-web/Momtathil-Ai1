"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/**
 * صفحة باقات المكاتب والشركات — الأسعار المعروضة هنا تعريفية فقط؛
 * السعر الفعلي يُفرض من الخادم عند إنشاء عملية الدفع إطلاقاً.
 * لا عبارات «كان/خصم/عدّاد» — يُعرض «ما يعادل قيمتها بالسعر الفردي 199 ر.س».
 */
const PACKAGES = [
  { id: "starter", name: "الباقة الأولى", credits: 20, priceSar: 1900, perReportSar: 95, individualValueSar: 3980 },
  { id: "growth", name: "النمو", credits: 50, priceSar: 3950, perReportSar: 79, individualValueSar: 9950, popular: true },
  { id: "pro", name: "الاحترافية", credits: 150, priceSar: 8900, perReportSar: 59, individualValueSar: 29850 },
];

export default function PackagesClient({ renew }: { renew: boolean }) {
  const router = useRouter();
  const [me, setMe] = useState<"loading" | "guest" | "member">("loading");

  useEffect(() => {
    fetch("/api/b2b/me", { cache: "no-store" })
      .then((r) => setMe(r.ok ? "member" : "guest"))
      .catch(() => setMe("guest"));
  }, []);

  function choose(pkg: string) {
    if (me === "member") router.push(`/business/checkout?package=${pkg}`);
    else router.push(`/business/signup?package=${pkg}`);
  }

  return (
    <>
      <div className="app-bar">
        <Link href="/" className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          مُمتثِل <span className="ai">AI</span>
        </Link>
        <Link href="/business/login" className="app-close" style={{ textDecoration: "none", fontSize: ".85rem" }}>دخول المكاتب</Link>
      </div>

      <div className="stage bz-stage">
        <div className="form-head">
          <h2>حسابات المكاتب والشركات</h2>
          <p>تقارير امتثال باسم مكتبك وشعارك — لعملائك، من بوابتك</p>
        </div>

        {renew && <div className="bz-banner">انتهى رصيدك أو اشتراكك — اختر باقة للتجديد والمتابعة فوراً.</div>}

        <div className="bz-perks">
          <span>✓ تقرير كامل بشعار مكتبك</span>
          <span>✓ عدّاد رصيد واضح</span>
          <span>✓ حفظ التقارير طوال الاشتراك</span>
          <span>✓ بوابة خاصة بعملائك</span>
        </div>

        <div className="bz-grid">
          {PACKAGES.map((p) => (
            <div key={p.id} className={`bz-card${p.popular ? " bz-pop" : ""}`}>
              {p.popular && <div className="bz-flag">الأكثر اختياراً</div>}
              <div className="bz-pkg-name">{p.name}</div>
              <div className="bz-pkg-credits"><b className="num">{p.credits}</b> تقريراً</div>
              <div className="bz-pkg-price"><span className="num">{p.priceSar.toLocaleString("en-US")}</span> ر.س</div>
              <div className="bz-pkg-per">التقرير بـ <b className="num">{p.perReportSar}</b> ر.س فقط</div>
              <div className="bz-pkg-val">قيمتها بالسعر الفردي (199 ر.س للتقرير): <span className="num">{p.individualValueSar.toLocaleString("en-US")}</span> ر.س</div>
              <ul className="bz-pkg-list">
                <li>صلاحية سنة كاملة</li>
                <li>شعار مكتبك على كل تقرير</li>
                <li>طباعة PDF لكل تقرير</li>
                <li>كل فحص يخصم رصيداً — حتى النتائج السليمة</li>
              </ul>
              <button className="btn btn-primary" style={{ width: "100%" }} onClick={() => choose(p.id)}>
                {me === "loading" ? "جارٍ التحقق…" : "اختر هذه الباقة"}
              </button>
            </div>
          ))}
        </div>

        <p className="bz-note">
          جديد هنا؟ <Link href="/business/signup">أنشئ حساب مكتبك</Link> · لديك حساب؟ <Link href="/business/login">سجّل دخولك</Link>
          {me === "member" && <> · <Link href="/business/portal">بوابتي</Link></>}
        </p>
        <p className="privacy-note">دفع آمن عبر ميسّر · محتوى رقمي — <b>لا يُسترجع بعد فتح التقرير</b> — <Link href="/refund" target="_blank" style={{ color: "inherit", textDecoration: "underline" }}>سياسة الاسترجاع</Link></p>
      </div>
    </>
  );
}
