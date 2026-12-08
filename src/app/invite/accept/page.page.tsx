import { InviteAcceptPage } from "@/src/pages/invite-accept";

export default async function InviteAcceptRoute({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const params = await searchParams;
  return <InviteAcceptPage token={params.token ?? null} />;
}
