import { NextRequest, NextResponse } from "next/server";
import { getSecureReport } from "@/lib/supabase";

export const runtime = "nodejs";

interface BadgeReportData {
  score?: number;
  answers?: Record<string, string | number>;
  businessName?: string;
  createdAt?: string;
}

const ACTIVITY_LABEL: Record<string, string> = {
  "تجزئة": "بيع بالتجزئة",
  "مطعم": "مطعم / كافيه",
  "تجميل": "صالون / تجميل",
  "خدمات": "مكتب خدمات",
  "مستودع": "مستودع / تخزين",
  "الكتروني": "تجارة إلكترونية",
  "اخرى": "أخرى",
};

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function scoreColor(score: number): string {
  if (score >= 80) return "#178A57";
  if (score >= 60) return "#B9941E";
  if (score >= 40) return "#CF7726";
  return "#BE352D";
}

function formatDate(iso?: string): string {
  try {
    return new Intl.DateTimeFormat("ar-SA", { year: "numeric", month: "long", day: "numeric" }).format(
      iso ? new Date(iso) : new Date()
    );
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/**
 * GET /api/report/[id]/badge?token=...
 * شارة SVG قابلة للتحميل — تتطلب رمز الوصول وحالة دفع مؤكدة.
 */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.nextUrl.searchParams.get("token");
  const access = await getSecureReport(params.id, token);
  if (!access.ok) {
    return NextResponse.json(
      { error: access.status === 404 ? "التقرير غير موجود" : "رمز الوصول غير صحيح أو مفقود" },
      { status: access.status }
    );
  }
  const report = access.report;
  if (report.payment_status !== "paid") {
    return NextResponse.json({ error: "الشارة متاحة بعد إتمام الدفع فقط" }, { status: 402 });
  }

  const rd = (report.report_data ?? {}) as BadgeReportData;
  const score = rd.score ?? 0;
  const activity = ACTIVITY_LABEL[String(rd.answers?.activity ?? "")] ?? String(rd.answers?.activity ?? "—");
  const business = String(rd.businessName ?? rd.answers?.businessName ?? "منشأة");
  const date = formatDate(rd.createdAt ?? report.created_at);
  const color = scoreColor(score);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360" direction="rtl">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#06130F"/>
      <stop offset="1" stop-color="#0B1E18"/>
    </linearGradient>
  </defs>
  <rect width="640" height="360" rx="24" fill="url(#bg)"/>
  <rect x="10" y="10" width="620" height="340" rx="18" fill="none" stroke="#C9A55E" stroke-opacity="0.5" stroke-width="1.5"/>

  <!-- الختم -->
  <g transform="translate(556,66)">
    <circle r="40" fill="none" stroke="#C9A55E" stroke-width="2" stroke-dasharray="4 5"/>
    <circle r="30" fill="none" stroke="#15A07C" stroke-width="1.5"/>
    <path d="M-13 1 l9 9 l18 -19" fill="none" stroke="#E3C892" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>

  <!-- الهوية -->
  <text x="596" y="142" text-anchor="middle" font-family="Tajawal, 'IBM Plex Sans Arabic', sans-serif" font-size="20" font-weight="800" fill="#F5F7F4">مُمتثِل <tspan fill="#C9A55E">AI</tspan></text>
  <text x="596" y="164" text-anchor="middle" font-family="Tajawal, sans-serif" font-size="10.5" fill="#9DB3AA">ARKANE AI</text>

  <!-- بيانات المنشأة -->
  <text x="600" y="212" text-anchor="end" font-family="Tajawal, sans-serif" font-size="17" font-weight="700" fill="#F5F7F4">${esc(business)}</text>
  <text x="600" y="238" text-anchor="end" font-family="Tajawal, sans-serif" font-size="12.5" fill="#9DB3AA">النشاط: ${esc(activity)}</text>
  <text x="600" y="260" text-anchor="end" font-family="Tajawal, sans-serif" font-size="12.5" fill="#9DB3AA">تاريخ التقييم: ${esc(date)}</text>

  <!-- الدرجة -->
  <g transform="translate(110,190)">
    <circle r="72" fill="none" stroke="#122B22" stroke-width="10"/>
    <circle r="72" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round"
      stroke-dasharray="${(2 * Math.PI * 72 * score / 100).toFixed(1)} ${(2 * Math.PI * 72).toFixed(1)}"
      transform="rotate(-90)"/>
    <text y="14" text-anchor="middle" font-family="Tajawal, sans-serif" font-size="46" font-weight="900" fill="${color}">${score}</text>
    <text y="38" text-anchor="middle" font-family="Tajawal, sans-serif" font-size="12" fill="#9DB3AA">مؤشر الامتثال / 100</text>
  </g>

  <line x1="60" y1="300" x2="580" y2="300" stroke="#C9A55E" stroke-opacity="0.35" stroke-width="1"/>
  <text x="320" y="326" text-anchor="middle" font-family="Tajawal, sans-serif" font-size="11" fill="#8A978F">تقييم إرشادي — ليس شهادة رسمية ولا صادراً عن جهة حكومية</text>
  <text x="320" y="344" text-anchor="middle" font-family="Tajawal, sans-serif" font-size="9.5" fill="#5E6F66">مُمتثِل AI — منصة مستقلة لتدقيق الامتثال | ARKANE AI</text>
</svg>`;

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="momtathil-badge-${report.id.slice(0, 8)}.svg"`,
      "Cache-Control": "no-store",
    },
  });
}
