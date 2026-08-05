/**
 * أنواع بيانات التقرير المشتركة (سيرفر فقط).
 * ملاحظة: توليد ملف PDF يتم الآن من متصفح العميل (طباعة/حفظ PDF من صفحة التقرير)
 * بعد تجارب فشل Chromium على بيئة Vercel — لا يوجد توليد PDF في السيرفر.
 */

interface PdfViolation {
  id: string; authority: string; title: string; severity: string;
  displayedFine: string; reference: string; sourceUrl: string; remediation: string; when: string;
}
interface PdfChecklistItem { authority: string; item: string; status: "ok" | "fail" | "na" }

export interface PdfReportData {
  answers?: Record<string, string | number>;
  score?: number;
  counts?: { critical: number; high: number; medium: number; low?: number; compliant: number };
  violations?: PdfViolation[];
  checklist?: PdfChecklistItem[];
  businessName?: string;
  createdAt?: string;
}
