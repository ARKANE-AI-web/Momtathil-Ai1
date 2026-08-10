/**
 * نواة حسابات الشركات — سيرفر فقط.
 * الجلسات والرموز والأجهزة الموثوقة والباقات وخصم الرصيد.
 * كل شيء عبر service_role. لا تُطبع أسرار في اللوقات أبداً.
 */
import { createHash, randomBytes, timingSafeEqual } from "crypto";
import bcrypt from "bcryptjs";
import { getSupabase } from "@/lib/supabase";

// ---------- الباقات (السعر من الخادم فقط — ممنوع قبول مبلغ من المتصفح) ----------
export interface B2bPackage {
  id: string;
  name: string;
  credits: number;
  priceHalalas: number;
  priceSar: number;
  perReportSar: number;
  individualValueSar: number;
  popular?: boolean;
  hidden?: boolean; // باقة اختبار — لا تُعرض في صفحة الباقات
}

export const B2B_PACKAGES: B2bPackage[] = [
  { id: "starter", name: "الباقة الأولى", credits: 20, priceHalalas: 190000, priceSar: 1900, perReportSar: 95, individualValueSar: 3980 },
  { id: "growth", name: "النمو", credits: 50, priceHalalas: 395000, priceSar: 3950, perReportSar: 79, individualValueSar: 9950, popular: true },
  { id: "pro", name: "الاحترافية", credits: 150, priceHalalas: 890000, priceSar: 8900, perReportSar: 59, individualValueSar: 29850 },
  // باقة اختبار مخفية (ريال واحد / فحص واحد) — للتحقق من سلسلة الدفع دون مبلغ كبير
  { id: "test", name: "باقة اختبار", credits: 1, priceHalalas: 100, priceSar: 1, perReportSar: 1, individualValueSar: 199, hidden: true },
];

export function getB2bPackage(id: string): B2bPackage | null {
  return B2B_PACKAGES.find((p) => p.id === id) ?? null;
}

export const SAUDI_PHONE = /^(?:\+9665|9665|05|5)[0-9]{8}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const REF_CODE_PATTERN = /^[a-zA-Z0-9_-]{2,32}$/;

// ---------- مفاتيح مشتقة (لا متغيرات بيئة جديدة) ----------
function deriveSecret(purpose: string): string {
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY || "local-dev-secret";
  return createHash("sha256").update(`${base}|momtathil-b2b-${purpose}-v1`).digest("hex");
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

export function randomToken(): string {
  return randomBytes(32).toString("base64url");
}

export function generateCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// ---------- كلمات المرور ----------
export async function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string): Promise<boolean> {
  try { return await bcrypt.compare(pw, hash); } catch { return false; }
}

// ---------- أنواع ----------
export interface B2bUser {
  id: string; email: string; password_hash: string;
  office_name: string; brand_name: string;
  contact_name: string | null; phone: string | null; cr_number: string | null;
  logo_path: string | null;
  email_verified: boolean; is_active: boolean; created_at: string;
}

export interface B2bSubscription {
  id: string; user_id: string; package: string;
  credits_total: number; credits_used: number;
  price_paid: number; moyasar_payment_id: string | null;
  ref_code: string | null;
  commission_amount: number | null; commission_status: string | null;
  expires_reminder_sent: boolean | null;
  starts_at: string; expires_at: string; is_active: boolean; created_at: string;
}

function sbOrThrow() {
  const sb = getSupabase();
  if (!sb) throw new Error("قاعدة البيانات غير مربوطة");
  return sb;
}

// ---------- المستخدمون ----------
export async function findUserByEmail(email: string): Promise<B2bUser | null> {
  const sb = sbOrThrow();
  const { data } = await sb.from("b2b_users").select("*").eq("email", email.toLowerCase()).maybeSingle();
  return (data as B2bUser) ?? null;
}

export async function createUser(u: {
  email: string; passwordHash: string; officeName: string; brandName: string;
  contactName: string; phone: string; crNumber?: string | null; logoPath?: string | null;
}): Promise<B2bUser> {
  const sb = sbOrThrow();
  const { data, error } = await sb.from("b2b_users").insert({
    email: u.email.toLowerCase(),
    password_hash: u.passwordHash,
    office_name: u.officeName,
    brand_name: u.brandName,
    contact_name: u.contactName,
    phone: u.phone,
    cr_number: u.crNumber ?? null,
    logo_path: u.logoPath ?? null,
    email_verified: false,
  }).select("*").single();
  if (error) {
    if (error.code === "23505") throw Object.assign(new Error("EMAIL_TAKEN"), { code: "EMAIL_TAKEN" });
    throw new Error(`b2b user create failed: ${error.message}`);
  }
  return data as B2bUser;
}

// ---------- رموز التحقق ----------
const CODE_TTL_MIN = 15;
const RESET_TTL_MIN = 60;
const MAX_ATTEMPTS = 5;

function codeHash(raw: string, userId: string, purpose: string): string {
  return sha256(`${raw}|${userId}|${purpose}|${deriveSecret("codes")}`);
}

/** إصدار رمز جديد — يُبطل كل الرموز السابقة لنفس الغرض */
export async function issueCode(userId: string, purpose: "signup" | "new_device" | "reset", rawValue?: string): Promise<{ raw: string; ttlMinutes: number }> {
  const sb = sbOrThrow();
  await sb.from("b2b_verification_codes")
    .update({ consumed_at: new Date().toISOString() })
    .eq("user_id", userId).eq("purpose", purpose).is("consumed_at", null);
  const raw = rawValue ?? generateCode();
  const ttl = purpose === "reset" ? RESET_TTL_MIN : CODE_TTL_MIN;
  const { error } = await sb.from("b2b_verification_codes").insert({
    user_id: userId,
    code_hash: codeHash(raw, userId, purpose),
    purpose,
    expires_at: new Date(Date.now() + ttl * 60_000).toISOString(),
  });
  if (error) throw new Error(`issue code failed: ${error.message}`);
  return { raw, ttlMinutes: ttl };
}

/** تحقق من رمز — يحسب المحاولات ويُبطل بعد ٥، ويستهلك عند النجاح */
export async function consumeCode(userId: string, purpose: string, raw: string): Promise<"ok" | "wrong" | "expired" | "locked" | "none"> {
  const sb = sbOrThrow();
  const { data: rows } = await sb.from("b2b_verification_codes").select("*")
    .eq("user_id", userId).eq("purpose", purpose).is("consumed_at", null)
    .order("created_at", { ascending: false }).limit(1);
  const row = rows?.[0];
  if (!row) return "none";
  if (new Date(row.expires_at).getTime() < Date.now()) return "expired";
  if ((row.attempts ?? 0) >= MAX_ATTEMPTS) return "locked";
  const expected = Buffer.from(row.code_hash, "utf8");
  const provided = Buffer.from(codeHash(raw, userId, purpose), "utf8");
  const match = expected.length === provided.length && timingSafeEqual(expected, provided);
  if (!match) {
    await sb.from("b2b_verification_codes").update({ attempts: (row.attempts ?? 0) + 1 }).eq("id", row.id);
    return "wrong";
  }
  await sb.from("b2b_verification_codes").update({ consumed_at: new Date().toISOString() }).eq("id", row.id);
  return "ok";
}

/** فحص صلاحية رمز (لصفحة reset قبل عرض النموذج) دون استهلاكه */
export async function peekCode(userId: string, purpose: string, raw: string): Promise<boolean> {
  const sb = sbOrThrow();
  const { data: rows } = await sb.from("b2b_verification_codes").select("code_hash, expires_at, attempts")
    .eq("user_id", userId).eq("purpose", purpose).is("consumed_at", null)
    .order("created_at", { ascending: false }).limit(1);
  const row = rows?.[0];
  if (!row) return false;
  if (new Date(row.expires_at).getTime() < Date.now()) return false;
  const expected = Buffer.from(row.code_hash, "utf8");
  const provided = Buffer.from(codeHash(raw, userId, purpose), "utf8");
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}

/** إيجاد المستخدم من رمز استعادة (البحث عن مستخدم يطابق التجزئة) */
export async function findUserByResetToken(raw: string): Promise<B2bUser | null> {
  const sb = sbOrThrow();
  const { data: rows } = await sb.from("b2b_verification_codes").select("user_id, code_hash, expires_at, attempts")
    .eq("purpose", "reset").is("consumed_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false }).limit(50);
  for (const row of rows ?? []) {
    const expected = Buffer.from(row.code_hash, "utf8");
    const provided = Buffer.from(codeHash(raw, row.user_id, "reset"), "utf8");
    if (expected.length === provided.length && timingSafeEqual(expected, provided)) {
      const { data: u } = await sb.from("b2b_users").select("*").eq("id", row.user_id).single();
      return (u as B2bUser) ?? null;
    }
  }
  return null;
}

// ---------- الجلسات ----------
export const SESSION_DAYS = 30;
export const SESSION_COOKIE = "mob2b";
export const DEVICE_COOKIE = "mobdev";
export const DEVICE_DAYS = 365;

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const sb = sbOrThrow();
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600_000);
  const { error } = await sb.from("b2b_sessions").insert({
    user_id: userId, token_hash: sha256(token), expires_at: expiresAt.toISOString(),
  });
  if (error) throw new Error(`session create failed: ${error.message}`);
  return { token, expiresAt };
}

export async function getSessionUser(token: string | undefined | null): Promise<B2bUser | null> {
  if (!token) return null;
  const sb = sbOrThrow();
  const { data: s } = await sb.from("b2b_sessions").select("user_id, expires_at")
    .eq("token_hash", sha256(token)).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (!s) return null;
  const { data: u } = await sb.from("b2b_users").select("*").eq("id", s.user_id).eq("is_active", true).single();
  return (u as B2bUser) ?? null;
}

export async function destroySessions(userId: string): Promise<void> {
  const sb = sbOrThrow();
  await sb.from("b2b_sessions").delete().eq("user_id", userId);
}

// ---------- الأجهزة الموثوقة ----------
export async function isTrustedDevice(userId: string, deviceToken: string | undefined | null): Promise<boolean> {
  if (!deviceToken) return false;
  const sb = sbOrThrow();
  const { data } = await sb.from("b2b_trusted_devices").select("id")
    .eq("user_id", userId).eq("device_token_hash", sha256(deviceToken)).maybeSingle();
  if (data) {
    sb.from("b2b_trusted_devices").update({ last_seen_at: new Date().toISOString() }).eq("id", data.id).then(() => {});
    return true;
  }
  return false;
}

/** تسجيل جهاز موثوق — حد أقصى ١٠، الأقدم يُزال */
export async function trustDevice(userId: string, userAgent: string | null): Promise<string> {
  const sb = sbOrThrow();
  const token = randomToken();
  const { error } = await sb.from("b2b_trusted_devices").insert({
    user_id: userId, device_token_hash: sha256(token), user_agent: userAgent?.slice(0, 300) ?? null,
  });
  if (error) throw new Error(`trust device failed: ${error.message}`);
  const { data: devices } = await sb.from("b2b_trusted_devices").select("id")
    .eq("user_id", userId).order("created_at", { ascending: false });
  if ((devices?.length ?? 0) > 10) {
    const excess = (devices ?? []).slice(10).map((d) => d.id);
    await sb.from("b2b_trusted_devices").delete().in("id", excess);
  }
  return token;
}

export async function listDevices(userId: string) {
  const sb = sbOrThrow();
  const { data } = await sb.from("b2b_trusted_devices").select("id, user_agent, last_seen_at, created_at")
    .eq("user_id", userId).order("last_seen_at", { ascending: false });
  return data ?? [];
}

export async function destroyDevices(userId: string): Promise<void> {
  const sb = sbOrThrow();
  await sb.from("b2b_trusted_devices").delete().eq("user_id", userId);
}

// ---------- الاشتراكات ----------
export async function getActiveSubscription(userId: string): Promise<B2bSubscription | null> {
  const sb = sbOrThrow();
  const today = new Date().toISOString().slice(0, 10);
  const { data } = await sb.from("b2b_subscriptions").select("*")
    .eq("user_id", userId).eq("is_active", true).gte("expires_at", today)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  return (data as B2bSubscription) ?? null;
}

/** أحدث اشتراك حتى لو منتهياً (للبوابة وضع الاطلاع) */
export async function getLatestSubscription(userId: string): Promise<B2bSubscription | null> {
  const sb = sbOrThrow();
  const { data } = await sb.from("b2b_subscriptions").select("*")
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return (data as B2bSubscription) ?? null;
}

/** خصم ذرّي عبر دالة قاعدة البيانات — يرجع credits_used الجديد أو null */
export async function deductCredit(subscriptionId: string): Promise<number | null> {
  const sb = sbOrThrow();
  const { data, error } = await sb.rpc("b2b_deduct_credit", { p_subscription_id: subscriptionId });
  if (error) throw new Error(`deduct failed: ${error.message}`);
  return typeof data === "number" ? data : null;
}

export async function refundCredit(subscriptionId: string): Promise<void> {
  const sb = sbOrThrow();
  await sb.rpc("b2b_refund_credit", { p_subscription_id: subscriptionId });
}

// ---------- الإحالة ----------
export async function getActivePartner(code: string) {
  if (!REF_CODE_PATTERN.test(code)) return null;
  const sb = sbOrThrow();
  const { data } = await sb.from("referral_partners").select("*").eq("code", code).eq("is_active", true).maybeSingle();
  return data ?? null;
}

export function computeCommission(partner: { commission_type: string; commission_value: number }, amountSar: number): number {
  if (partner.commission_type === "percent") return Math.round(amountSar * (partner.commission_value / 100) * 100) / 100;
  return partner.commission_value;
}
