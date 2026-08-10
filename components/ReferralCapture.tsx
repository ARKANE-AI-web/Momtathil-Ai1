"use client";

import { useEffect } from "react";

/**
 * يلتقط ?ref= من الرابط ويحفظه في كوكي mref (٣٠ يوماً).
 * first-touch: لا يكتب فوق كوكي موجود.
 */
export default function ReferralCapture() {
  useEffect(() => {
    try {
      const ref = new URLSearchParams(window.location.search).get("ref");
      if (!ref || !/^[a-zA-Z0-9_-]{2,32}$/.test(ref)) return;
      if (document.cookie.split("; ").some((c) => c.startsWith("mref="))) return;
      const maxAge = 30 * 24 * 3600;
      document.cookie = `mref=${encodeURIComponent(ref)}; max-age=${maxAge}; path=/; samesite=lax`;
    } catch { /* تجاهل */ }
  }, []);
  return null;
}
