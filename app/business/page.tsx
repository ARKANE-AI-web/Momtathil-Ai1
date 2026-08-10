import PackagesClient from "./packages-client";

export const dynamic = "force-dynamic";

export default function BusinessPage({ searchParams }: { searchParams: { renew?: string } }) {
  return <PackagesClient renew={searchParams.renew === "1"} />;
}
