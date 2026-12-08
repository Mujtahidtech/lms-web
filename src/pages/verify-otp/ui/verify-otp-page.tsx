"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { VerifyOtpForm } from "@/src/features/auth";

function Inner() {
  const params = useSearchParams();
  const [mobile, setMobile] = useState<string | null>(() => params?.get("mobile") ?? null);
  useEffect(() => {
    if (!mobile) {
      try { setMobile(sessionStorage.getItem("sml-pending-mobile")); } catch {}
    }
  }, [mobile]);
  if (!mobile) {
    return (
      <div className="text-center">
        <p className="text-muted-foreground">…</p>
        <Link href="/login" className="font-semibold text-primary hover:underline">/login</Link>
      </div>
    );
  }
  return <VerifyOtpForm mobile={mobile} />;
}

export function VerifyOtpPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center px-4 py-10">
      <Suspense fallback={null}><Inner /></Suspense>
    </main>
  );
}
