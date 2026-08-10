import SignupClient from "./signup-client";

export const dynamic = "force-dynamic";

export default function SignupPage({ searchParams }: { searchParams: { package?: string } }) {
  return <SignupClient preselectedPackage={searchParams.package ?? ""} />;
}
