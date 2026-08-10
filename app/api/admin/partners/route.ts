import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getSupabase } from "@/lib/supabase";
import { REF_CODE_PATTERN } from "@/lib/b2b";

export const runtime = "nodejs";

/** GET: قائمة الشركاء مع إحصاءاتهم · POST: إضافة شريك · PATCH: تعديل/تعليم مصروف */
export async function GET(req: NextRequest) {
  const deny = requireAdmin(req);
  if (deny) return deny;
  try {
    const sb = getSupabase();
    if (!sb) throw new Error("db");
    const { data: partners } = await sb.from("referral_partners").select("*").order("created_at", { ascending: false });

    const { data: indRows } = await sb.from("reports")
      .select("ref_code, commission_amount, commission_status")
      .eq("payment_status", "paid").not("ref_code", "is", null);
    const { data: b2bRows } = await sb.from("b2b_subscriptions")
      .select("ref_code, price_paid, commission_amount, commission_status")
      .not("ref_code", "is", null);

    const stats: Record<string, { orders: number; sales: number; pending: number; paid: number }> = {};
    const add = (code: string, amount: number, commission: number, status: string) => {
      const s = (stats[code] ??= { orders: 0, sales: 0, pending: 0, paid: 0 });
      s.orders++;
      s.sales += amount;
      if (status === "paid") s.paid += commission; else if (status === "pending") s.pending += commission;
    };
    for (const r of indRows ?? []) add(r.ref_code, 199, Number(r.commission_amount ?? 0), r.commission_status ?? "pending");
    for (const s of b2bRows ?? []) add(s.ref_code, Number(s.price_paid), Number(s.commission_amount ?? 0), s.commission_status ?? "pending");

    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
    return NextResponse.json({
      partners: (partners ?? []).map((p) => ({
        ...p,
        link: `${siteUrl}/?ref=${p.code}`,
        stats: stats[p.code] ?? { orders: 0, sales: 0, pending: 0, paid: 0 },
      })),
    });
  } catch (e) {
    console.error("admin-partners GET error:", e);
    return NextResponse.json({ error: "تعذّر جلب الشركاء" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const deny = requireAdmin(req);
  if (deny) return deny;
  try {
    const { code: rawCode, officeName, contactName, phone, commissionType, commissionValue, notes } = await req.json();
    const code = String(rawCode ?? "").trim().toLowerCase();
    if (!REF_CODE_PATTERN.test(code)) return NextResponse.json({ error: "الكود: أحرف/أرقام إنجليزية (2-32)" }, { status: 400 });
    if (!officeName || !phone) return NextResponse.json({ error: "اسم المكتب والجوال إلزاميان" }, { status: 400 });
    const type = commissionType === "percent" ? "percent" : "fixed";
    const value = Number(commissionValue);
    if (!Number.isFinite(value) || value <= 0) return NextResponse.json({ error: "قيمة العمولة غير صحيحة" }, { status: 400 });

    const sb = getSupabase();
    if (!sb) throw new Error("db");
    const { data, error } = await sb.from("referral_partners").insert({
      code, office_name: String(officeName).slice(0, 120),
      contact_name: String(contactName ?? "").slice(0, 120) || null,
      phone: String(phone).slice(0, 20),
      commission_type: type, commission_value: value,
      notes: String(notes ?? "").slice(0, 300) || null,
    }).select("*").single();
    if (error) {
      if (error.code === "23505") return NextResponse.json({ error: "هذا الكود مستخدم لشريك آخر" }, { status: 409 });
      throw new Error(error.message);
    }
    return NextResponse.json({ ok: true, partner: data });
  } catch (e) {
    console.error("admin-partners POST error:", e);
    return NextResponse.json({ error: "تعذّر إضافة الشريك" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const deny = requireAdmin(req);
  if (deny) return deny;
  try {
    const { id, action, isActive } = await req.json();
    if (!id) return NextResponse.json({ error: "المعرّف مطلوب" }, { status: 400 });
    const sb = getSupabase();
    if (!sb) throw new Error("db");

    if (action === "toggle") {
      await sb.from("referral_partners").update({ is_active: Boolean(isActive) }).eq("id", id);
      return NextResponse.json({ ok: true });
    }
    if (action === "mark-paid") {
      // تعليم كل عمولات الشريك المستحقة كمصروفة
      const { data: partner } = await sb.from("referral_partners").select("code").eq("id", id).single();
      if (!partner) return NextResponse.json({ error: "الشريك غير موجود" }, { status: 404 });
      const now = new Date().toISOString();
      await sb.from("reports").update({ commission_status: "paid", commission_paid_at: now })
        .eq("ref_code", partner.code).eq("commission_status", "pending");
      await sb.from("b2b_subscriptions").update({ commission_status: "paid", commission_paid_at: now })
        .eq("ref_code", partner.code).eq("commission_status", "pending");
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "إجراء غير معروف" }, { status: 400 });
  } catch (e) {
    console.error("admin-partners PATCH error:", e);
    return NextResponse.json({ error: "تعذّر تنفيذ الإجراء" }, { status: 500 });
  }
}
