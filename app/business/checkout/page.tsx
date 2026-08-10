import CheckoutClient from "./checkout-client";

export const dynamic = "force-dynamic";

export default function CheckoutPage({ searchParams }: { searchParams: { package?: string } }) {
  return <CheckoutClient packageId={searchParams.package ?? ""} />;
}
