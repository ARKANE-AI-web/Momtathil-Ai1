import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, getActiveSubscription, getLatestSubscription, listDevices, SESSION_COOKIE } from "@/lib/b2b";
import { getSupabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/b2b/me — بيانات البوابة: الحساب + الاشتراك + التقارير + الأجهزة */
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req.cookies.get(SESSION_COOKIE)?.value);
    if (!user) return NextResponse.json({ error: "غير مسجّل" }, { status: 401 });

    const sb = getSupabase();
    if (!sb) throw new Error("db");

    const [activeSub, latestSub, devices, reportsRes] = await Promise.all([
      getActiveSubscription(user.id),
      getLatestSubscription(user.id),
      listDevices(user.id),
      sb.from("reports").select("id, access_token, report_data, created_at")
        .eq("b2b_user_id", user.id).order("created_at", { ascending: false }).limit(100),
    ]);

    const reports = (reportsRes.data ?? []).map((r) => {
      const rd = (r.report_data ?? {}) as { businessName?: string; score?: number };
      return {
        id: r.id,
        token: r.access_token,
        facility: rd.businessName ?? "—",
        score: typeof rd.score === "number" ? rd.score : null,
        created_at: r.created_at,
      };
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email, officeName: user.office_name, brandName: user.brand_name,
        contactName: user.contact_name, phone: user.phone, crNumber: user.cr_number,
        hasLogo: Boolean(user.logo_path), emailVerified: user.email_verified,
      },
      subscription: activeSub,
      latestSubscription: latestSub,
      reports,
      devices,
    });
  } catch (e) {
    console.error("b2b-me error:", e);
    return NextResponse.json({ error: "تعذّر جلب البيانات — حاول مجدداً" }, { status: 500 });
  }
}
