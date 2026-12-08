"use client";
import { useParams } from "next/navigation";
import { AdminVerificationDetailPage } from "@/src/pages/admin";

export default function Page() {
  const params = useParams<{ tenantId: string }>();
  return <AdminVerificationDetailPage tenantId={params?.tenantId ?? ""} />;
}
