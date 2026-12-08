"use client";
import { useParams } from "next/navigation";
import { GuardianChildPage } from "@/src/pages/guardian";

export default function Page() {
  const params = useParams<{ studentId: string }>();
  return <GuardianChildPage studentId={params?.studentId ?? ""} />;
}
