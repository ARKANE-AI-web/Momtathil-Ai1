import Link from "next/link";

export default function AdminNav({ active }: { active: "stats" | "orders" | "partners" | "b2b" }) {
  return (
    <div className="adm-nav">
      <Link href="/admin" className={active === "stats" ? "act" : ""}>الإحصاءات</Link>
      <Link href="/admin/orders" className={active === "orders" ? "act" : ""}>الطلبات</Link>
      <Link href="/admin/partners" className={active === "partners" ? "act" : ""}>الشركاء</Link>
      <Link href="/admin/b2b" className={active === "b2b" ? "act" : ""}>المكاتب</Link>
    </div>
  );
}
