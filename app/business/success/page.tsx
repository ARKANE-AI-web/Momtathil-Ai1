import SuccessClient from "./success-client";

export const dynamic = "force-dynamic";

export default function SuccessPage({ searchParams }: { searchParams: { id?: string } }) {
  return <SuccessClient checkoutId={searchParams.id ?? ""} />;
}
