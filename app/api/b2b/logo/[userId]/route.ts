import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";

export const runtime = "nodejs";

const ID_PATTERN = /^[0-9a-f-]{36}$/i;

/**
 * GET /api/b2b/logo/[userId] — يبث شعار المكتب من bucket غير عام عبر service_role.
 * الشعار ليس سراً (يظهر على التقارير) — التخزين خاص والعرض عبر هذا المسار فقط.
 */
export async function GET(req: NextRequest, { params }: { params: { userId: string } }) {
  try {
    if (!ID_PATTERN.test(params.userId)) return new NextResponse(null, { status: 404 });
    const sb = getSupabase();
    if (!sb) return new NextResponse(null, { status: 404 });

    const { data: user } = await sb.from("b2b_users").select("logo_path").eq("id", params.userId).maybeSingle();
    if (!user?.logo_path || !user.logo_path.startsWith(`${params.userId}/`)) {
      return new NextResponse(null, { status: 404 });
    }

    const { data, error } = await sb.storage.from("b2b-logos").download(user.logo_path);
    if (error || !data) return new NextResponse(null, { status: 404 });

    const ext = user.logo_path.split(".").pop();
    const type = ext === "svg" ? "image/svg+xml" : ext === "jpg" ? "image/jpeg" : "image/png";
    return new NextResponse(data.stream() as never, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
