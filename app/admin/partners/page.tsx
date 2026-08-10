"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminNav from "../nav";

interface PartnerStats { orders: number; sales: number; pending: number; paid: number }
interface Partner {
  id: string; code: string; office_name: string; contact_name: string | null;
  phone: string; commission_type: "fixed" | "percent"; commission_value: number;
  is_active: boolean; notes: string | null; link: string; stats: PartnerStats;
}

export default function AdminPartnersPage() {
  const router = useRouter();
  const [partners, setPartners] = useState<Partner[] | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ code: "", officeName: "", contactName: "", phone: "", commissionType: "fixed", commissionValue: "40", notes: "" });
  const [statement, setStatement] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/partners", { cache: "no-store" });
    if (res.status === 401) { router.replace("/admin/login"); return; }
    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok || !json) { setError(json?.error || "تعذّر جلب الشركاء"); return; }
    setPartners(json.partners as Partner[]);
  }, [router]);

  useEffect(() => { load(); }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/admin/partners", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, commissionValue: Number(form.commissionValue) }),
    });
    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok) { setMsg(json?.error || "تعذّر الإضافة"); return; }
    setMsg("✓ أُضيف الشريك");
    setForm({ code: "", officeName: "", contactName: "", phone: "", commissionType: "fixed", commissionValue: "40", notes: "" });
    load();
  }

  async function patch(id: string, body: Record<string, unknown>) {
    const res = await fetch("/api/admin/partners", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...body }),
    });
    if (res.ok) load();
  }

  function makeStatement(p: Partner) {
    const text = `كشف عمولات الإحالة — ${p.office_name}
الكود: ${p.code}
عدد الطلبات المؤهلة: ${p.stats.orders}
إجمالي المبيعات عبر الرابط: ${p.stats.sales.toLocaleString("en-US")} ر.س
عمولات مستحقة (غير مصروفة): ${p.stats.pending.toLocaleString("en-US")} ر.س
عمولات مصروفة سابقاً: ${p.stats.paid.toLocaleString("en-US")} ر.س
تاريخ الكشف: ${new Date().toLocaleDateString("ar-SA-u-ca-gregory")}
مُمتثِل AI — مؤسسة فيصل ناصر عسيري`;
    setStatement(text);
  }

  return (
    <>
      <div className="app-bar">
        <div className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          الشركاء والعمولات
        </div>
        <Link href="/" className="app-close" aria-label="إغلاق">✕</Link>
      </div>
      <AdminNav active="partners" />

      <div className="stage bz-stage">
        {error && <div className="pw-error" role="alert">{error}</div>}
        {msg && <div className="bz-banner">{msg}</div>}

        <div className="fsec">
          <div className="fsec-title"><span className="n">＋</span> إضافة شريك إحالة</div>
          <form onSubmit={add}>
            <div className="grid2">
              <div className="field"><label>الكود (إنجليزي — يظهر في الرابط)</label><input dir="ltr" style={{ textAlign: "right" }} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required placeholder="partner1" /></div>
              <div className="field"><label>اسم المكتب</label><input value={form.officeName} onChange={(e) => setForm({ ...form, officeName: e.target.value })} required /></div>
              <div className="field"><label>اسم المسؤول</label><input value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} /></div>
              <div className="field"><label>الجوال</label><input dir="ltr" style={{ textAlign: "right" }} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required placeholder="05xxxxxxxx" /></div>
              <div className="field"><label>نوع العمولة</label>
                <select value={form.commissionType} onChange={(e) => setForm({ ...form, commissionType: e.target.value })}>
                  <option value="fixed">مبلغ ثابت لكل عملية (ر.س)</option>
                  <option value="percent">نسبة من المبلغ (٪)</option>
                </select>
              </div>
              <div className="field"><label>القيمة</label><input type="number" min={1} step="any" dir="ltr" style={{ textAlign: "right" }} value={form.commissionValue} onChange={(e) => setForm({ ...form, commissionValue: e.target.value })} required /></div>
              <div className="field span"><label>ملاحظات</label><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            </div>
            <button className="btn btn-primary">إضافة الشريك</button>
          </form>
        </div>

        <div className="fsec">
          <div className="fsec-title"><span className="n">القائمة</span> الشركاء ({partners?.length ?? 0})</div>
          {!partners && !error && <div className="wait-box"><div className="spin-s"></div></div>}
          {partners?.length === 0 && <div className="empty-note">لا شركاء بعد.</div>}
          {partners?.map((p) => (
            <div className="bz-set-block" key={p.id}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <h4 style={{ margin: 0 }}>{p.office_name} <span className="bz-report-meta">({p.code})</span></h4>
                <span className={`bz-pill ${p.is_active ? "on" : "off"}`}>{p.is_active ? "فعّال" : "موقوف"}</span>
              </div>
              <div className="bz-kv"><span>رابط الإحالة</span><b dir="ltr" style={{ fontSize: ".8rem" }}>{p.link}</b></div>
              <div className="bz-kv"><span>العمولة</span><b>{p.commission_type === "percent" ? `${p.commission_value}٪ من المبلغ` : `${p.commission_value} ر.س ثابتة`}</b></div>
              <div className="bz-kv"><span>الطلبات / المبيعات</span><b><span className="num">{p.stats.orders}</span> / <span className="num">{p.stats.sales.toLocaleString("en-US")}</span> ر.س</b></div>
              <div className="bz-kv"><span>مستحق / مصروف</span><b><span className="num">{p.stats.pending.toLocaleString("en-US")}</span> / <span className="num">{p.stats.paid.toLocaleString("en-US")}</span> ر.س</b></div>
              <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                <button className="btn btn-line" style={{ padding: ".4rem .9rem", fontSize: ".85rem" }} onClick={() => { navigator.clipboard?.writeText(p.link); setMsg("✓ نُسخ الرابط"); }}>نسخ الرابط</button>
                <button className="btn btn-line" style={{ padding: ".4rem .9rem", fontSize: ".85rem" }} onClick={() => makeStatement(p)}>توليد كشف عمولات</button>
                {p.stats.pending > 0 && (
                  <button className="btn btn-line" style={{ padding: ".4rem .9rem", fontSize: ".85rem" }} onClick={() => patch(p.id, { action: "mark-paid" })}>تعليم المستحق كمصروف</button>
                )}
                <button className="btn btn-line" style={{ padding: ".4rem .9rem", fontSize: ".85rem" }} onClick={() => patch(p.id, { action: "toggle", isActive: !p.is_active })}>
                  {p.is_active ? "إيقاف" : "تفعيل"}
                </button>
              </div>
            </div>
          ))}
        </div>

        {statement && (
          <div className="fsec">
            <div className="fsec-title"><span className="n">كشف</span> جاهز للنسخ والإرسال واتساب</div>
            <textarea className="adm-statement" readOnly value={statement} rows={9} onFocus={(e) => e.target.select()} />
            <button className="btn btn-line" onClick={() => { navigator.clipboard?.writeText(statement); setMsg("✓ نُسخ الكشف"); }}>نسخ الكشف</button>
          </div>
        )}
      </div>
    </>
  );
}
