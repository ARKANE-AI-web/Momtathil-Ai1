/**
 * مصادقة لوحة الأدمن — باسكود من env + توكن موقّع HMAC في httpOnly cookie (٧ أيام).
 * لا يُخزَّن شيء في المتصفح غير الكوكي. لا يُطبع الباسكود في أي لوق.
 */
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";

export const ADMIN_COOKIE = "moadm";
const TOKEN_TTL_SEC = 7 * 24 * 3600;

function signingKey(): string {
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY || "local-dev-secret";
  return createHash("sha256").update(`${base}|momtathil-admin-v2`).digest("hex");
}

export function adminPasscode(): string {
  return (process.env.ADMIN_DASHBOARD_KEY || process.env.ADMIN_PASSCODE || "").trim();
}

export function checkPasscode(provided: string): boolean {
  const expected = adminPasscode();
  if (!expected || !provided) return false;
  const a = Buffer.from(provided.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

function sign(payload: string): string {
  return createHmac("sha256", signingKey()).update(payload).digest("hex");
}

export function issueAdminToken(): string {
  const exp = String(Math.floor(Date.now() / 1000) + TOKEN_TTL_SEC);
  return `${exp}.${sign(exp)}`;
}

export function verifyAdminToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig) return false;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return false;
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(sign(exp), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function isAdmin(req: NextRequest): boolean {
  return verifyAdminToken(req.cookies.get(ADMIN_COOKIE)?.value);
}

export function setAdminCookie(res: NextResponse): void {
  res.cookies.set(ADMIN_COOKIE, issueAdminToken(), {
    httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: TOKEN_TTL_SEC,
  });
}

export function clearAdminCookie(res: NextResponse): void {
  res.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
}

export function requireAdmin(req: NextRequest): NextResponse | null {
  if (!isAdmin(req)) return NextResponse.json({ error: "غير مصرّح" }, { status: 401 });
  return null;
}
