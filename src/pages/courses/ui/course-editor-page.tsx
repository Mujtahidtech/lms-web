"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, Archive, Rocket, Trash2 } from "lucide-react";
import { Button, Card, CardContent, Input, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { fetchMembers } from "@/src/entities/tenant";
import {
  archiveCourse, createCourse, deleteCourse, fetchCourse, publishCourse, updateCourse, type Course,
} from "@/src/entities/course";
import { CourseStatusBadge, PriceText } from "./course-bits";
import { ContentBuilder } from "./content-builder";
import { AccessCodesTab } from "./access-codes-tab";
import { CourseStudentsTab } from "./course-students-tab";

const selectCls = "min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm";
const textareaCls = "w-full rounded-lg border border-border bg-surface px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const PRICING_TYPES = ["free", "bundle", "monthly", "per_lecture"] as const;
type Tab = "details" | "content" | "codes" | "students";

export function CourseEditorPage() {
  const params = useParams<{ id?: string }>();
  const courseId = params?.id;
  return courseId ? <CourseEditor courseId={courseId} /> : <CourseCreate />;
}

// --- Create mode: details form only; success routes into the full editor. ----
function CourseCreate() {
  const t = useTranslations("courses");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: createCourse,
    onSuccess: (res) => router.replace(`/app/courses/${res.course.id}`),
    onError: (e: { message?: string }) => setError(e?.message ?? t("notFound")),
  });
  return (
    <div className="space-y-6">
      <BackLink />
      <h1 className="text-2xl font-bold">{t("create")}</h1>
      <CourseDetailsForm
        submitLabel={t("form.saveCreate")}
        pending={mut.isPending}
        error={error}
        onSubmit={(body) => mut.mutate(body)}
      />
    </div>
  );
}

// --- Edit mode: header + status actions + tabs. -------------------------------
function CourseEditor({ courseId }: { courseId: string }) {
  const t = useTranslations("courses");
  const tc = useTranslations("common");
  const router = useRouter();
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("details");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const q = useQuery({
    queryKey: ["academics", "course", courseId, tenantId],
    queryFn: () => fetchCourse(courseId),
    retry: false,
  });
  const course = q.data?.course;

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["academics", "course", courseId] });
    qc.invalidateQueries({ queryKey: ["academics", "courses"] });
  };
  const onErr = (e: { message?: string }) => setError(e?.message ?? tc("serverError"));

  const saveMut = useMutation({
    mutationFn: (body: Parameters<typeof updateCourse>[1]) => updateCourse(courseId, body),
    onSuccess: () => { setSaved(true); setError(null); invalidateAll(); },
    onError: onErr,
  });
  const publishMut = useMutation({ mutationFn: () => publishCourse(courseId), onSuccess: invalidateAll, onError: onErr });
  const archiveMut = useMutation({ mutationFn: () => archiveCourse(courseId), onSuccess: invalidateAll, onError: onErr });
  const deleteMut = useMutation({
    mutationFn: () => deleteCourse(courseId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["academics", "courses"] }); router.replace("/app/courses"); },
    onError: onErr,
  });

  if (q.isLoading) return <Skeleton className="h-72 rounded-2xl" />;
  if (q.isError || !course) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Card><CardContent className="py-6 text-center text-sm text-muted-foreground">{t("notFound")}</CardContent></Card>
      </div>
    );
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "details", label: t("tabs.details") },
    { key: "content", label: t("tabs.content") },
    { key: "codes", label: t("tabs.codes") },
    { key: "students", label: t("tabs.students") },
  ];

  return (
    <div className="space-y-6">
      <BackLink />
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">
            {course.title} <CourseStatusBadge status={course.status} />
          </h1>
          <p className="text-sm text-muted-foreground">
            {[course.subject, course.grade_level].filter(Boolean).join(" — ")} · <PriceText course={course} />
          </p>
        </div>
        <span className="ms-auto flex flex-wrap gap-2">
          {course.status !== "published" && (
            <Button variant="live" onClick={() => publishMut.mutate()} disabled={publishMut.isPending}>
              <Rocket className="h-4 w-4" aria-hidden /> {t("publish")}
            </Button>
          )}
          {course.status !== "archived" && (
            <Button variant="outline" disabled={archiveMut.isPending}
              onClick={() => { if (window.confirm(t("archiveConfirm", { name: course.title }))) archiveMut.mutate(); }}>
              <Archive className="h-4 w-4" aria-hidden /> {t("archive")}
            </Button>
          )}
          <Button variant="outline" className="text-accent-live" disabled={deleteMut.isPending}
            onClick={() => { if (window.confirm(t("deleteConfirm", { name: course.title }))) deleteMut.mutate(); }}>
            <Trash2 className="h-4 w-4" aria-hidden /> {t("delete")}
          </Button>
        </span>
      </div>
      {course.status === "published" && <p className="text-xs text-muted-foreground">{t("unpublishNote")}</p>}
      {error && <p className="text-sm text-accent-live" role="alert">{error}</p>}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label={course.title}>
        {tabs.map((tb) => (
          <Button key={tb.key} variant={tab === tb.key ? "primary" : "outline"} size="sm" role="tab" aria-selected={tab === tb.key} onClick={() => setTab(tb.key)}>
            {tb.label}
          </Button>
        ))}
      </div>

      {tab === "details" && (
        <CourseDetailsForm
          course={course}
          submitLabel={tc("save")}
          pending={saveMut.isPending}
          error={null}
          savedNote={saved ? t("form.saved") : null}
          onSubmit={(body) => { setSaved(false); saveMut.mutate(body); }}
        />
      )}
      {tab === "content" && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t("units.title")}</h2>
          <ContentBuilder courseId={courseId} />
        </section>
      )}
      {tab === "codes" && <AccessCodesTab courseId={courseId} />}
      {tab === "students" && <CourseStudentsTab courseId={courseId} />}
    </div>
  );
}

function BackLink() {
  const t = useTranslations("courses");
  return (
    <Link href="/app/courses" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
      <ArrowRight className="h-4 w-4 rtl:rotate-0 ltr:rotate-180" aria-hidden /> {t("backToList")}
    </Link>
  );
}

// --- Shared details form (create + edit). Price is entered in EGP and stored
//     as price_cents (÷100 display rule lives in course-bits/PriceText). -------
function CourseDetailsForm({ course, submitLabel, pending, error, savedNote, onSubmit }: {
  course?: Course;
  submitLabel: string;
  pending: boolean;
  error: string | null;
  savedNote?: string | null;
  onSubmit: (body: {
    title: string; description: string | null; subject: string | null; grade_level: string | null;
    teacher_user_id: string | null; pricing_type: string; price_cents: number; sequential_lock: boolean;
  }) => void;
}) {
  const t = useTranslations("courses");
  const tenantId = useSessionStore((s) => s.tenantId);
  const [title, setTitle] = useState(course?.title ?? "");
  const [description, setDescription] = useState(course?.description ?? "");
  const [subject, setSubject] = useState(course?.subject ?? "");
  const [grade, setGrade] = useState(course?.grade_level ?? "");
  const [teacherId, setTeacherId] = useState(course?.teacher_user_id ?? "");
  const [pricingType, setPricingType] = useState(course?.pricing_type ?? "free");
  const [priceEgp, setPriceEgp] = useState(course ? String(course.price_cents / 100) : "0");
  const [sequential, setSequential] = useState(course?.sequential_lock ?? true);

  useEffect(() => {
    if (!course) return;
    setTitle(course.title);
    setDescription(course.description ?? "");
    setSubject(course.subject ?? "");
    setGrade(course.grade_level ?? "");
    setTeacherId(course.teacher_user_id ?? "");
    setPricingType(course.pricing_type);
    setPriceEgp(String(course.price_cents / 100));
    setSequential(course.sequential_lock);
  }, [course]);

  const membersQ = useQuery({ queryKey: ["tenancy", "members", tenantId], queryFn: fetchMembers, retry: false });
  const teachers = (membersQ.data?.members ?? []).filter((m) => ["owner", "manager", "teacher", "independent", "assistant"].includes(m.role));

  return (
    <Card>
      <CardContent className="py-5">
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            onSubmit({
              title: title.trim(),
              description: description.trim() || null,
              subject: subject.trim() || null,
              grade_level: grade.trim() || null,
              teacher_user_id: teacherId || null,
              pricing_type: pricingType,
              price_cents: pricingType === "free" ? 0 : Math.max(0, Math.round((Number(priceEgp) || 0) * 100)),
              sequential_lock: sequential,
            });
          }}
        >
          <div className="sm:col-span-2">
            <label htmlFor="course-title" className="mb-1.5 block text-sm font-semibold">{t("form.title")}</label>
            <Input id="course-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="course-desc" className="mb-1.5 block text-sm font-semibold">{t("form.description")}</label>
            <textarea id="course-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className={textareaCls} />
          </div>
          <div>
            <label htmlFor="course-subject" className="mb-1.5 block text-sm font-semibold">{t("form.subject")}</label>
            <Input id="course-subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div>
            <label htmlFor="course-grade" className="mb-1.5 block text-sm font-semibold">{t("form.grade")}</label>
            <Input id="course-grade" value={grade} onChange={(e) => setGrade(e.target.value)} />
          </div>
          <div>
            <label htmlFor="course-teacher" className="mb-1.5 block text-sm font-semibold">{t("form.teacher")}</label>
            <select id="course-teacher" value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className={selectCls}>
              <option value="">{t("form.teacherNone")}</option>
              {teachers.map((m) => (
                <option key={m.user_id} value={m.user_id}>{m.name ?? m.mobile ?? m.user_id}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="course-pricing" className="mb-1.5 block text-sm font-semibold">{t("form.pricingType")}</label>
            <select id="course-pricing" value={pricingType} onChange={(e) => setPricingType(e.target.value)} className={selectCls}>
              {PRICING_TYPES.map((pt) => (
                <option key={pt} value={pt}>{t(`pricing.${pt}` as "pricing.free")}</option>
              ))}
            </select>
          </div>
          {pricingType !== "free" && (
            <div>
              <label htmlFor="course-price" className="mb-1.5 block text-sm font-semibold">{t("form.price")}</label>
              <Input id="course-price" type="number" min={0} step="0.5" value={priceEgp} onChange={(e) => setPriceEgp(e.target.value)} dir="ltr" />
            </div>
          )}
          <label className="flex items-start gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={sequential} onChange={(e) => setSequential(e.target.checked)} className="mt-1" />
            <span>{t("form.sequential")}</span>
          </label>
          <p className="text-xs text-muted-foreground sm:col-span-2">{t("coverNote")}</p>
          {error && <p className="text-sm text-accent-live sm:col-span-2" role="alert">{error}</p>}
          {savedNote && <p className="text-sm font-semibold text-accent-teal sm:col-span-2" role="status">{savedNote}</p>}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={pending || !title.trim()}>{submitLabel}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
