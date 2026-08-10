"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import B2bCheckForm from "@/components/b2b-check-form";

interface MeUser {
  id: string;
  email: string; officeName: string; brandName: string; contactName: string | null;
  phone: string | null; crNumber: string | null; hasLogo: boolean; emailVerified: boolean;
}
interface Sub {
  id: string; package: string; credits_total: number; credits_used: number;
  expires_at: string; created_at: string;
}
interface ReportRow { id: string; token: string; facility: string; score: number | null; created_at: string }
interface DeviceRow { id: string; user_agent: string; last_seen_at: string; created_at: string }
interface MeResponse {
  user: MeUser; subscription: Sub | null; latestSubscription: Sub | null;
  reports: ReportRow[]; devices: DeviceRow[];
}

const PKG_NAMES: Record<string, string> = { starter: "الباقة الأولى", growth: "النمو", pro: "الاحترافية", test: "باقة اختبار" };

function fmtDate(iso: string) {
  try { return new Date(iso).toLocaleDateString("ar-SA-u-ca-gregory", { year: "numeric", month: "long", day: "numeric" }); }
  catch { return iso; }
}

export default function PortalPage() {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"check" | "reports" | "settings">("check");
  const [msg, setMsg] = useState("");
  const logoInput = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/b2b/me", { cache: "no-store" });
    if (res.status === 401) { router.replace("/business/login"); return; }
    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok || !json) { setError(json?.error || "تعذّر جلب البيانات — حاول مجدداً"); return; }
    setMe(json as MeResponse);
  }, [router]);

  useEffect(() => { load(); }, [load]);

  async function accountAction(form: FormData, okMsg: string) {
    setMsg("");
    const res = await fetch("/api/b2b/account", { method: "POST", body: form });
    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok) { setMsg(json?.error || "تعذّر تنفيذ الطلب"); return false; }
    setMsg(okMsg);
    await load();
    return true;
  }

  async function logout(all: boolean) {
    const form = new FormData();
    form.set("action", all ? "logout-all" : "logout");
    await fetch("/api/b2b/account", { method: "POST", body: form });
    router.replace("/business/login");
  }

  if (error) {
    return <div className="stage bz-stage"><div className="pw-error" role="alert">{error}</div><p className="bz-note"><button className="bz-link-btn" onClick={load}>أعد المحاولة</button></p></div>;
  }
  if (!me) {
    return <div className="stage bz-stage"><div className="wait-box"><div className="spin-s"></div><p>جارٍ تحميل بوابتك…</p></div></div>;
  }

  const sub = me.subscription;
  const latest = me.latestSubscription;
  const creditsLeft = sub ? sub.credits_total - sub.credits_used : 0;
  const pct = sub && sub.credits_total > 0 ? Math.round((creditsLeft / sub.credits_total) * 100) : 0;
  const expired = !sub && !!latest;

  return (
    <>
      <div className="app-bar">
        <div className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          {me.user.officeName}
        </div>
        <button className="app-close" style={{ border: "none", background: "none", cursor: "pointer", fontSize: ".85rem" }} onClick={() => logout(false)}>خروج</button>
      </div>

      {/* شريط الرصيد اللاصق */}
      <div className="bz-credit-bar">
        {sub ? (
          <>
            <div className="bz-credit-info">
              الرصيد: <b className="num">{creditsLeft}</b> من <span className="num">{sub.credits_total}</span>
              <span className="bz-credit-sep">·</span> {PKG_NAMES[sub.package] ?? sub.package}
              <span className="bz-credit-sep">·</span> ينتهي في {fmtDate(sub.expires_at)}
            </div>
            <div className="bz-progress"><i style={{ width: `${pct}%` }} className={creditsLeft <= 5 ? "low" : ""}></i></div>
          </>
        ) : (
          <div className="bz-credit-info">لا يوجد اشتراك فعّال — <Link href="/business?renew=1" style={{ color: "inherit", textDecoration: "underline" }}>جدّد باقتك</Link></div>
        )}
      </div>

      <div className="stage bz-stage bz-portal">
        {sub && creditsLeft <= 5 && creditsLeft > 0 && (
          <div className="bz-banner bz-warn">تبقّى <b className="num">{creditsLeft}</b> تقارير فقط في رصيدك — <Link href="/business?renew=1">جدّد مبكراً</Link> لتفادي توقف الخدمة.</div>
        )}
        {sub && creditsLeft === 0 && (
          <div className="bz-banner bz-warn">نفد رصيدك — <Link href="/business?renew=1">جدّد باقتك</Link> لإصدار تقارير جديدة.</div>
        )}
        {expired && (
          <div className="bz-banner bz-warn">انتهى اشتراكك في {fmtDate(latest!.expires_at)} — تقاريرك السابقة محفوظة مؤقتاً وتُحذف تلقائياً بعد فترة السماح. <Link href="/business?renew=1">جدّد الآن</Link></div>
        )}

        <div className="bz-tabs">
          <button className={tab === "check" ? "act" : ""} onClick={() => setTab("check")}>فحص جديد</button>
          <button className={tab === "reports" ? "act" : ""} onClick={() => setTab("reports")}>تقاريري ({me.reports.length})</button>
          <button className={tab === "settings" ? "act" : ""} onClick={() => setTab("settings")}>الحساب</button>
        </div>

        {tab === "check" && (
          sub ? (
            <B2bCheckForm officeName={me.user.officeName} creditsLeft={creditsLeft} />
          ) : (
            <div className="bz-banner">تحتاج اشتراكاً فعّالاً لإصدار التقارير — <Link href="/business?renew=1">اختر باقة</Link>.</div>
          )
        )}

        {tab === "reports" && (
          <div className="fsec">
            {me.reports.length === 0 ? (
              <div className="empty-note">لا تقارير بعد — ابدأ أول فحص لعميلك من تبويب «فحص جديد».</div>
            ) : (
              <div className="bz-reports">
                {me.reports.map((r) => (
                  <div className="bz-report-row" key={r.id}>
                    <div>
                      <b>{r.facility}</b>
                      <div className="bz-report-meta">{fmtDate(r.created_at)}</div>
                    </div>
                    <div className="bz-report-side">
                      {r.score !== null && <span className="bz-score" style={{ color: r.score >= 80 ? "#178A57" : r.score >= 55 ? "#B9941E" : "#BE352D" }}>{r.score}٪</span>}
                      <Link className="btn btn-line" style={{ padding: ".4rem .9rem", fontSize: ".85rem" }} href={`/report/${r.id}?token=${r.token}`}>فتح</Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="privacy-note">تُحفظ تقاريرك طوال مدة اشتراكك وتُحذف تلقائياً بعد انتهائه — احتفظ بنسخ PDF لملفاتك.</p>
          </div>
        )}

        {tab === "settings" && (
          <div className="fsec">
            {msg && <div className="bz-banner">{msg}</div>}

            <div className="bz-set-block">
              <h4>العلامة على التقارير</h4>
              <form onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                fd.set("action", "brand");
                await accountAction(fd, "✓ حُدّث الاسم — سيظهر على التقارير القادمة");
              }}>
                <div className="grid2">
                  <div className="field"><label>اسم المكتب</label><input name="officeName" defaultValue={me.user.officeName} required /></div>
                  <div className="field"><label>الاسم على التقارير</label><input name="brandName" defaultValue={me.user.brandName} required /></div>
                </div>
                <button className="btn btn-line">حفظ الاسم</button>
              </form>
              <div style={{ marginTop: "12px", display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                {me.user.hasLogo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/b2b/logo/${me.user.id}`} alt="شعار المكتب" onError={(e) => ((e.target as HTMLImageElement).style.display = "none")} style={{ maxHeight: 44, maxWidth: 140, borderRadius: 6, border: "1px solid #e5e5e5" }} />
                )}
                <input ref={logoInput} type="file" accept="image/png,image/jpeg,image/svg+xml" style={{ display: "none" }} onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const fd = new FormData();
                  fd.set("action", "logo");
                  fd.set("logo", file);
                  await accountAction(fd, "✓ حُدّث الشعار — سيظهر على التقارير القادمة");
                  if (logoInput.current) logoInput.current.value = "";
                }} />
                <button className="btn btn-line" onClick={() => logoInput.current?.click()}>{me.user.hasLogo ? "تغيير الشعار" : "رفع شعار"}</button>
              </div>
            </div>

            <div className="bz-set-block">
              <h4>كلمة المرور</h4>
              <form onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                fd.set("action", "password");
                const ok = await accountAction(fd, "✓ غيّرت كلمة المرور — سجّل دخولك من جديد");
                if (ok) router.replace("/business/login");
              }}>
                <div className="grid2">
                  <div className="field"><label>الحالية</label><input name="current" type="password" dir="ltr" style={{ textAlign: "right" }} autoComplete="current-password" required /></div>
                  <div className="field"><label>الجديدة (٨ أحرف فأكثر)</label><input name="next" type="password" dir="ltr" style={{ textAlign: "right" }} autoComplete="new-password" required minLength={8} /></div>
                </div>
                <button className="btn btn-line">تغيير كلمة المرور</button>
              </form>
            </div>

            <div className="bz-set-block">
              <h4>بيانات الحساب</h4>
              <div className="bz-kv"><span>البريد</span><b dir="ltr">{me.user.email}</b></div>
              <div className="bz-kv"><span>المسؤول</span><b>{me.user.contactName ?? "—"}</b></div>
              <div className="bz-kv"><span>الجوال</span><b dir="ltr">{me.user.phone ?? "—"}</b></div>
              <div className="bz-kv"><span>السجل التجاري</span><b className="num">{me.user.crNumber ?? "—"}</b></div>
            </div>

            <div className="bz-set-block">
              <h4>الأجهزة الموثوقة ({me.devices.length})</h4>
              {me.devices.length === 0 ? (
                <div className="empty-note">لا أجهزة موثوقة.</div>
              ) : me.devices.map((d) => (
                <div className="bz-device" key={d.id}>
                  <span className="bz-ua">{d.user_agent || "جهاز غير معروف"}</span>
                  <span className="bz-report-meta">آخر استخدام: {fmtDate(d.last_seen_at)}</span>
                </div>
              ))}
              <button className="btn btn-line" style={{ marginTop: "10px", color: "#BE352D", borderColor: "#BE352D" }} onClick={() => logout(true)}>
                تسجيل الخروج من جميع الأجهزة
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
