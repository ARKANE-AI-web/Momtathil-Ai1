import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getSupabase } from "@/lib/supabase";

export const runtime = "nodejs";

/**
 * GET /api/admin/orders?from=&to=&status=&format=csv
 * طلبات الأفراد المدفوعة + اشتراكات الشركات — موحّدة في قائمة واحدة.
 */
export async function GET(req: NextRequest) {
  const deny = requireAdmin(req);
  if (deny) return deny;

  try {
    const sb = getSupabase();
    if (!sb) throw new Error("db");
    const sp = req.nextUrl.searchParams;
    const from = sp.get("from");
    const to = sp.get("to");

    let indQ = sb.from("reports")
      .select("created_at, report_data, ref_code, commission_amount, commission_status, payment_id, b2b_user_id")
      .eq("payment_status", "paid")
      .order("created_at", { ascending: false }).limit(500);
    if (from) indQ = indQ.gte("created_at", from);
    if (to) indQ = indQ.lte("created_at", `${to}T23:59:59`);

    const { data: indRows } = await indQ;

    const { data: b2bRows } = await sb.from("b2b_subscriptions")
      .select("created_at, package, price_paid, credits_total, ref_code, commission_amount, commission_status, b2b_users(office_name, email)")
      .order("created_at", { ascending: false }).limit(200);

    const orders = [
      ...(indRows ?? []).filter((r) => !r.b2b_user_id).map((r) => ({
        date: r.created_at,
        customer: (r.report_data as { businessName?: string })?.businessName ?? "—",
        type: "تقرير فردي",
        amount: 199,
        refCode: r.ref_code ?? "",
        commission: r.commission_amount ?? 0,
        commissionStatus: r.commission_status ?? "",
        paymentId: r.payment_id ?? "",
      })),
      ...(b2bRows ?? []).map((s: Record<string, unknown>) => {
        const u = s.b2b_users as { office_name?: string; email?: string } | null;
        return {
          date: s.created_at as string,
          customer: `${u?.office_name ?? "—"} (${u?.email ?? ""})`,
          type: `باقة ${s.package}`,
          amount: Number(s.price_paid),
          refCode: (s.ref_code as string) ?? "",
          commission: Number(s.commission_amount ?? 0),
          commissionStatus: (s.commission_status as string) ?? "",
          paymentId: "",
        };
      }),
    ].sort((a, b) => String(b.date).localeCompare(String(a.date)));

    if (sp.get("format") === "csv") {
      const header = "التاريخ,العميل,النوع,المبلغ,كود الإحالة,العمولة,حالة العمولة\n";
      const body = orders.map((o) =>
        [o.date, `"${o.customer.replace(/"/g, '""')}"`, o.type, o.amount, o.refCode, o.commission, o.commissionStatus].join(",")
      ).join("\n");
      return new NextResponse("﻿" + header + body, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": "attachment; filename=orders.csv",
        },
      });
    }

    return NextResponse.json({ orders });
  } catch (e) {
    console.error("admin-orders error:", e);
    return NextResponse.json({ error: "تعذّر جلب الطلبات" }, { status: 500 });
  }
}
