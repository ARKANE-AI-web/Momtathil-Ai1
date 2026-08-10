import ResetClient from "./reset-client";

export const dynamic = "force-dynamic";

export default function ResetPage({ searchParams }: { searchParams: { token?: string } }) {
  return <ResetClient token={searchParams.token ?? ""} />;
}
