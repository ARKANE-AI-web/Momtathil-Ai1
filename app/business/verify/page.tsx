import Link from "next/link";
import B2bCodeForm from "@/components/b2b-code-form";

export const dynamic = "force-dynamic";

export default function VerifyPage({ searchParams }: { searchParams: { email?: string; package?: string } }) {
  const email = (searchParams.email ?? "").trim();
  const pkg = searchParams.package ?? "";
  const nextUrl = pkg ? `/business/checkout?package=${encodeURIComponent(pkg)}` : "/business/portal";

  if (!email) {
    return (
      <div className="stage bz-stage">
        <div className="form-head"><h2>تفعيل البريد</h2><p>الرابط غير مكتمل</p></div>
        <p className="bz-note"><Link href="/business/signup">أنشئ حساباً</Link> أو <Link href="/business/login">سجّل دخولك</Link></p>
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
        endpoint="/api/b2b/verify"
        title="فعّل بريدك"
        subtitle="خطوة أخيرة قبل بوابتك"
        nextUrl={nextUrl}
      />
    </>
  );
}
