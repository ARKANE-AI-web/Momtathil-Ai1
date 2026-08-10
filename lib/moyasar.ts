/**
 * تكامل بوابة ميسّر (Moyasar) — سيرفر فقط.
 * إنشاء فاتورة دفع + التحقق من الدفع بإعادة جلب العملية من API ميسّر مباشرة
 * (لا يُعتمد على أي بيانات قادمة من المتصفح كدليل على الدفع).
 */

const MOYASAR_API = "https://api.moyasar.com/v1";

// صيغة صارمة لأي معرّف يُدرج في روابط API ميسّر (يمنع حقن مسارات/أحرف)
const ID_PATTERN = /^[a-zA-Z0-9_-]{6,64}$/;

function assertValidId(id: string, kind: string): void {
  if (typeof id !== "string" || !ID_PATTERN.test(id)) {
    throw new Error(`معرّف ${kind} غير صالح`);
  }
}

// السعر يُقرأ من متغير البيئة (هللات) مع قيمة افتراضية 199 ريالاً
const envPrice = Number(process.env.REPORT_PRICE_HALALAS);
export const REPORT_PRICE_HALALAS =
  Number.isInteger(envPrice) && envPrice > 0 ? envPrice : 19900;
export const REPORT_PRICE_SAR = REPORT_PRICE_HALALAS / 100;

function secret(): string | null {
  return process.env.MOYASAR_SECRET_KEY || null;
}

export const isMoyasarConfigured = Boolean(secret());

function authHeader(): string {
  return "Basic " + Buffer.from(`${secret()}:`).toString("base64");
}

export interface MoyasarInvoice {
  id: string;
  url: string;
  status: string;
}

/** إنشاء فاتورة دفع وإرجاع رابطها (بارامتر refCode اختياري — بدونه نفس المخرج القديم بالحرف) */
export async function createInvoice(reportId: string, accessToken: string, opts?: { refCode?: string | null }): Promise<MoyasarInvoice> {
  if (!secret()) throw new Error("MOYASAR_SECRET_KEY غير مضبوط");
  assertValidId(reportId, "التقرير");
  assertValidId(accessToken, "الوصول");
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const rid = encodeURIComponent(reportId);
  const tok = encodeURIComponent(accessToken);
  const metadata: Record<string, string> = { report_id: reportId };
  if (opts?.refCode) metadata.ref_code = opts.refCode;
  const res = await fetch(`${MOYASAR_API}/invoices`, {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: REPORT_PRICE_HALALAS,
      currency: "SAR",
      description: `مُمتثِل AI — فتح التقرير الكامل (${reportId.slice(0, 8)})`,
      callback_url: `${siteUrl}/report/${rid}?payment=return&token=${tok}`,
      success_url: `${siteUrl}/report/${rid}?payment=return&token=${tok}`,
      back_url: `${siteUrl}/report/${rid}?token=${tok}`,
      metadata,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Moyasar invoice failed (${res.status}): ${body}`);
  }
  const invoice = (await res.json()) as MoyasarInvoice & { payments?: Array<{ id: string }> };
  return { id: invoice.id, url: invoice.url, status: invoice.status };
}

/** إنشاء فاتورة دفع لباقة شركات (إضافة جديدة — لا يغيّر سلوك createInvoice القائم) */
export async function createB2bInvoice(opts: {
  amountHalalas: number;
  description: string;
  successUrl: string;
  backUrl: string;
  metadata: Record<string, string>;
}): Promise<MoyasarInvoice> {
  if (!secret()) throw new Error("MOYASAR_SECRET_KEY غير مضبوط");
  const res = await fetch(`${MOYASAR_API}/invoices`, {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: opts.amountHalalas,
      currency: "SAR",
      description: opts.description.slice(0, 200),
      callback_url: opts.successUrl,
      success_url: opts.successUrl,
      back_url: opts.backUrl,
      metadata: opts.metadata,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Moyasar b2b invoice failed (${res.status}): ${body}`);
  }
  const invoice = (await res.json()) as MoyasarInvoice;
  return { id: invoice.id, url: invoice.url, status: invoice.status };
}

export interface VerifiedPayment {
  id: string;
  status: string;
  amount: number;
  currency: string;
  metadata?: Record<string, string>;
  invoice_id?: string;
}

/** جلب عملية دفع من ميسّر للتحقق منها */
export async function fetchPayment(paymentId: string): Promise<VerifiedPayment> {
  if (!secret()) throw new Error("MOYASAR_SECRET_KEY غير مضبوط");
  assertValidId(paymentId, "الدفع");
  const res = await fetch(`${MOYASAR_API}/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: authHeader() },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Moyasar payment fetch failed (${res.status}): ${body}`);
  }
  return (await res.json()) as VerifiedPayment;
}

/** جلب فاتورة للتحقق من دفعها (عندما يرسل الـ webhook فاتورة) */
export async function fetchInvoice(invoiceId: string): Promise<VerifiedPayment & { payments?: VerifiedPayment[] }> {
  if (!secret()) throw new Error("MOYASAR_SECRET_KEY غير مضبوط");
  assertValidId(invoiceId, "الفاتورة");
  const res = await fetch(`${MOYASAR_API}/invoices/${encodeURIComponent(invoiceId)}`, {
    headers: { Authorization: authHeader() },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Moyasar invoice fetch failed (${res.status}): ${body}`);
  }
  return (await res.json()) as VerifiedPayment & { payments?: VerifiedPayment[] };
}
