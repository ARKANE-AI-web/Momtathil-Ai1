"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface SaleRow { business: string; activity: string; score: number | null; created_at: string | null }
interface Stats {
  totalLeads: number;
  totalReports: number;
  paidReports: number;
  unpaidReports: number;
  priceSar: number;
  revenueSar: number;
  conversionRate: number;
  recentSales: SaleRow[];
}

const KEY_STORAGE = "momtathil_admin_key";

export default function AdminPage() {
  const [key, setKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);

  async function load(k: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/stats", { headers: { "x-admin-key": k }, cache: "no-store" });
      const json = (await res.json().catch(() => null)) as any;
      if (!res.ok || !json) throw new Error(json?.error || "تعذّر جلب الإحصاءات");
      sessionStorage.setItem(KEY_STORAGE, k);
      setStats(json as Stats);
    } catch (e) {
      sessionStorage.removeItem(KEY_STORAGE);
      setError(e instanceof Error ? e.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const saved = sessionStorage.getItem(KEY_STORAGE);
    if (saved) { setKey(saved); load(saved); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function logout() {
    sessionStorage.removeItem(KEY_STORAGE);
    setStats(null);
    setKey("");
  }

  return (
    <>
      <div className="app-bar">
        <div className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          مُمتثِل <span className="ai">AI</span> — لوحة المالك
        </div>
        <Link href="/" className="app-close" aria-label="إغلاق">✕</Link>
      </div>

      <div className="stage">
        <div className="fade">
          {!stats && (
            <>
              <div className="form-head"><h2>لوحة تحكم المالك</h2><p>أدخل مفتاح الأدمن لعرض المبيعات والإيرادات الفعلية</p></div>
              <div className="fsec">
                <div className="grid2">
                  <div className="field span">
                    <label>مفتاح الأدمن</label>
                    <input
                      type="password"
                      dir="ltr"
                      style={{ textAlign: "right" }}
                      value={key}
                      placeholder="••••••••••••"
                      onChange={(e) => setKey(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && key.trim() && load(key.trim())}
                    />
                  </div>
                </div>
              </div>
              <div className="form-nav">
                <button className="btn btn-primary" onClick={() => load(key.trim())} disabled={loading || !key.trim()}>
                  {loading ? "جارٍ التحقق…" : "ادخل اللوحة"}
                </button>
              </div>
              {error && <div className="pw-error" role="alert">{error}</div>}
            </>
          )}

          {stats && (
            <>
              <div className="form-head"><h2>أداء المنصة</h2><p>أرقام حقيقية من قاعدة البيانات — تُحدَّث عند كل تحميل</p></div>

              <div className="stat-grid">
                <div className="stat-card"><div className="stat-num brass num">{stats.revenueSar.toLocaleString("en-US")}</div><div className="stat-lbl">الإيراد (ريال)</div></div>
                <div className="stat-card"><div className="stat-num num">{stats.paidReports}</div><div className="stat-lbl">مبيعات مؤكدة</div></div>
                <div className="stat-card"><div className="stat-num num">{stats.totalReports}</div><div className="stat-lbl">تقارير صادرة</div></div>
                <div className="stat-card"><div className="stat-num num">{stats.totalLeads}</div><div className="stat-lbl">فحوصات (عملاء محتملون)</div></div>
                <div className="stat-card"><div className="stat-num num">{stats.conversionRate}%</div><div className="stat-lbl">معدل التحويل للدفع</div></div>
                <div className="stat-card"><div className="stat-num num">{stats.unpaidReports}</div><div className="stat-lbl">تقارير لم تُدفع بعد</div></div>
              </div>

              <div className="form-head"><h2 style={{ fontSize: "1.3rem" }}>آخر المبيعات</h2></div>
              <div className="sales-box">
                {stats.recentSales.length === 0 ? (
                  <div style={{ padding: "18px", textAlign: "center", color: "var(--text-faint)", fontSize: ".9rem" }}>
                    لا مبيعات بعد — أول عملية شراء بتظهر هنا فور تأكيدها من ميسّر.
                  </div>
                ) : (
                  <table className="sales-table">
                    <thead><tr><th>المنشأة</th><th>النشاط</th><th>المؤشر</th><th>التاريخ</th><th>المبلغ</th></tr></thead>
                    <tbody>
                      {stats.recentSales.map((s, i) => (
                        <tr key={i}>
                          <td><b style={{ color: "var(--text)" }}>{s.business}</b></td>
                          <td>{s.activity}</td>
                          <td><span className="num">{s.score ?? "—"}</span></td>
                          <td>{s.created_at ? new Date(s.created_at).toLocaleDateString("ar-SA-u-ca-gregory", { day: "numeric", month: "short" }) : "—"}</td>
                          <td><span className="num">{stats.priceSar}</span> ريال</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="form-nav" style={{ justifyContent: "space-between" }}>
                <button className="btn btn-line" onClick={() => load(key.trim())} disabled={loading}>
                  {loading ? "جارٍ التحديث…" : "↻ حدّث الأرقام"}
                </button>
                <button className="btn btn-line" onClick={logout}>خروج</button>
              </div>
              <p className="admin-note">هذه اللوحة للمالك فقط ومحمية بمفتاح الأدمن — لا تشارك رابطها ولا المفتاح مع أحد.</p>
            </>
          )}
        </div>
      </div>
    </>
  );
}
