import Link from "next/link";
import B2bCodeForm from "@/components/b2b-code-form";

export const dynamic = "force-dynamic";

export default function VerifyDevicePage({ searchParams }: { searchParams: { email?: string } }) {
  const email = (searchParams.email ?? "").trim();

  if (!email) {
    return (
      <div className="stage bz-stage">
        <div className="form-head"><h2>توثيق جهاز جديد</h2><p>الرابط غير مكتمل</p></div>
        <p className="bz-note"><Link href="/business/login">سجّل دخولك أولاً</Link></p>
      </div>
    );
  }

  return (
    <>
      <div className="app-bar">
        <Link href="/" className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          مُمتثِل <span className="ai">AI</span>
        </Link>
      </div>
      <B2bCodeForm
        email={email}
        endpoint="/api/b2b/verify-device"
        title="جهاز جديد — توثيق إضافي"
        subtitle="نحمي حسابك: هذا الجهاز غير معروف لدينا"
        nextUrl="/business/portal"
      />
    </>
  );
}
