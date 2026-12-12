"use client";
import { useParams } from "next/navigation";
import { AdminTenantDetailPage } from "@/src/pages/admin";

export default function Page() {
  const params = useParams<{ tenantId: string }>();
  return <AdminTenantDetailPage tenantId={params?.tenantId ?? ""} />;
}
