import Link from "next/link";

export const metadata = { title: "سياسة الخصوصية — مُمتثِل AI" };

export default function PrivacyPage() {
  return (
    <>
      <div className="app-bar">
        <Link href="/" className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          مُمتثِل <span className="ai">AI</span>
        </Link>
        <Link href="/" className="app-close" aria-label="إغلاق">✕</Link>
      </div>

      <div className="stage bz-stage legal-doc">
        <div className="form-head"><h2>سياسة الخصوصية</h2><p>آخر تحديث: أغسطس 2026</p></div>

        <div className="fsec">
          <div className="fsec-title"><span className="n">١</span> من نحن</div>
          <p>مُمتثِل AI منصة سعودية لتدقيق امتثال المنشآت، تُشغَّل بواسطة <b>مؤسسة فيصل ناصر عسيري</b> (سجل تجاري 7054904631، شهادة توثيق التجارة الإلكترونية 0000314992). تُعالَج جميع البيانات وفق نظام حماية البيانات الشخصية السعودي ولائحته التنفيذية.</p>
        </div>

        <div className="fsec">
          <div className="fsec-title"><span className="n">٢</span> ما نجمعه</div>
          <p>إجابات نموذج الفحص عن منشأتك، بريدك الإلكتروني (لإرسال التقرير)، وبيانات الدفع عبر بوابة ميسّر (لا نطّلع على أرقام البطاقات إطلاقاً). لحسابات المكاتب: اسم المكتب والمسؤول والجوال والسجل التجاري الاختياري والشعار.</p>
        </div>

        <div className="fsec">
          <div className="fsec-title"><span className="n">٣</span> مدد الاحتفاظ بالبيانات</div>
          <p>نلتزم بمبدأ الحد الأدنى من البيانات، وتُحذف البيانات تلقائياً وفق الجدول التالي:</p>
          <ul className="legal-list">
            <li><b>تقارير الأفراد وبيانات فحوصهم:</b> تُحذف تلقائياً بعد <b>30 يوماً</b> من إصدار التقرير — احتفظ بنسخة PDF.</li>
            <li><b>تقارير المكاتب والشركات:</b> تُحفظ <b>طوال مدة الاشتراك</b> وتُحذف تلقائياً بعد انتهائه وفترة سماح قصيرة.</li>
            <li><b>سجلات الفواتير والمدفوعات:</b> تُحفظ <b>6 سنوات</b> التزاماً بمتطلبات هيئة الزكاة والضريبة والجمارك (زاتكا) للفوترة الإلكترونية.</li>
            <li><b>رموز التفعيل والجلسات المنتهية:</b> تُحذف تلقائياً فور انتهاء صلاحيتها.</li>
          </ul>
        </div>

        <div className="fsec">
          <div className="fsec-title"><span className="n">٤</span> مشاركة البيانات</div>
          <p>لا نبيع بياناتك ولا نشاركها مع أي طرف ثالث لأغراض تسويقية. تُعالَج المدفوعات عبر ميسّر، وتُرسَل الرسائل عبر Resend — لكلٍّ منهما سياسة خصوصية خاصة به.</p>
        </div>

        <div className="fsec">
          <div className="fsec-title"><span className="n">٥</span> حقوقك</div>
          <p>يحق لك طلب الاطلاع على بياناتك أو تصحيحها أو حذفها (قبل موعد الحذف التلقائي) بالتواصل معنا عبر واتساب <span dir="ltr">+966 56 583 3185</span>. قد تخضع بعض الطلبات لالتزامات الاحتفاظ النظامية الموضحة أعلاه.</p>
        </div>

        <p className="bz-note"><Link href="/">الرئيسية</Link> · <Link href="/refund">سياسة الاسترجاع</Link></p>
      </div>
    </>
  );
}
