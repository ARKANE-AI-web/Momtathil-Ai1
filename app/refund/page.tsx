import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "سياسة الاسترجاع والاسترداد — مُمتثِل AI",
  description: "سياسة الاسترجاع والاسترداد لتقارير مُمتثِل AI وفق نظام التجارة الإلكترونية السعودي.",
};

export default function RefundPolicyPage() {
  return (
    <>
      <div className="app-bar">
        <div className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          مُمتثِل <span className="ai">AI</span>
        </div>
        <Link href="/" className="app-close" aria-label="إغلاق">✕</Link>
      </div>

      <main className="stage">
        <div className="report" style={{ background: "#fff", borderRadius: 14, border: "1px solid var(--green-line)", padding: "34px 30px", color: "var(--ink)" }}>
          <h1 style={{ fontFamily: "Tajawal", fontWeight: 900, fontSize: "1.6rem", marginBottom: 6 }}>سياسة الاسترجاع والاسترداد</h1>
          <p style={{ opacity: .7, fontSize: ".9rem", marginBottom: 26 }}>آخر تحديث: أغسطس 2026 — تُطبَّق هذه السياسة على جميع المشتريات عبر منصة مُمتثِل AI، وتُعرض للعميل قبل إتمام الدفع وفق نظام التجارة الإلكترونية ولائحته التنفيذية.</p>

          <section style={{ marginBottom: 24 }}>
            <h2 style={{ fontFamily: "Tajawal", fontWeight: 800, fontSize: "1.1rem", marginBottom: 8 }}>١. طبيعة الخدمة</h2>
            <p style={{ lineHeight: 2 }}>التقرير الكامل محتوى رقمي يُسلَّم فوراً بعد إتمام الدفع، ويُتاح للاطلاع مباشرة من صفحة التقرير وعبر رابط يُرسَل إلى بريدك الإلكتروني، مع إمكانية حفظه بصيغة PDF من متصفحك.</p>
          </section>

          <section style={{ marginBottom: 24 }}>
            <h2 style={{ fontFamily: "Tajawal", fontWeight: 800, fontSize: "1.1rem", marginBottom: 8 }}>٢. لا يُسترجع ولا يُسترد بعد فتح التقرير</h2>
            <p style={{ lineHeight: 2 }}>جميع المبيعات نهائية. <b>لا يمكن استرجاع التقرير أو استرداد قيمته بعد إتمام الدفع وفتح التقرير</b>؛ لكونه محتوى رقمياً يُسلَّم ويُطَّلع عليه فوراً، وهو مستثنى من حق الاسترجاع وفق اللائحة التنفيذية لنظام التجارة الإلكترونية. بإتمامك عملية الدفع فأنت تقرّ بعلمك بهذه السياسة وموافقتك عليها.</p>
          </section>

          <section style={{ marginBottom: 24 }}>
            <h2 style={{ fontFamily: "Tajawal", fontWeight: 800, fontSize: "1.1rem", marginBottom: 8 }}>٣. استثناء وحيد: عطل تقني من جهتنا</h2>
            <p style={{ lineHeight: 2 }}>إذا خُصم المبلغ ولم يصلك التقرير إطلاقاً بسبب عطل تقني من جهتنا، تواصل معنا خلال ٧ أيام من الدفع عبر واتساب <span className="num" dir="ltr">+966 56 583 3185</span> مع رقم مرجع عملية الدفع من ميسّر (Moyasar)، وسنُصدر تقريرك فوراً أو نعيد المبلغ كاملاً إلى نفس وسيلة الدفع خلال ٣ إلى ٧ أيام عمل.</p>
          </section>

          <section>
            <h2 style={{ fontFamily: "Tajawal", fontWeight: 800, fontSize: "1.1rem", marginBottom: 8 }}>٤. بيانات المتجر</h2>
            <p style={{ lineHeight: 2 }}>مؤسسة فيصل ناصر عسيري · سجل تجاري رقم <span className="num">7054904631</span> · موثّق في المركز السعودي للأعمال — شهادة توثيق التجارة الإلكترونية رقم <span className="num">0000314992</span>.</p>
          </section>
        </div>

        <div style={{ textAlign: "center", marginTop: 28 }}>
          <Link href="/" className="btn btn-line">العودة للصفحة الرئيسية</Link>
        </div>
      </main>
    </>
  );
}
