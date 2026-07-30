"use client";

import Link from "next/link";
import CheckForm from "@/components/check-form";

export default function CheckPage() {
  return (
    <>
      <div className="app-bar">
        <div className="brand">
          <svg className="seal-mark" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="18" stroke="#C9A55E" strokeWidth="1.5"/><path d="M14 20.5l4 4 8-9" stroke="#E3C892" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          مُمتثِل <span className="ai">AI</span>
        </div>
        <Link href="/" className="app-close" aria-label="إغلاق">✕</Link>
      </div>
      <CheckForm />
    </>
  );
}
