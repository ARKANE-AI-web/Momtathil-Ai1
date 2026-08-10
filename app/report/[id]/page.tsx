"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";

interface TeaserViolation { severity: string }
interface ViolationFull {
  id: string; authority: string; title: string; severity: string;
  displayedFine: string; reference: string; sourceUrl: string;
  remediation: string; when: string;
}
interface ChecklistItem { authority: string; item: string; status: "ok" | "fail" | "na" }
interface Counts { critical: number; high: number; medium: number; low?: number; compliant: number }

interface TeaserResponse {
  payment_status: string;
  reportId: string;
  score: number;
  counts: Counts;
  violationsCount: number;
  teaser: TeaserViolation[];
  meta: { entityType?: string; activity?: string; region?: string; businessName?: string; contact?: string; createdAt?: string };
  price_sar: number;
}
interface ReportBrand { name: string; hasLogo: boolean; userId: string }
interface PaidResponse extends TeaserResponse {
  violations: ViolationFull[];
  checklist: ChecklistItem[];
  applicable: number;
  compliant: number;
  /** علامة المكتب البيضاء — تُرجَع مع التقرير المدفوع فقط */
  brand?: ReportBrand | null;
}

const SEV_AR: Record<string, string> = { critical: "حرجة", high: "عالية", medium: "متوسطة", low: "منخفضة" };
const AUTH_ORDER = ["بلدي", "قوى", "حماية البيانات", "الغذاء والدواء", "الزكاة والضريبة", "الدفاع المدني"];
const ST_MAP: Record<string, [string, string]> = { ok: ["cs-ok", "مطابق"], fail: ["cs-fail", "غير مطابق"], na: ["cs-na", "لا ينطبق"] };

function gaugeColor(s: number) { return s >= 80 ? "#178A57" : s >= 55 ? "#B9941E" : s >= 35 ? "#CF7726" : "#BE352D"; }

function Gauge({ score }: { score: number }) {
  const col = gaugeColor(score);
  const circ = 2 * Math.PI * 66;
  const off = circ - (score / 100) * circ;
  return (
    <div className="big-gauge">
      <svg viewBox="0 0 150 150">
        <circle cx="75" cy="75" r="66" fill="none" stroke="#E2E8E1" strokeWidth="12" />
        <circle cx="75" cy="75" r="66" fill="none" stroke={col} strokeWidth="12" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={off} transform="rotate(-90 75 75)" />
      </svg>
      <div className="gv"><b style={{ color: col }} className="num">{score}</b><span>من ١٠٠</span></div>
    </div>
  );
}

export default function ReportPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const id = params.id;
  const token = searchParams.get("token") ?? "";
  const tokQ = token ? `?token=${encodeURIComponent(token)}` : "";
  const [data, setData] = useState<PaidResponse | null>(null);
  const [err, setErr] = useState("");
  const [payErr, setPayErr] = useState("");
  const [paying, setPaying] = useState(false);
  const [resendMsg, setResendMsg] = useState("");
  const [resending, setResending] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    const q = token ? `?token=${encodeURIComponent(token)}` : "";
    const res = await fetch(`/api/report/${id}${q}`, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(
        res.status === 404 ? "التقرير غير موجود"
        : res.status === 403 ? "رمز الوصول غير صحيح أو مفقود — استخدم الرابط الكامل الذي وصلك"
        : "تعذّر تحميل التقرير"
      );
    }
    const json = await res.json().catch(() => null);
    if (!json) throw new Error("تعذّر تحميل التقرير");
    return json as PaidResponse;
  }, [id, token]);

  useEffect(() => {
    let alive = true;
    load()
      .then(async (d) => {
        if (!alive) return;
        setData(d);
        // عائد من بوابة الدفع؟ لا ننتظر الـ webhook فقط — نطلب من السيرفر أن يسأل ميسّر
        // مباشرة ويؤكد الدفع (التحقق سيرفر↔ميسّر، لا نثق بأي حالة من المتصفح)
        if (searchParams.get("payment") === "return" && d.payment_status !== "paid") {
          const verify = async () => {
            await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ reportId: id, token }),
            }).catch(() => null);
          };
          void verify();
          let tries = 0;
          pollRef.current = setInterval(async () => {
            tries++;
            try {
              if (tries % 3 === 1) await verify();
              const nd = await load();
              if (!alive) return;
              setData(nd);
              if (nd.payment_status === "paid" && pollRef.current) clearInterval(pollRef.current);
            } catch { /* تجاهل وأعد المحاولة */ }
            if (tries > 25 && pollRef.current) clearInterval(pollRef.current);
          }, 3000);
        }
      })
      .catch((e) => alive && setErr(e instanceof Error ? e.message : "خطأ غير متوقع"));
    return () => { alive = false; if (pollRef.current) clearInterval(pollRef.current); };
  }, [load, searchParams]);

  async function checkout() {
    setPaying(true);
    setPayErr("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId: id, token }),
      });
      const json = await res.json().catch(() => null) as any;
      if (!res.ok || !json?.url) throw new Error(json?.error || "تعذّر إنشاء عملية الدفع — حاول بعد قليل");
      window.location.href = json.url;
    } catch (e) {
      setPayErr(e instanceof Error ? e.message : "تعذّر إنشاء عملية الدفع");
      setPaying(false);
    }
  }

  async function resend() {
    setResending(true);
    setResendMsg("");
    try {
      const res = await fetch(`/api/report/${id}/resend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const json = await res.json().catch(() => null) as any;
      if (!res.ok || !json) throw new Error(json?.error || "تعذّرت إعادة الإرسال — حاول بعد قليل");
      setResendMsg(`✓ أُعيد إرسال التقرير إلى ${json.to}`);
    } catch (e) {
      setResendMsg(e instanceof Error ? e.message : "تعذّرت إعادة الإرسال");
    } finally {
      setResending(false);
    }
  }

  /** طباعة الملخص التنفيذي فقط: يخفي تفاصيل المدفوع مؤقتاً ثم يستدعي حوار الطباعة (حفظ PDF) */
  function printSummary() {
    document.body.classList.add("print-summary");
    const cleanup = () => document.body.classList.remove("print-summary");
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
    setTimeout(cleanup, 1500); // احتياط لمتصفحات لا تطلق afterprint
  }

  const paid = data?.payment_status === "paid";
  const waitingPayment = searchParams.get("payment") === "return" && !paid;

  /* ─── مكوّنات العرض ─── */
  const brand = paid && data?.brand ? data.brand : null;
  const cover = data && (
    <div className="rep-cover">
      {brand && (
        <div className="rc-brand">
          {brand.hasLogo && brand.userId && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/b2b/logo/${brand.userId}`} alt={`شعار ${brand.name}`} className="rc-brand-logo" />
          )}
          <span className="rc-brand-name">{brand.name}</span>
        </div>
      )}
      <div className="rc-top">
        <div>
          <h2>تقرير تدقيق الامتثال التنظيمي</h2>
          <div className="sub">{data.meta.entityType} · {data.meta.activity === "تجزئة" ? "بيع بالتجزئة" : data.meta.activity} · {data.meta.region}</div>
        </div>
        <div className="rc-meta">
          رقم التقرير: MA-{data.reportId.slice(0, 7).toUpperCase()}<br />
          التاريخ: {data.meta.createdAt ? new Date(data.meta.createdAt).toLocaleDateString("ar-SA-u-ca-gregory", { year: "numeric", month: "long", day: "numeric" }) : ""}<br />
          {data.meta.businessName ? <>{data.meta.businessName}<br /></> : null}
          {data.meta.contact}
        </div>
      </div>
      <div className="rc-juris"><i>بلدي</i><i>قوى / مدد</i><i>سدايا</i><i>الغذاء والدواء</i><i>الزكاة والضريبة</i><i>الدفاع المدني</i></div>
    </div>
  );

  const summaryBlock = data && (
    <div className="rep-block">
      <div className="rb-title"><span className="bar"></span> الملخص التنفيذي <span style={{ fontSize: ".7rem", color: "var(--pass)", fontWeight: 700, marginRight: "auto" }}>مجاني</span></div>
      <div className="sum-grid">
        <Gauge score={data.score} />
        <div className="sum-right">
          <div className="sev-row">
            <div className="sev-pill sp-crit"><span className="c"></span> حرجة <b className="num">{data.counts.critical}</b></div>
            <div className="sev-pill sp-high"><span className="c"></span> عالية <b className="num">{data.counts.high}</b></div>
            <div className="sev-pill sp-med"><span className="c"></span> متوسطة <b className="num">{data.counts.medium + (data.counts.low || 0)}</b></div>
            <div className="sev-pill sp-pass"><span className="c"></span> مطابق <b className="num">{data.counts.compliant}</b></div>
          </div>
          <p style={{ fontSize: ".94rem", color: "var(--text-soft)" }}>
            {data.violationsCount
              ? `بناءً على بيانات منشأتك، بلغ مؤشر الامتثال ${data.score}٪، مع رصد ${data.violationsCount} ثغرة محتملة، منها ${data.counts.critical} حرجة.`
              : `بناءً على بياناتك، لم تُرصد ثغرات في النطاق المفحوص، وبلغ مؤشر الامتثال ${data.score}٪.`}
          </p>
          {(data.counts.critical + data.counts.high) > 0 && (
            <div className="exposure">التعرّض المالي المقدّر: <b>قد تصل الغرامات المحتملة إلى عشرات الآلاف من الريالات</b> عند تراكم المخالفات الحرجة والعالية. <span style={{ color: "var(--text-faint)" }}>(نطاقات استرشادية)</span></div>
          )}
        </div>
      </div>
    </div>
  );

  const foundBlock = data && (
    <div className="rep-block found-block">
      <div className="rb-title"><span className="bar"></span> الثغرات المكتشفة <span style={{ fontSize: ".7rem", color: "var(--brass,#9C7B3A)", fontWeight: 700, marginRight: "auto" }}>🔒 التفاصيل في التقرير المدفوع</span></div>
      {data.violationsCount ? (
        <ul className="found">
          {data.teaser.map((v, i) => (
            <li key={i}><span className="ix num">{i + 1}</span> <span className={`tag t-${v.severity}`}>{SEV_AR[v.severity] || v.severity}</span> <span className="lock-bar" aria-hidden="true"></span> <span className="lock-lbl">🔒 التفاصيل مقفلة</span></li>
          ))}
        </ul>
      ) : (
        <div className="empty-note">✓ لم تُرصد مخالفات في النطاق المفحوص بناءً على بياناتك.</div>
      )}
    </div>
  );

  const premiumContent = data && paid && (() => {
    const vCards = data.violations.length ? data.violations.map((v) => (
      <div className={`vcard s-${v.severity}`} key={v.id}>
        <div className="vc-head">
          <div><h4>{v.title}</h4><div className="auth">{v.authority}</div></div>
          <span className={`tag t-${v.severity}`}>{SEV_AR[v.severity] || v.severity}</span>
        </div>
        <div className="vc-body">
          <div className="vc-row"><span className="k">الغرامة</span><span className="fine">{v.displayedFine}</span></div>
          <div className="vc-row"><span className="k">الإجراء</span><span>{v.remediation}</span></div>
          <div className="vc-row"><span className="k">المرجع</span><span>{v.reference} — <a href={v.sourceUrl} target="_blank" rel="noreferrer">المصدر</a></span></div>
          <div className="vc-row"><span className="k">المهلة</span><span>{v.when}</span></div>
        </div>
      </div>
    )) : "";

    let ckHTML: React.ReactNode[] = [];
    AUTH_ORDER.forEach((a) => {
      const items = data.checklist.filter((c) => c.authority === a);
      if (!items.length) return;
      ckHTML.push(
        <div className="ck-group" key={a}>
          <h5>{a}</h5>
          {items.map((c, i) => (
            <div className="ck-item" key={i}>{c.item}<span className={`ck-st ${ST_MAP[c.status][0]}`}>{ST_MAP[c.status][1]}</span></div>
          ))}
        </div>
      );
    });

    const buckets: Record<string, string[]> = { "فوري": [], "30 يوم": [], "90 يوم": [] };
    data.violations.forEach((v) => { if (buckets[v.when]) buckets[v.when].push(v.remediation); });
    const rwCls: Record<string, string> = { "فوري": "rw-now", "30 يوم": "rw-30", "90 يوم": "rw-90" };
    const road = Object.keys(buckets).filter((k) => buckets[k].length).map((k) => (
      <div className="road-step" key={k}>
        <span className={`road-when ${rwCls[k]}`}>{k}</span>
        <div className="road-items">{buckets[k].map((x, i) => <div key={i}>• {x}</div>)}</div>
      </div>
    ));

    return (
      <div className="premium-zone">
        <div className="rep-block">
          <div className="rb-title"><span className="bar"></span> تفاصيل المخالفات والإجراءات</div>
          {vCards || <div className="empty-note">لا مخالفات لعرض تفاصيلها.</div>}
        </div>
        <div className="rep-block">
          <div className="rb-title"><span className="bar"></span> قائمة الفحص الذكية</div>
          {ckHTML}
        </div>
        <div className="rep-block">
          <div className="rb-title"><span className="bar"></span> خطة التصحيح المرتّبة</div>
          <div className="road">
            {road.length ? road : (
              <div className="road-step"><span className="road-when rw-mon">مراقبة</span><div className="road-items"><div>• إعادة التدقيق دورياً لمواكبة تحديث الأنظمة</div></div></div>
            )}
          </div>
        </div>
        {brand && (
          <div className="rep-block rc-issuer">
            صادر عبر منصة مُمتثِل AI لصالح <b>{brand.name}</b>
          </div>
        )}
        <div className="rep-block">
          <div className="rb-title"><span className="bar"></span> إخلاء المسؤولية</div>
          <div className="disc">هذا التقرير أداة دعم قرار <b>إرشادية</b> مبنية على البيانات المُدخلة، وليس استشارة قانونية ولا شهادة رسمية ولا صادراً عن جهة حكومية. تعكس نتائجه الأنظمة المتوفرة في تاريخ الإصدار، والأنظمة عُرضة للتعديل. <b>نطاقات الغرامات استرشادية</b> ويجب التحقق منها لدى الجهات المختصة. لا تضمن المنصة تفادي المخالفات أو اجتياز التفتيش. تُحذف بيانات تقريرك تلقائياً بعد 30 يوماً من إصداره. © ARKANE AI.</div>
        </div>
      </div>
    );
  })();

  const paywall = data && !paid && data.violationsCount > 0 && (
    <div className="paywall">
      <div className="pw-ic">🔓</div>
      <h3>افتح تقريرك الكامل</h3>
      <p>اطّلع على تفاصيل كل مخالفة، مرجعها النظامي، خطة التصحيح المرتّبة زمنياً، وملف PDF جاهز للتحميل.</p>
      <div className="pw-price"><span className="now"><span className="num">{data.price_sar}</span> ريال</span><span className="was"><span className="num">349</span></span></div>
      <div className="pw-list"><span><span className="ck">✓</span> تفاصيل {data.violationsCount} مخالفة</span><span><span className="ck">✓</span> خطة تصحيح</span><span><span className="ck">✓</span> ملف PDF</span></div>
      <div className="pw-fake"><i>💳 مدى</i><i>Apple Pay</i><i>STC Pay</i></div>
      <button className="btn btn-primary" style={{ fontSize: "1.05rem", padding: ".9rem 2rem" }} onClick={checkout} disabled={paying}>
        {paying ? "جارٍ تحويلك للدفع…" : "افتح التقرير الآن"}
      </button>
      {payErr && <div className="pw-error">{payErr}</div>}
      <div className="pw-verify">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l7 4v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V7l7-4z" stroke="#9C7B3A" strokeWidth="1.6" strokeLinejoin="round"/><path d="M9 12l2 2 4-4" stroke="#178A57" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
        <span>متجر موثّق لدى المركز السعودي للأعمال · رقم التوثيق <b className="num">0000314992</b> · س.ت <b className="num">7054904631</b></span>
      </div>
      <div className="pw-guard">دفع آمن عبر ميسّر · محتوى رقمي — <b>لا يُسترجع بعد فتح التقرير</b> — <a href="/refund" target="_blank" style={{ color: "inherit", textDecoration: "underline" }}>سياسة الاسترجاع</a></div>
    </div>
  );

  return (
    <>
      <div className="app-bar">
        <div className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          مُمتثِل <span className="ai">AI</span>
        </div>
        <Link href="/" className="app-close" aria-label="إغلاق">✕</Link>
      </div>

      <div className="stage">
        {err && <div className="err-box">{err} — <Link href="/check" style={{ textDecoration: "underline" }}>ابدأ فحصاً جديداً</Link></div>}

        {!err && !data && (
          <div className="wait-box"><div className="spin-s"></div><p>جارٍ تحميل تقريرك…</p></div>
        )}

        {!err && data && (
          <div className="fade">
            <div className="flow"><i className="done"></i><i className="done"></i><i className="done"></i><i className={paid ? "done" : "act"}></i></div>
            <div className="flow-lbl">{paid ? "تقريرك الكامل — مفتوح" : "نتيجتك المجانية"}</div>

            {waitingPayment && (
              <div className="wait-box" style={{ padding: "18px", marginBottom: "18px", background: "var(--med-bg)", borderRadius: "var(--rs)", border: "1px solid #EDE2B5" }}>
                <div className="spin-s" style={{ marginBottom: "10px" }}></div>
                بانتظار تأكيد الدفع من بوابة ميسّر… يُفتح التقرير تلقائياً فور التأكيد.
              </div>
            )}

            <div className="report">
              {cover}
              <div className="rep-body">
                {summaryBlock}
                {foundBlock}
                {paid ? premiumContent : (data.violationsCount > 0 && paywall)}
              </div>
            </div>

            <div className="rep-actions">
              {paid && (
                <>
                  <button className="btn btn-primary" onClick={() => window.print()}>⬇︎ حفظ التقرير PDF / طباعة</button>
                  <button className="btn btn-line" onClick={printSummary}>⬇︎ ملخص تنفيذي (لبنك/مستثمر)</button>
                  <a className="btn btn-line" href={`/api/report/${id}/badge${tokQ}`} target="_blank" rel="noreferrer">⬇︎ شارة الامتثال SVG</a>
                  <button className="btn btn-line" onClick={resend} disabled={resending}>
                    {resending ? "جارٍ الإرسال…" : "✉︎ أعد إرسال التقرير لبريدي"}
                  </button>
                  <Link className="btn btn-line" href="/recheck">↻ أعد الفحص وقارن</Link>
                </>
              )}
              <Link className="btn btn-line" href="/check">{paid ? "تدقيق منشأة أخرى" : "فحص منشأة أخرى"}</Link>
            </div>
            {resendMsg && <p className="resend-msg">{resendMsg}</p>}
            <p className="share-note">
              {paid
                ? <>ساعد صاحب منشأة آخر — شارك مُمتثِل AI</>
                : <>نتيجتك أعلاه مجانية بالكامل — شارك مُمتثِل مع صاحب منشأة</>}
            </p>
            <p className="privacy-note">
              {brand
                ? "يُحفظ هذا التقرير طوال مدة اشتراك المكتب ويُحذف تلقائياً بعد انتهائه — احتفظ بنسخة PDF."
                : "تُحذف بيانات تقريرك تلقائياً بعد 30 يوماً من إصداره — احتفظ بنسخة PDF."}
            </p>
          </div>
        )}
      </div>
    </>
  );
}
