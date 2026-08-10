"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminNav from "../nav";

interface SubRow {
  id: string; user_id: string; package: string; credits_total: number; credits_used: number;
  price_paid: number; expires_at: string; is_active: boolean; created_at: string;
  ref_code: string | null; commission_amount: number | null; commission_status: string | null;
  b2b_users: { office_name: string; email: string; is_active: boolean } | null;
}
interface UserRow { id: string; email: string; office_name: string; email_verified: boolean; is_active: boolean; created_at: string }

const PKG: Record<string, string> = { starter: "الأولى", growth: "النمو", pro: "الاحترافية", test: "اختبار" };

export default function AdminB2bPage() {
  const router = useRouter();
  const [subs, setSubs] = useState<SubRow[] | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/b2b", { cache: "no-store" });
    if (res.status === 401) { router.replace("/admin/login"); return; }
    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok || !json) { setError(json?.error || "تعذّر جلب البيانات"); return; }
    setSubs(json.subscriptions as SubRow[]);
    setUsers(json.users as UserRow[]);
  }, [router]);

  useEffect(() => { load(); }, [load]);

  async function act(body: Record<string, unknown>, okMsg: string) {
    setMsg("");
    const res = await fetch("/api/admin/b2b", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok) { setMsg(json?.error || "تعذّر التنفيذ"); return; }
    setMsg(okMsg);
    load();
  }

  const today = new Date().toISOString().slice(0, 10);
  const withSub = new Set((subs ?? []).map((s) => s.user_id));

  return (
    <>
      <div className="app-bar">
        <div className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          حسابات المكاتب
        </div>
        <Link href="/" className="app-close" aria-label="إغلاق">✕</Link>
      </div>
      <AdminNav active="b2b" />

      <div className="stage bz-stage">
        {error && <div className="pw-error" role="alert">{error}</div>}
        {msg && <div className="bz-banner">{msg}</div>}
        {!subs && !error && <div className="wait-box"><div className="spin-s"></div><p>جارٍ التحميل…</p></div>}

        <div className="fsec">
          <div className="fsec-title"><span className="n">الاشتراكات</span> ({subs?.length ?? 0})</div>
          {subs?.length === 0 && <div className="empty-note">لا اشتراكات بعد.</div>}
          {subs?.map((s) => {
            const left = s.credits_total - s.credits_used;
            const active = s.is_active && s.expires_at >= today;
            return (
              <div className="bz-set-block" key={s.id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <h4 style={{ margin: 0 }}>{s.b2b_users?.office_name ?? "—"} <span className="bz-report-meta" dir="ltr">{s.b2b_users?.email}</span></h4>
                  <span className={`bz-pill ${active ? "on" : "off"}`}>{active ? "فعّال" : "منتهٍ"}</span>
                </div>
                <div className="bz-kv"><span>الباقة</span><b>{PKG[s.package] ?? s.package} — <span className="num">{s.price_paid}</span> ر.س</b></div>
                <div className="bz-kv"><span>الرصيد</span><b>متبقٍ <span className="num">{left}</span> من <span className="num">{s.credits_total}</span></b></div>
                <div className="bz-kv"><span>الانتهاء</span><b>{s.expires_at}</b></div>
                {s.ref_code && <div className="bz-kv"><span>إحالة</span><b>{s.ref_code} — عمولة {s.commission_amount ?? 0} ر.س ({s.commission_status === "paid" ? "مصروفة" : "مستحقة"})</b></div>}
                <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                  <button className="btn btn-line" style={{ padding: ".4rem .9rem", fontSize: ".85rem" }} onClick={() => act({ action: "extend", subscriptionId: s.id, days: 30 }, "✓ مُدّد ٣٠ يوماً")}>تمديد ٣٠ يوماً</button>
                  <button className="btn btn-line" style={{ padding: ".4rem .9rem", fontSize: ".85rem" }} onClick={() => {
                    const n = window.prompt("عدد الفحوصات الإضافية؟", "5");
                    if (n) act({ action: "add-credits", subscriptionId: s.id, credits: Number(n) }, "✓ أُضيف الرصيد");
                  }}>رصيد استثنائي</button>
                  <button className="btn btn-line" style={{ padding: ".4rem .9rem", fontSize: ".85rem", color: "#BE352D", borderColor: "#BE352D" }} onClick={() => act({ action: "toggle-user", userId: s.user_id }, "✓ حُدّثت حالة الحساب")}>
                    {s.b2b_users?.is_active ? "إيقاف الحساب" : "تفعيل الحساب"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="fsec">
          <div className="fsec-title"><span className="n">الحسابات</span> بلا اشتراك فعّال ({users.filter((u) => !withSub.has(u.id)).length})</div>
          {users.filter((u) => !withSub.has(u.id)).map((u) => (
            <div className="bz-report-row" key={u.id}>
              <div>
                <b>{u.office_name}</b>
                <div className="bz-report-meta" dir="ltr">{u.email}</div>
              </div>
              <div className="bz-report-side" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span className={`bz-pill ${u.is_active ? "on" : "off"}`}>{u.is_active ? "فعّال" : "موقوف"}</span>
                {!u.email_verified && (
                  <button className="btn btn-line" style={{ padding: ".4rem .9rem", fontSize: ".85rem" }} onClick={() => act({ action: "resend-activation", userId: u.id }, "✓ أُعيد إرسال رمز التفعيل")}>إعادة رمز التفعيل</button>
                )}
                <button className="btn btn-line" style={{ padding: ".4rem .9rem", fontSize: ".85rem" }} onClick={() => act({ action: "toggle-user", userId: u.id }, "✓ حُدّثت الحالة")}>
                  {u.is_active ? "إيقاف" : "تفعيل"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
