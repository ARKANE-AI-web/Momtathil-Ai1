import Link from "next/link";

const TICKS = Array.from({ length: 60 }, (_, i) => i * 6);

export default function LandingPage() {
  const authNumber = process.env.BUSINESS_AUTH_NUMBER?.trim() || "0000314992";
  const crNumber = process.env.BUSINESS_REGISTRATION_NUMBER?.trim() || "7054904631";

  return (
    <>
      {/* شريط التوثيق العلوي */}
      <div className="verify-strip"><div className="verify-strip-in">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l7 4v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V7l7-4z" stroke="#C9A55E" strokeWidth="1.6" strokeLinejoin="round"/><path d="M9 12l2 2 4-4" stroke="#15A07C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
        <span>متجر موثّق لدى المركز السعودي للأعمال · رقم التوثيق <b className="num">{authNumber}</b> · س.ت <b className="num">{crNumber}</b></span>
      </div></div>

      {/* NAV */}
      <nav className="nav"><div className="nav-in">
        <div className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><circle cx="20" cy="20" r="13" stroke="#15A07C" strokeWidth="1.5" strokeDasharray="3 2"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          <span>مُمتثِل <span className="ai">AI</span></span>
        </div>
        <div className="nav-links"><a href="#how">كيف يعمل</a><a href="#coverage">التغطية</a><a href="#pricing">الأسعار</a><a href="#faq">الأسئلة</a></div>
        <Link className="btn btn-brass btn-sm" href="/check">افحص مجاناً</Link>
      </div></nav>

      {/* HERO — لوحة القياس */}
      <header className="l-hero">
        <div className="l-hero-grid">
          <div className="l-hero-copy">
            <span className="hero-eyebrow"><span className="dot"></span> تدقيق امتثال آلي • بلدي · قوى · حماية البيانات</span>
            <h1>قبل أن يطرق المفتّش بابك،<br /><span className="hl">اعرف أين ثغرات منشأتك</span></h1>
            <p className="hero-sub">افحص توافق منشأتك مع أنظمة بلدي وقوى وحماية البيانات، واحصل على مؤشر امتثالك <b>فوراً ومجاناً</b> — دون دفع ودون تسجيل.</p>
            <div className="free-line">✓ الفحص وعرض مؤشرك مجاناً بالكامل · تدفع فقط لفتح التقرير الكامل</div>
            <div className="hero-cta">
              <Link className="btn btn-primary" href="/check">افحص منشأتي الآن</Link>
              <a className="btn btn-ghost" href="#how">كيف يعمل؟</a>
            </div>
            <div className="hero-trust"><span><span className="dot"></span> تشفير AES-256</span><span><span className="dot"></span> متوافق مع PDPL</span><span><span className="dot"></span> نتيجة خلال دقيقتين</span></div>
          </div>

          <div className="l-hero-visual">
            <div className="dial" role="img" aria-label="مؤشر امتثال توضيحي: 74 من 100">
              <svg className="dial-svg" viewBox="0 0 380 380" fill="none" aria-hidden="true">
                {/* تدريج القياس */}
                {TICKS.map((deg) => (
                  <line
                    key={deg}
                    x1="190" y1="18" x2="190" y2={deg % 30 === 0 ? "34" : "27"}
                    stroke={deg % 30 === 0 ? "#C9A55E" : "#1B4537"}
                    strokeWidth={deg % 30 === 0 ? "2" : "1.2"}
                    transform={`rotate(${deg} 190 190)`}
                  />
                ))}
                <circle className="dial-spin" cx="190" cy="190" r="166" stroke="#C9A55E" strokeWidth="1" strokeDasharray="2 7" opacity=".55"/>
                <circle cx="190" cy="190" r="148" stroke="#1B4537" strokeWidth="20"/>
                <circle cx="190" cy="190" r="148" stroke="#15A07C" strokeWidth="20" strokeLinecap="round" strokeDasharray="930" strokeDashoffset="242" transform="rotate(-90 190 190)"/>
                <circle cx="190" cy="190" r="120" stroke="#C9A55E" strokeWidth="1" strokeDasharray="4 5" opacity=".45"/>
              </svg>
              <div className="dial-core">
                <div className="dial-check">
                  <svg viewBox="0 0 40 40" fill="none"><path d="M10 21l7 7 14-16" stroke="#E3C892" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </div>
                <div className="dial-score"><span className="num">74</span><sub>/100</sub></div>
                <div className="dial-label">مؤشر الامتثال</div>
                <div className="dial-tag">٣ مخالفات حرجة مكتشفة</div>
              </div>
              <div className="dial-juris"><i>بلدي</i><i>قوى</i><i>سدايا</i></div>
            </div>
          </div>
        </div>
        <div className="l-hero-ghost" aria-hidden="true">٧٤</div>
      </header>

      {/* شريط الفهرس — proof */}
      <div className="l-index"><div className="l-index-in">
        <div className="l-idx"><b className="num">+1,800</b><span>منشأة تم فحصها</span></div>
        <div className="l-idx"><b className="num">6</b><span>جهات تنظيمية مغطّاة</span></div>
        <div className="l-idx"><b>&lt; دقيقتين</b><span>لإصدار المؤشر</span></div>
        <div className="l-idx"><b className="num">4.8/5</b><span>تقييم المستخدمين</span></div>
      </div></div>

      {/* PROBLEM — أعلام الدلائل */}
      <section className="l-prob">
        <div className="wrap">
          <span className="l-tab">٠١</span>
          <p className="prob-line">معظم أصحاب المنشآت لا يكتشفون المخالفة إلا بعد وصول الغرامة. والسؤال ليس هل لديك ثغرات — <b>بل كم واحدة وأنت لا تدري.</b></p>
          <div className="l-flags">
            <span className="l-flag">لوحة محل غير مرخّصة</span><span className="l-flag">نسبة توطين خارج النطاق</span><span className="l-flag">عقد إيجار غير موثّق</span><span className="l-flag">سياسة خصوصية ناقصة</span><span className="l-flag">دفاع مدني منتهٍ</span><span className="l-flag">عقود غير موثّقة</span><span className="l-flag">فوترة إلكترونية غير مطبّقة</span>
          </div>
        </div>
      </section>

      {/* HOW — مسطرة القياس */}
      <section className="sec" id="how">
        <div className="wrap">
          <span className="l-tab l-tab-light">٠٢</span>
          <div className="sec-head"><span className="eyebrow">آلية العمل</span><h2>من القلق إلى الوضوح في ثلاث خطوات</h2><p>ابدأ بالفحص المجاني — لا تدفع إلا حين تقرّر فتح التفاصيل.</p></div>
          <div className="l-ruler">
            <div className="l-rstep rev">
              <div className="l-rstep-n">01</div>
              <div className="l-rstep-body"><h3>افحص مجاناً</h3><p>معلومات منشأتك في أقل من ثلاث دقائق عبر قوائم جاهزة، ثم يظهر مؤشر امتثالك فوراً.</p></div>
            </div>
            <div className="l-rstep rev">
              <div className="l-rstep-n">02</div>
              <div className="l-rstep-body"><h3>شاهد نتيجتك</h3><p>مؤشرك وعدد الثغرات وتقدير الغرامات — كلها تظهر لك مجاناً قبل أي دفع.</p></div>
            </div>
            <div className="l-rstep rev">
              <div className="l-rstep-n">03</div>
              <div className="l-rstep-body"><h3>افتح التقرير الكامل</h3><p>تفاصيل كل مخالفة، مرجعها النظامي، وخطة التصحيح، مع PDF جاهز — عند الدفع.</p></div>
            </div>
          </div>
        </div>
      </section>

      {/* ROI — الميزان */}
      <section className="l-balance-sec">
        <div className="wrap">
          <span className="l-tab">٠٣</span>
          <div className="sec-head center"><span className="eyebrow">لماذا الآن</span><h2>غرامة واحدة أغلى من التقرير بكثير</h2></div>
          <div className="l-balance">
            <div className="l-plate l-plate-bad rev">
              <div className="lbl">مخالفة دفاع مدني واحدة</div>
              <div className="big"><span className="num">10,000</span>+</div>
              <small>ريال — عدا احتمال الإغلاق</small>
            </div>
            <div className="l-pivot" aria-hidden="true"><span>مقابل</span></div>
            <div className="l-plate l-plate-good rev">
              <div className="lbl">تقريرك الكامل</div>
              <div className="big"><span className="num">199</span></div>
              <small>ريال — يكشف كل ثغراتك</small>
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS — قسائم مقيدة */}
      <section className="sec">
        <div className="wrap">
          <span className="l-tab l-tab-light">٠٤</span>
          <div className="sec-head"><span className="eyebrow">تجارب</span><h2>أصحاب منشآت اكتشفوا ثغراتهم مبكراً</h2></div>
          <div className="l-slips">
            <div className="l-slip rev"><div className="stars">★★★★★</div><p>«طلع عندي ٤ ثغرات ما كنت أدري عنها، منها اللوحة والتأمينات. صلّحتها قبل ما يوصلني أي إنذار.»</p><div className="who"><span className="av">م</span><div><b>محمد الشهري</b><span>محل تجزئة · أبها</span></div></div></div>
            <div className="l-slip rev"><div className="stars">★★★★★</div><p>«وفّر عليّ زيارة استشاري كاملة. المؤشر واضح والخطة عملية خطوة بخطوة.»</p><div className="who"><span className="av">ن</span><div><b>نوف القحطاني</b><span>صالون تجميل · الرياض</span></div></div></div>
            <div className="l-slip rev"><div className="stars">★★★★★</div><p>«فحصت مطعمي وطلع فيه اشتراطات صحية ناقصة. التقرير جاني خلال دقائق فعلاً.»</p><div className="who"><span className="av">ع</span><div><b>عبدالله الغامدي</b><span>مطعم · خميس مشيط</span></div></div></div>
          </div>
        </div>
      </section>

      {/* COVERAGE — سجل الجهات */}
      <section className="sec sec-soft" id="coverage">
        <div className="wrap">
          <span className="l-tab l-tab-light">٠٥</span>
          <div className="sec-head"><span className="eyebrow">نطاق التغطية</span><h2>ست جهات، فحص واحد</h2></div>
          <div className="l-ledger">
            <div className="l-row rev"><div className="l-row-ix">٠١</div><div className="l-row-head"><div className="auth">أمانة / بلدي</div><h3>الرخص والموقع</h3></div><ul><li>الرخصة البلدية واشتراطات النشاط</li><li>ترخيص لوحة المحل</li><li>شهادة الدفاع المدني</li><li>توثيق عقد الإيجار</li><li>الاشتراطات الصحية</li></ul></div>
            <div className="l-row rev"><div className="l-row-ix">٠٢</div><div className="l-row-head"><div className="auth">قوى / مدد</div><h3>العمالة والأجور</h3></div><ul><li>نسبة التوطين والنطاق</li><li>توثيق العقود</li><li>الاشتراك في التأمينات</li><li>حماية الأجور</li><li>صحة التأشيرات</li></ul></div>
            <div className="l-row rev"><div className="l-row-ix">٠٣</div><div className="l-row-head"><div className="auth">سدايا / حماية البيانات</div><h3>الخصوصية والبيانات</h3></div><ul><li>سياسة الخصوصية</li><li>آلية الموافقة</li><li>تأمين البيانات الحساسة</li><li>نقل البيانات خارج المملكة</li><li>مسؤول حماية البيانات</li></ul></div>
            <div className="l-row rev"><div className="l-row-ix">٠٤</div><div className="l-row-head"><div className="auth">الغذاء والدواء / SFDA</div><h3>المنشآت الغذائية</h3></div><ul><li>ترخيص المنشأة الغذائية</li><li>بطاقات البيانات والباركود</li><li>سلامة المواد الأولية</li><li>النظافة والتعقيم</li><li>سجل الرقابة الصحية</li></ul></div>
            <div className="l-row rev"><div className="l-row-ix">٠٥</div><div className="l-row-head"><div className="auth">زاتكا</div><h3>الزكاة والضريبة</h3></div><ul><li>الفوترة الإلكترونية</li><li>الربط مع الهيئة</li><li>مشاركة الفواتير بوقتها</li><li>الاحتفاظ بالسجلات</li></ul></div>
            <div className="l-row rev"><div className="l-row-ix">٠٦</div><div className="l-row-head"><div className="auth">الدفاع المدني</div><h3>السلامة</h3></div><ul><li>ترخيص السلامة</li><li>أنظمة الإنذار والإطفاء</li><li>مخارج الطوارئ</li><li>تدريبات الإخلاء</li><li>تجديد الشهادة</li></ul></div>
          </div>
        </div>
      </section>

      {/* TRUST — لماذا تثق بهذا التقرير؟ */}
      <section className="l-trustsec" id="trust">
        <div className="wrap">
          <span className="l-tab">٠٦</span>
          <div className="sec-head"><span className="eyebrow" style={{ color: "var(--brass-soft)" }}>التحقق والاستقلالية</span><h2>لماذا تثق بهذا التقرير؟</h2></div>
          <div className="l-tps">
            <div className="l-tp rev">
              <div className="l-tp-mark"><svg viewBox="0 0 24 24" fill="none"><path d="M9 12h6M9 16h6M9 8h.01M13 8h2M7 4h10a1 1 0 011 1v14a1 1 0 01-1 1H7a1 1 0 01-1-1V5a1 1 0 011-1z" stroke="#C9A55E" strokeWidth="1.6" strokeLinecap="round"/></svg></div>
              <h3>كل مخالفة بمرجعها النظامي</h3>
              <p>كل مخالفة في تقريرك مرفقة برقم المادة النظامية ورابط المصدر الرسمي — لا حكم بلا سند.</p>
            </div>
            <div className="l-tp rev">
              <div className="l-tp-mark"><svg viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="6" stroke="#C9A55E" strokeWidth="1.6"/><path d="M20 20l-4.5-4.5" stroke="#C9A55E" strokeWidth="1.6" strokeLinecap="round"/></svg></div>
              <h3>تحقّق بنفسك</h3>
              <p>يمكنك مطابقة كل نتيجة مع المرجع الرسمي مباشرة قبل اتخاذ أي قرار — الشفافية جزء من المنتج.</p>
            </div>
            <div className="l-tp rev">
              <div className="l-tp-mark"><svg viewBox="0 0 24 24" fill="none"><path d="M12 3l7 4v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V7l7-4z" stroke="#C9A55E" strokeWidth="1.6" strokeLinejoin="round"/><path d="M9 12l2 2 4-4" stroke="#C9A55E" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
              <h3>منصة مستقلة</h3>
              <p>مُمتثِل AI منصة استشارية مستقلة، وليست جهة حكومية ولا تابعة لأي جهة تنظيمية.</p>
            </div>
          </div>
          <div className="l-auth-badge rev">
            <div className="l-ab-frame">
              <svg className="l-ab-seal" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5" strokeDasharray="3 3"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
              <div>
                <div className="l-ab-title">موثّق في المركز السعودي للأعمال</div>
                <div className="l-ab-num">رقم التوثيق: <span className="num">{authNumber}</span> · السجل التجاري: <span className="num">{crNumber}</span></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PRICING — قسائم الخدمة */}
      <section className="sec" id="pricing">
        <div className="wrap">
          <span className="l-tab l-tab-light">٠٧</span>
          <div className="sec-head"><span className="eyebrow">الأسعار</span><h2>الفحص مجاني. تدفع فقط لفتح التقرير الكامل</h2></div>
          <div className="l-vouchers">
            <div className="l-voucher feat rev"><h3>التقرير الكامل</h3><p className="desc">افتح تفاصيل مخالفاتك وخطة التصحيح.</p><div className="amt"><span className="num">199</span> <small>ريال</small></div><div className="per">لكل تقرير</div><ul><li><span className="ck">✓</span> فتح كامل التفاصيل والمراجع</li><li><span className="ck">✓</span> خطة تصحيح مرتّبة زمنياً</li><li><span className="ck">✓</span> ملف PDF جاهز</li></ul><Link className="btn btn-primary btn-block" href="/check">ابدأ بالفحص المجاني</Link></div>
            <div className="l-voucher rev"><h3>فحص + إعادة تدقيق</h3><p className="desc">تقرير كامل، ثم إعادة فحص بعد التصحيح.</p><div className="amt"><span className="num">349</span> <small>ريال</small></div><div className="per">لكل منشأة</div><ul><li><span className="ck">✓</span> كل ما في التقرير الكامل</li><li><span className="ck">✓</span> إعادة تدقيق بعد التصحيح</li><li><span className="ck">✓</span> مقارنة قبل/بعد</li></ul><Link className="btn btn-line btn-block" href="/check">ابدأ بالفحص المجاني</Link></div>
            <div className="l-voucher rev"><h3>المراقبة السنوية</h3><p className="desc">تدقيق دوري وتنبيهات تغيّر الأنظمة.</p><div className="amt">من <span className="num">2,400</span> <small>ريال</small></div><div className="per">سنوياً</div><ul><li><span className="ck">✓</span> أربعة تقارير سنوياً</li><li><span className="ck">✓</span> تنبيهات تغيّر الأنظمة</li><li><span className="ck">✓</span> أولوية في الدعم</li></ul><Link className="btn btn-line btn-block" href="/check">ابدأ بالفحص المجاني</Link></div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="sec sec-soft" id="faq">
        <div className="wrap">
          <span className="l-tab l-tab-light">٠٨</span>
          <div className="sec-head"><span className="eyebrow">الأسئلة الشائعة</span><h2>قبل أن تبدأ</h2></div>
          <div className="faq">
            <details className="qa"><summary>هل الفحص فعلاً مجاني؟</summary><p>نعم. تملأ النموذج وتشاهد مؤشر امتثالك وعدد الثغرات وأسماءها دون أي دفع. تدفع فقط إن قرّرت فتح تفاصيل المخالفات وخطة التصحيح.</p></details>
            <details className="qa"><summary>هل التقرير بديل عن الاستشارة القانونية؟</summary><p>لا. التقرير أداة دعم قرار إرشادية لاكتشاف الثغرات بسرعة، ولا يُغني عن مراجعة جهة مختصة مرخّصة أو الجهات الحكومية قبل اتخاذ أي إجراء.</p></details>
            <details className="qa"><summary>ما مدى دقة الغرامات؟</summary><p>النطاقات استرشادية مبنية على الاشتراطات المتوفرة في تاريخ الإصدار، والأنظمة عُرضة للتعديل، لذا يجب التحقق من القيم النهائية لدى الجهة المختصة.</p></details>
            <details className="qa"><summary>هل بياناتي محفوظة؟</summary><p>لا تُحفظ بيانات التحليل بعد إصدار تقريرك إلا بالقدر اللازم نظاماً، وتُعالَج وفق نظام حماية البيانات الشخصية.</p></details>
          </div>
        </div>
      </section>

      {/* FINAL — الختم */}
      <section className="l-final">
        <div className="l-final-seal" aria-hidden="true">
          <svg viewBox="0 0 200 200" fill="none"><circle cx="100" cy="100" r="92" stroke="#C9A55E" strokeWidth="1.5" strokeDasharray="3 5" opacity=".5"/><circle cx="100" cy="100" r="74" stroke="#15A07C" strokeWidth="2" opacity=".6"/><path d="M72 102l18 18 38-42" stroke="#E3C892" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </div>
        <div className="wrap">
          <h2>اكتشف ثغراتك <span className="hl">قبل</span> أن تكتشفها الغرامة</h2>
          <p>الفحص مجاني ويستغرق أقل من ثلاث دقائق.</p>
          <Link className="btn btn-brass" href="/check" style={{ fontSize: "1.1rem", padding: "1rem 2rem" }}>افحص منشأتي مجاناً</Link>
        </div>
      </section>

      <footer className="foot"><div className="foot-in">
        <div className="brand" style={{ fontSize: "1rem" }}>مُمتثِل <span className="ai">AI</span> — من <b style={{ color: "var(--brass-soft)", fontWeight: 700 }}>ARKANE&nbsp;AI</b></div>
        <div>الشروط · سياسة الخصوصية · واتساب: <span className="num" dir="ltr">+966 56 583 3185</span></div>
        <div className="foot-legal">مؤسسة فيصل ناصر عسيري · سجل تجاري <span className="num">{crNumber}</span> · موثّق في المركز السعودي للأعمال — شهادة توثيق التجارة الإلكترونية رقم <span className="num">{authNumber}</span></div>
      </div></footer>

      <a className="wa-btn" href="https://wa.me/966565833185" target="_blank" aria-label="تواصل واتساب">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.2-1.7-.9-2-1s-.5-.2-.7.1-.8 1-.9 1.2-.3.2-.6.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.6-2c-.2-.3 0-.5.1-.6l.5-.5.3-.5v-.5L8.5 7c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3A2.9 2.9 0 0 0 5.8 9c0 1.3.9 2.5 1 2.7s1.9 2.9 4.6 4c1.7.7 2.3.8 3.1.7.5-.1 1.7-.7 1.9-1.4s.2-1.2.2-1.4-.3-.2-.6-.3M12 2a10 10 0 0 0-8.5 15.3L2 22l4.8-1.3A10 10 0 1 0 12 2"/></svg>
      </a>
    </>
  );
}
