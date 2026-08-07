import { createClient, SupabaseClient } from "@supabase/supabase-js";

/**
 * عميل Supabase بمفتاح service_role — سيرفر فقط، لا يُستورد في المتصفح.
 * المخزن المؤقت داخل الذاكرة متاح للتطوير المحلي فقط (NODE_ENV=development).
 * في الإنتاج: غياب إعدادات Supabase خطأ فادح يوقف الإقلاع — لا سقوط صامت
 * على تخزين مؤقت يفقد التقارير ومدفوعاتها عند كل إعادة تشغيل.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const isSupabaseConfigured = Boolean(url && serviceKey);

const isProduction = process.env.NODE_ENV === "production";
const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";

if (isProduction && !isBuildPhase && !isSupabaseConfigured) {
  throw new Error(
    "إعدادات Supabase غير مكتملة في بيئة الإنتاج — اضبط NEXT_PUBLIC_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY قبل تشغيل المنصة. التخزين المؤقت في الذاكرة متاح للتطوير المحلي فقط."
  );
}

export const isMemoryStore = !isSupabaseConfigured;

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    client = createClient(url as string, serviceKey as string, {
      auth: { persistSession: false },
    });
  }
  return client;
}

/* ── مخزن مؤقت للتطوير المحلي فقط ── */
const memLeads = new Map<string, LeadRow>();
const memReports = new Map<string, ReportRow>();
const memBusinesses = new Map<string, BusinessRow>();

export interface LeadRow {
  id: string;
  contact: string;
  score: number;
  violations_count: number;
  created_at?: string;
}

export interface BusinessRow {
  id: string;
  lead_contact: string;
  business_name: string;
  activity: string;
  created_at?: string;
}

export interface ReportRow {
  id: string;
  lead_id: string;
  business_id?: string | null;
  access_token: string;
  payment_id: string | null;
  payment_status: string;
  report_data: Record<string, unknown>;
  created_at?: string;
}

function uuid(): string {
  return crypto.randomUUID();
}

/** رمز وصول عشوائي 32 حرفاً — يطابق صيغة التحقق ^[a-zA-Z0-9_-]{6,64}$ */
export function generateAccessToken(): string {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_";
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let token = "";
  for (let i = 0; i < 32; i++) token += chars[bytes[i] % chars.length];
  return token;
}

export async function insertLead(contact: string, score: number, violationsCount: number): Promise<string> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from("leads")
      .insert({ contact, score, violations_count: violationsCount })
      .select("id")
      .single();
    if (error) throw new Error(`leads insert failed: ${error.message}`);
    return data.id as string;
  }
  const id = uuid();
  memLeads.set(id, { id, contact, score, violations_count: violationsCount, created_at: new Date().toISOString() });
  return id;
}

/** إنشاء منشأة جديدة أو إرجاع القائمة لنفس جهة الاتصال والاسم */
export async function findOrCreateBusiness(
  leadContact: string,
  businessName: string,
  activity: string
): Promise<string> {
  const sb = getSupabase();
  if (sb) {
    const { data: existing } = await sb
      .from("businesses")
      .select("id")
      .eq("lead_contact", leadContact)
      .eq("business_name", businessName)
      .limit(1)
      .maybeSingle();
    if (existing) return existing.id as string;
    const { data, error } = await sb
      .from("businesses")
      .insert({ lead_contact: leadContact, business_name: businessName, activity })
      .select("id")
      .single();
    if (error) throw new Error(`businesses insert failed: ${error.message}`);
    return data.id as string;
  }
  let foundId: string | null = null;
  memBusinesses.forEach((b) => {
    if (b.lead_contact === leadContact && b.business_name === businessName) foundId = b.id;
  });
  if (foundId) return foundId;
  const id = uuid();
  memBusinesses.set(id, {
    id,
    lead_contact: leadContact,
    business_name: businessName,
    activity,
    created_at: new Date().toISOString(),
  });
  return id;
}

export async function insertReport(
  leadId: string,
  businessId: string | null,
  accessToken: string,
  reportData: Record<string, unknown>
): Promise<string> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from("reports")
      .insert({
        lead_id: leadId,
        business_id: businessId,
        access_token: accessToken,
        payment_id: null,
        payment_status: "unpaid",
        report_data: reportData,
      })
      .select("id")
      .single();
    if (error) throw new Error(`reports insert failed: ${error.message}`);
    return data.id as string;
  }
  const id = uuid();
  memReports.set(id, {
    id,
    lead_id: leadId,
    business_id: businessId,
    access_token: accessToken,
    payment_id: null,
    payment_status: "unpaid",
    report_data: reportData,
    created_at: new Date().toISOString(),
  });
  return id;
}

/** جلب التقرير دون تحقق — للاستخدام الداخلي فقط (الـ webhook) */
export async function getReportInternal(id: string): Promise<ReportRow | null> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.from("reports").select("*").eq("id", id).single();
    if (error) return null;
    return data as ReportRow;
  }
  return memReports.get(id) ?? null;
}

export type ReportAccess =
  | { ok: true; report: ReportRow }
  | { ok: false; status: 403 | 404 };

/**
 * كل مسار يعرض بيانات تقرير يمرّ من هنا:
 * 404 لمعرّف غير موجود، 403 لرمز وصول غائب أو غير مطابق.
 */
export async function getSecureReport(id: string, token: string | null): Promise<ReportAccess> {
  const report = await getReportInternal(id);
  if (!report) return { ok: false, status: 404 };
  if (!token || token !== report.access_token) return { ok: false, status: 403 };
  return { ok: true, report };
}

/** بادئة تمييز مرجع الفاتورة المخزَّن مؤقتاً في payment_id قبل الدفع */
export const INVOICE_REF_PREFIX = "invoice:";

/**
 * تخزين معرّف فاتورة ميسّر في التقرير غير المدفوع (بصيغة invoice:<id>)
 * حتى يتمكن مسار التحقق عند العودة من سؤال ميسّر عنها مباشرة.
 * عند تأكيد الدفع يستبدل markReportPaid القيمة بمعرّف عملية الدفع الحقيقي.
 */
export async function setReportInvoiceRef(id: string, invoiceId: string): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb
      .from("reports")
      .update({ payment_id: INVOICE_REF_PREFIX + invoiceId })
      .eq("id", id)
      .eq("payment_status", "unpaid");
    if (error) throw new Error(`reports invoice-ref update failed: ${error.message}`);
    return;
  }
  const r = memReports.get(id);
  if (r && r.payment_status === "unpaid") {
    memReports.set(id, { ...r, payment_id: INVOICE_REF_PREFIX + invoiceId });
  }
}

export async function markReportPaid(id: string, paymentId: string): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb
      .from("reports")
      .update({ payment_status: "paid", payment_id: paymentId })
      .eq("id", id);
    if (error) throw new Error(`reports update failed: ${error.message}`);
    return;
  }
  const r = memReports.get(id);
  if (r) memReports.set(id, { ...r, payment_status: "paid", payment_id: paymentId });
}

/* ── إحصاءات لوحة الأدمن — سيرفر فقط، تُستدعى بعد التحقق من مفتاح الأدمن ── */

export interface AdminRecentSale {
  business: string;
  activity: string;
  score: number | null;
  created_at: string | null;
}

export interface AdminStats {
  totalLeads: number;
  totalReports: number;
  paidReports: number;
  unpaidReports: number;
  recentSales: AdminRecentSale[];
}

/** أرقام حقيقية من قاعدة البيانات فقط — لا قيم افتراضية ولا مختلقة */
export async function getAdminStats(): Promise<AdminStats> {
  const sb = getSupabase();
  if (sb) {
    const count = async (table: string, filter?: { col: string; val: string }) => {
      // بدون head:true — طلبات HEAD تُخفي نص الخطأ من PostgREST ونعرف السبب الحقيقي
      let q = sb.from(table).select("id", { count: "exact" }).limit(0);
      if (filter) q = q.eq(filter.col, filter.val);
      const { count: c, error } = await q;
      if (error) throw new Error(`${table} count failed: ${error.message} (${error.code ?? "no-code"})`);
      return c ?? 0;
    };

    const [totalLeads, totalReports, paidReports] = await Promise.all([
      count("leads"),
      count("reports"),
      count("reports", { col: "payment_status", val: "paid" }),
    ]);

    // آخر 10 مبيعات مؤكدة
    const { data: paidRows, error: paidErr } = await sb
      .from("reports")
      .select("business_id, report_data, created_at")
      .eq("payment_status", "paid")
      .order("created_at", { ascending: false })
      .limit(10);
    if (paidErr) throw new Error(`recent sales failed: ${paidErr.message}`);

    const bizIds = Array.from(new Set((paidRows ?? []).map((r) => r.business_id).filter(Boolean))) as string[];
    const bizMap = new Map<string, { business_name: string; activity: string }>();
    if (bizIds.length) {
      const { data: bizRows } = await sb.from("businesses").select("id, business_name, activity").in("id", bizIds);
      (bizRows ?? []).forEach((b) => bizMap.set(b.id, { business_name: b.business_name, activity: b.activity }));
    }

    const recentSales: AdminRecentSale[] = (paidRows ?? []).map((r) => {
      const biz = r.business_id ? bizMap.get(r.business_id) : undefined;
      const rd = (r.report_data ?? {}) as { businessName?: string; score?: number; answers?: { activity?: string } };
      return {
        business: biz?.business_name ?? rd.businessName ?? "—",
        activity: biz?.activity ?? rd.answers?.activity ?? "—",
        score: typeof rd.score === "number" ? rd.score : null,
        created_at: r.created_at ?? null,
      };
    });

    return { totalLeads, totalReports, paidReports, unpaidReports: totalReports - paidReports, recentSales };
  }

  // مخزن الذاكرة — التطوير المحلي فقط
  const reports = Array.from(memReports.values());
  const paid = reports.filter((r) => r.payment_status === "paid")
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const recentSales: AdminRecentSale[] = paid.slice(0, 10).map((r) => {
    const biz = r.business_id ? memBusinesses.get(r.business_id) : undefined;
    const rd = (r.report_data ?? {}) as { businessName?: string; score?: number };
    return {
      business: biz?.business_name ?? rd.businessName ?? "—",
      activity: biz?.activity ?? "—",
      score: typeof rd.score === "number" ? rd.score : null,
      created_at: r.created_at ?? null,
    };
  });
  return {
    totalLeads: memLeads.size,
    totalReports: reports.length,
    paidReports: paid.length,
    unpaidReports: reports.length - paid.length,
    recentSales,
  };
}

export interface BusinessWithLatest {
  id: string;
  business_name: string;
  activity: string;
  created_at?: string;
  latestScore: number | null;
  latestReportId: string | null;
  latestCreatedAt: string | null;
}

/** لوحة المنشآت: منشآت جهة الاتصال مع أحدث درجة لكل منشأة */
export async function listBusinessesByContact(contact: string): Promise<BusinessWithLatest[]> {
  const sb = getSupabase();
  if (sb) {
    const { data: businesses, error } = await sb
      .from("businesses")
      .select("*")
      .eq("lead_contact", contact)
      .order("created_at", { ascending: false });
    if (error) throw new Error(`businesses list failed: ${error.message}`);
    const result: BusinessWithLatest[] = [];
    for (const b of (businesses ?? []) as BusinessRow[]) {
      const { data: reports } = await sb
        .from("reports")
        .select("id, report_data, created_at")
        .eq("business_id", b.id)
        .order("created_at", { ascending: false })
        .limit(1);
      const latest = (reports ?? [])[0] as { id: string; report_data: { score?: number }; created_at: string } | undefined;
      result.push({
        id: b.id,
        business_name: b.business_name,
        activity: b.activity,
        created_at: b.created_at,
        latestScore: typeof latest?.report_data?.score === "number" ? latest.report_data.score : null,
        latestReportId: latest?.id ?? null,
        latestCreatedAt: latest?.created_at ?? null,
      });
    }
    return result;
  }
  const result: BusinessWithLatest[] = [];
  memBusinesses.forEach((b) => {
    if (b.lead_contact !== contact) return;
    const reports = Array.from(memReports.values())
      .filter((r) => r.business_id === b.id)
      .sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));
    const latestRow = reports[0] as ReportRow | undefined;
    const score = latestRow?.report_data?.score;
    result.push({
      id: b.id,
      business_name: b.business_name,
      activity: b.activity,
      created_at: b.created_at,
      latestScore: typeof score === "number" ? score : null,
      latestReportId: latestRow?.id ?? null,
      latestCreatedAt: latestRow?.created_at ?? null,
    });
  });
  return result;
}
