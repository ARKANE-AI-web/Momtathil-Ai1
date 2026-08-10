import type { Metadata, Viewport } from "next";
import "./globals.css";
import ReferralCapture from "@/components/ReferralCapture";

export const metadata: Metadata = {
  title: "مُمتثِل AI — افحص امتثال منشأتك مجاناً في دقائق",
  description:
    "تدقيق امتثال آلي للمنشآت السعودية: بلدي، قوى، حماية البيانات، الزكاة والضريبة، الغذاء والدواء، الدفاع المدني. الفحص مجاني — تدفع فقط لفتح التقرير الكامل.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800;900&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body><ReferralCapture />{children}</body>
    </html>
  );
}
