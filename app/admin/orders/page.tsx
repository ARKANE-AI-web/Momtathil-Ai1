"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminNav from "../nav";

interface Order {
  date: string; customer: string; type: string; amount: number;
  refCode: string; commission: number; commissionStatus: string; paymentId: string;
}

export default function AdminOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const load = useCallback(async () => {
    setError("");
    const q = new URLSearchParams();
    if (from) q.set("from", from);
    if (to) q.set("to", to);
    const res = await fetch(`/api/admin/orders?${q}`, { cache: "no-store" });
    if (res.status === 401) { router.replace("/admin/login"); return; }
    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok || !json) { setError(json?.error || "تعذّر جلب الطلبات"); return; }
    setOrders(json.orders as Order[]);
  }, [from, to, router]);

  useEffect(() => { load(); }, [load]);

  const total = (orders ?? []).reduce((s, o) => s + o.amount, 0);

  return (
    <>
      <div className="app-bar">
        <div className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          الطلبات
        </div>
        <Link href="/" className="app-close" aria-label="إغلاق">✕</Link>
      </div>
      <AdminNav active="orders" />

      <div className="stage bz-stage">
        <div className="adm-filters">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span>إلى</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <a className="btn btn-line" style={{ padding: ".4rem .9rem", fontSize: ".85rem" }}
             href={`/api/admin/orders?format=csv${from ? `&from=${from}` : ""}${to ? `&to=${to}` : ""}`}>
            ⬇︎ تصدير CSV
          </a>
        </div>

        {error && <div className="pw-error" role="alert">{error}</div>}
        {!orders && !error && <div className="wait-box"><div className="spin-s"></div><p>جارٍ التحميل…</p></div>}

        {orders && (
          <>
            <p className="bz-note"><b className="num">{orders.length}</b> طلباً — الإجمالي <b className="num">{total.toLocaleString("en-US")}</b> ر.س</p>
            <div className="bz-reports">
              {orders.map((o, i) => (
                <div className="bz-report-row" key={i}>
                  <div>
                    <b>{o.customer}</b>
                    <div className="bz-report-meta">
                      {o.type}
                      {o.refCode && <> · إحالة <b>{o.refCode}</b> (عمولة {o.commission} ر.س — {o.commissionStatus === "paid" ? "مصروفة" : "مستحقة"})</>}
                    </div>
                  </div>
                  <div className="bz-report-side">
                    <span className="bz-score"><span className="num">{o.amount.toLocaleString("en-US")}</span> ر.س</span>
                    <span className="bz-report-meta">{new Date(o.date).toLocaleDateString("ar-SA-u-ca-gregory")}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
