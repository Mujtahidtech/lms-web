"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { CreditCard, ShoppingCart } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/src/shared/ui";
import type { ApiError } from "@/src/shared/api";
import { useSessionStore } from "@/src/shared/lib/store";
import { useShell } from "@/src/widgets/app-shell";
import { fetchCourses, type Course } from "@/src/entities/course";
import { createCourseOrder, formatCents } from "@/src/entities/payment";
import { fetchGuardianChildren } from "@/src/entities/guardian";

function useOrderError() {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  return (e: unknown): string => {
    const err = e as ApiError | null;
    if (!err || typeof err !== "object" || !("status" in err)) return tc("connectionError");
    if (err.code === "COURSE_IS_FREE") return t("errors.COURSE_IS_FREE");
    if (err.code === "FORBIDDEN") return t("errors.FORBIDDEN");
    if (err.code === "NOT_FOUND") return t("errors.NOT_FOUND");
    return err.message || tc("connectionError");
  };
}

/**
 * Creates a real course order (POST /billing/course-orders) and routes to the
 * order page where checkout + status live. For a student the order is for
 * themselves; for a guardian the caller passes the linked child's id (the
 * backend verifies the link). Price always comes from the course's
 * price_cents — never from the client.
 */
export function useBuyCourse(courseId: string) {
  const router = useRouter();
  const messageFor = useOrderError();
  const [error, setError] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: (studentUserId?: string) => createCourseOrder(courseId, studentUserId),
    onSuccess: (res) => router.push(`/app/billing/orders/${res.order.id}`),
    onError: (e) => setError(messageFor(e)),
  });
  return { buy: (studentUserId?: string) => { setError(null); mut.mutate(studentUserId); }, pending: mut.isPending, error };
}

/** Compact buy button for catalog cards (student buying for themselves). */
export function BuyCourseButton({ course }: { course: Pick<Course, "id" | "price_cents"> }) {
  const t = useTranslations("billing");
  const { buy, pending, error } = useBuyCourse(course.id);
  return (
    <span className="block">
      <Button className="w-full" onClick={() => buy()} disabled={pending}>
        <CreditCard className="h-4 w-4" aria-hidden /> {pending ? t("processing") : t("buyNow")} · {formatCents(course.price_cents)} {t("currency")}
      </Button>
      {error && <span className="mt-2 block text-xs text-accent-live" role="alert">{error}</span>}
    </span>
  );
}

/**
 * Full purchase panel for the not-enrolled state of the learn page.
 * Resolves the course (title + real price) from the tenant catalog; a student
 * buys for themselves, a guardian first picks one of their linked children.
 * Renders nothing for staff or when the course is free / not in the catalog.
 */
export function BuyCoursePanel({ courseId }: { courseId: string }) {
  const t = useTranslations("billing");
  const { isStudent, memberships } = useShell();
  const tenantId = useSessionStore((s) => s.tenantId);
  const isGuardian = memberships.length === 0;
  const [childId, setChildId] = useState("");
  const { buy, pending, error } = useBuyCourse(courseId);

  const catalogQ = useQuery({
    queryKey: ["academics", "courses", tenantId],
    queryFn: fetchCourses,
    retry: false,
    enabled: isStudent || isGuardian,
  });
  const childrenQ = useQuery({
    queryKey: ["guardians", "children"],
    queryFn: fetchGuardianChildren,
    retry: false,
    enabled: isGuardian,
  });

  if (!isStudent && !isGuardian) return null;
  if (catalogQ.isLoading) return <Skeleton className="h-32 rounded-2xl" />;
  const course = catalogQ.data?.courses.find((c) => c.id === courseId);
  if (!course || course.price_cents <= 0) return null;
  const children = childrenQ.data?.children ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingCart className="h-5 w-5 text-primary" aria-hidden /> {t("buyCourseTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">{t("buyCourseHint")}</p>
        <p className="flex items-baseline gap-2">
          <span className="font-semibold">{course.title}</span>
          <span className="ms-auto text-lg font-bold text-primary">{formatCents(course.price_cents)} {t("currency")}</span>
        </p>
        {isGuardian && (
          childrenQ.isLoading ? <Skeleton className="h-10 w-full" /> : children.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noLinkedChildren")}</p>
          ) : (
            <span className="block">
              <label htmlFor="buy-child" className="mb-1 block text-sm font-semibold">{t("buyForChild")}</label>
              <select
                id="buy-child"
                value={childId}
                onChange={(e) => setChildId(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm"
              >
                <option value="">{t("chooseChild")}</option>
                {children.map((c) => <option key={c.student.id} value={c.student.id}>{c.student.name}</option>)}
              </select>
            </span>
          )
        )}
        {error && <p className="text-sm text-accent-live" role="alert">{error}</p>}
        <Button
          className="w-full"
          disabled={pending || (isGuardian && !childId)}
          onClick={() => buy(isGuardian ? childId : undefined)}
        >
          <CreditCard className="h-4 w-4" aria-hidden /> {pending ? t("processing") : t("buyNow")}
        </Button>
      </CardContent>
    </Card>
  );
}
