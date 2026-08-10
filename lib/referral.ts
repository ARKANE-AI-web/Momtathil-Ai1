/**
 * تسجيل عمولات الإحالة على تقارير الأفراد — سيرفر فقط.
 * العمولة على المدفوع فقط، وتحسب حتى لو خرجت نتيجة العميل سليمة.
 */
import { getSupabase } from "@/lib/supabase";
import { getActivePartner, computeCommission } from "@/lib/b2b";

export async function recordIndividualCommission(reportId: string, refCode: string, amountSar: number): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const partner = await getActivePartner(refCode);
  if (!partner) return;
  const commission = computeCommission(partner, amountSar);
  // تحديث شرطي — لا يُكتب فوق عمولة مسجلة (idempotent عند تكرار الـwebhook)
  await sb.from("reports")
    .update({ ref_code: refCode, commission_amount: commission, commission_status: "pending" })
    .eq("id", reportId)
    .or("ref_code.is.null,commission_amount.eq.0");
}
