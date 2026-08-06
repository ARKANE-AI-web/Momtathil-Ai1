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
          <p style={{ opacity: .7, fontSize: ".9rem", marginBottom: 26 }}>آخر تحديث: أغسطس 2026 — تُطبَّق هذه السياسة على جميع المشتريات عبر منصة مُمتثِل AI، وفق نظام التجارة الإلكترونية ولائحته التنفيذية في المملكة العربية السعودية.</p>

          <section style={{ marginBottom: 24 }}>
            <h2 style={{ fontFamily: "Tajawal", fontWeight: 800, fontSize: "1.1rem", marginBottom: 8 }}>١. طبيعة الخدمة</h2>
            <p style={{ lineHeight: 2 }}>التقرير الكامل محتوى رقمي يُسلَّم فوراً بعد إتمام الدفع، ويُتاح للاطلاع مباشرة من صفحة التقرير وعبر رابط يُرسَل إلى بريدك الإلكتروني، مع إمكانية حفظه بصيغة PDF من متصفحك.</p>
          </section>

          <section style={{ marginBottom: 24 }}>
            <h2 style={{ fontFamily: "Tajawal", fontWeight: 800, fontSize: "1.1rem", marginBottom: 8 }}>٢. حق الاسترداد خلال ٧ أيام</h2>
            <p style={{ lineHeight: 2 }}>يحق لك طلب استرداد كامل المبلغ خلال <b>٧ أيام</b> من تاريخ الدفع في أي من الحالات التالية:</p>
            <ul style={{ lineHeight: 2.2, paddingInlineStart: 22 }}>
              <li>تعذّر إصدار التقرير أو الوصول إليه بسبب عطل تقني من جهتنا ولم يُحَل خلال ٤٨ ساعة من إبلاغنا.</li>
              <li>وصول تقرير ناقص المحتوى أو غير قابل للعرض.</li>
              <li>خصم المبلغ دون إتمام عملية الدفع بنجاح (ازدواج أو خطأ في الخصم).</li>
            </ul>
          </section>

          <section style={{ marginBottom: 24 }}>
            <h2 style={{ fontFamily: "Tajawal", fontWeight: 800, fontSize: "1.1rem", marginBottom: 8 }}>٣. استثناء المحتوى الرقمي</h2>
            <p style={{ lineHeight: 2 }}>التقارير التي تم إصدارها بنجاح والوصول إليها وفتحها تُعدّ محتوى رقمياً مستهلكاً، ولا يشملها حق الاسترجاع أو الاسترداد وفق ما تنص عليه اللائحة التنفيذية لنظام التجارة الإلكترونية بشأن المحتوى الرقمي الذي يتم تسليمه والاطلاع عليه فوراً. بإتمامك عملية الدفع فأنت تقرّ بعلمك بهذه السياسة.</p>
          </section>

          <section style={{ marginBottom: 24 }}>
            <h2 style={{ fontFamily: "Tajawal", fontWeight: 800, fontSize: "1.1rem", marginBottom: 8 }}>٤. طريقة تقديم الطلب</h2>
            <p style={{ lineHeight: 2 }}>لتقديم طلب استرداد، تواصل معنا عبر واتساب على الرقم <span className="num" dir="ltr">+966 56 583 3185</span> مع ذكر البريد الإلكتروني المستخدم في الشراء ورقم مرجع عملية الدفع من ميسّر (Moyasar). نراجع الطلبات خلال يومي عمل.</p>
          </section>

          <section style={{ marginBottom: 24 }}>
            <h2 style={{ fontFamily: "Tajawal", fontWeight: 800, fontSize: "1.1rem", marginBottom: 8 }}>٥. آلية إرجاع المبلغ</h2>
            <p style={{ lineHeight: 2 }}>عند قبول الطلب، يُعاد المبلغ كاملاً عبر ميسّر إلى نفس البطاقة أو وسيلة الدفع المستخدمة، ويصل خلال <b>٣ إلى ٧ أيام عمل</b> بحسب جهة إصدار البطاقة.</p>
          </section>

          <section>
            <h2 style={{ fontFamily: "Tajawal", fontWeight: 800, fontSize: "1.1rem", marginBottom: 8 }}>٦. بيانات المتجر</h2>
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
