"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface SaleRow { business: string; activity: string; score: number | null; created_at: string | null }
interface DayRow { date: string; individual: number; b2b: number; revenueSar: number }
interface Stats {
  totalLeads: number;
  totalReports: number;
  paidReports: number;
  unpaidReports: number;
  priceSar: number;
  revenueSar: number;
  conversionRate: number;
  recentSales: SaleRow[];
  b2b?: { activeSubscriptions: number; pendingCommissionsSar: number; dailySales30: DayRow[] };
}

export default function AdminPage() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/stats", { cache: "no-store" });
      if (res.status === 401) { router.replace("/admin/login"); return; }
      const json = (await res.json().catch(() => null)) as any;
      if (!res.ok || !json) throw new Error(json?.error || "تعذّر جلب الإحصاءات");
      setStats(json as Stats);
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { load(); }, [load]);

  async function logout() {
    await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    router.replace("/admin/login");
  }

  const maxRev = Math.max(1, ...(stats?.b2b?.dailySales30 ?? []).map((d) => d.revenueSar));

  return (
    <>
      <div className="app-bar">
        <div className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          مُمتثِل <span className="ai">AI</span> — لوحة المالك
        </div>
        <button className="app-close" style={{ border: "none", background: "none", cursor: "pointer", fontSize: ".85rem" }} onClick={logout}>خروج</button>
      </div>

      <div className="adm-nav">
        <Link href="/admin" className="act">الإحصاءات</Link>
        <Link href="/admin/orders">الطلبات</Link>
        <Link href="/admin/partners">الشركاء</Link>
        <Link href="/admin/b2b">المكاتب</Link>
      </div>

      <div className="stage bz-stage">
        {loading && <div className="wait-box"><div className="spin-s"></div><p>جارٍ التحميل…</p></div>}
        {error && <div className="pw-error" role="alert">{error} — <button className="bz-link-btn" onClick={load}>أعد المحاولة</button></div>}

        {stats && (
          <>
            <div className="adm-cards">
              <div className="adm-card"><span>إجمالي الإيراد</span><b className="num">{stats.revenueSar.toLocaleString("en-US")}</b><i>ر.س</i></div>
              <div className="adm-card"><span>تقارير مدفوعة</span><b className="num">{stats.paidReports}</b><i>من {stats.totalReports} فحصاً</i></div>
              <div className="adm-card"><span>معدل التحويل</span><b className="num">{stats.conversionRate}٪</b><i>فحص → دفع</i></div>
              <div className="adm-card"><span>عملاء محتملون</span><b className="num">{stats.totalLeads}</b><i>بريد مسجّل</i></div>
              <div className="adm-card"><span>اشتراكات مكاتب فعّالة</span><b className="num">{stats.b2b?.activeSubscriptions ?? 0}</b><i>B2B</i></div>
              <div className="adm-card"><span>عمولات مستحقة</span><b className="num">{(stats.b2b?.pendingCommissionsSar ?? 0).toLocaleString("en-US")}</b><i>ر.س — <Link href="/admin/partners" style={{ color: "inherit" }}>الشركاء</Link></i></div>
            </div>

            <div className="fsec">
              <div className="fsec-title"><span className="n">٣٠ يوماً</span> المبيعات اليومية (ر.س)</div>
              <div className="adm-chart">
                {(stats.b2b?.dailySales30 ?? []).map((d) => (
                  <div key={d.date} className="adm-bar-col" title={`${d.date} — ${d.revenueSar} ر.س (أفراد ${d.individual} · مكاتب ${d.b2b})`}>
                    <i style={{ height: `${Math.max(2, Math.round((d.revenueSar / maxRev) * 100))}%` }}></i>
                  </div>
                ))}
              </div>
            </div>

            <div className="fsec">
              <div className="fsec-title"><span className="n">الأخيرة</span> المبيعات الأخيرة</div>
              {stats.recentSales.length === 0 ? (
                <div className="empty-note">لا مبيعات بعد.</div>
              ) : (
                <div className="bz-reports">
                  {stats.recentSales.map((s, i) => (
                    <div className="bz-report-row" key={i}>
                      <div><b>{s.business}</b><div className="bz-report-meta">{s.activity}</div></div>
                      <div className="bz-report-side">
                        {s.score !== null && <span className="bz-score">{s.score}٪</span>}
                        <span className="bz-report-meta">{s.created_at ? new Date(s.created_at).toLocaleDateString("ar-SA-u-ca-gregory") : ""}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
