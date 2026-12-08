"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  ArrowRight, CheckCircle2, ExternalLink, FileText, Lock, PlayCircle,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import type { ApiError } from "@/src/shared/api";
import {
  completeLesson, fetchCourseContent, fetchCourseProgress, fetchSignedVideoUrl,
  recordLessonProgress, type Lesson, type SignedVideoUrl,
} from "@/src/entities/course";
import { ProgressBar } from "./course-bits";
import { RedeemCodeForm } from "./redeem-code-form";
import { BuyCoursePanel } from "@/src/features/pay-order";

/** Student learning view: GET /courses/{id}/content (units, lessons, lock flags)
 *  + GET /courses/{id}/progress. Video plays through the short-lived signed URL
 *  whose `watermark` claim (the student's mobile) is rendered over the player. */
export function CourseLearnPage() {
  const params = useParams<{ id: string }>();
  const courseId = params?.id ?? "";
  const t = useTranslations("courses");
  const tc = useTranslations("common");
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const contentQ = useQuery({
    queryKey: ["academics", "content", courseId, tenantId],
    queryFn: () => fetchCourseContent(courseId),
    retry: false,
  });
  const progressQ = useQuery({
    queryKey: ["academics", "progress", courseId, tenantId],
    queryFn: () => fetchCourseProgress(courseId),
    retry: false,
    enabled: contentQ.isSuccess,
  });

  const course = contentQ.data?.course;
  const units = useMemo(
    () => [...(course?.units ?? [])].sort((a, b) => a.sort - b.sort)
      .map((u) => ({ ...u, lessons: [...u.lessons].sort((a, b) => a.sort - b.sort) })),
    [course]
  );
  const completedIds = useMemo(
    () => new Set((progressQ.data?.lessons ?? []).filter((p) => p.completed_at).map((p) => p.lesson_id)),
    [progressQ.data]
  );
  const allLessons = units.flatMap((u) => u.lessons);
  const selected: Lesson | null =
    allLessons.find((l) => l.id === selectedId) ?? allLessons.find((l) => !completedIds.has(l.id) && !l.locked) ?? allLessons[0] ?? null;

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["academics", "progress", courseId] });
    qc.invalidateQueries({ queryKey: ["academics", "content", courseId] });
    qc.invalidateQueries({ queryKey: ["academics", "my-courses"] });
  };
  const completeMut = useMutation({
    mutationFn: (lessonId: string) => completeLesson(lessonId),
    onSuccess: invalidate,
  });

  if (contentQ.isLoading) return <Skeleton className="h-96 rounded-2xl" />;
  if (contentQ.isError || !course) {
    const code = (contentQ.error as ApiError | null)?.code;
    return (
      <div className="space-y-4">
        <BackLink />
        <Card>
          <CardContent className="space-y-3 py-6 text-center">
            <p className="text-sm text-muted-foreground">
              {code === "NOT_ENROLLED" ? t("learnPage.notEnrolled") : tc("connectionError")}
            </p>
            {code !== "NOT_ENROLLED" && <Button variant="outline" onClick={() => contentQ.refetch()}>{tc("tryAgain")}</Button>}
          </CardContent>
        </Card>
        {code === "NOT_ENROLLED" && (
          <>
            <BuyCoursePanel courseId={courseId} />
            <RedeemCodeForm />
          </>
        )}
      </div>
    );
  }

  const progress = progressQ.data;
  return (
    <div className="space-y-6">
      <BackLink />
      <div>
        <h1 className="text-2xl font-bold">{course.title}</h1>
        {(course.subject || course.grade_level) && (
          <p className="text-sm text-muted-foreground">{[course.subject, course.grade_level].filter(Boolean).join(" — ")}</p>
        )}
      </div>

      <Card>
        <CardContent className="space-y-2 py-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">{t("learnPage.progressTitle")}</span>
            <span className="text-muted-foreground">
              {progress ? `${progress.completed_lessons}/${progress.total_lessons} — ${Math.round(progress.percentage)}%` : "—"}
            </span>
          </div>
          <ProgressBar percentage={progress?.percentage ?? 0} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        {/* Contents sidebar */}
        <Card className="h-fit">
          <CardHeader><CardTitle className="text-base">{t("learnPage.contents")}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {units.map((unit) => (
              <div key={unit.id}>
                <h3 className="mb-1.5 text-sm font-bold">{unit.title}</h3>
                <ul className="space-y-1">
                  {unit.lessons.map((lesson) => {
                    const done = completedIds.has(lesson.id);
                    const active = selected?.id === lesson.id;
                    return (
                      <li key={lesson.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(lesson.id)}
                          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-sm transition-colors ${active ? "bg-primary/10 font-semibold text-primary" : "hover:bg-background"}`}
                          aria-current={active ? "true" : undefined}
                        >
                          {lesson.locked
                            ? <Lock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                            : done
                              ? <CheckCircle2 className="h-4 w-4 shrink-0 text-accent-teal" aria-hidden />
                              : <PlayCircle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
                          <span className="flex-1">{lesson.title}</span>
                          {lesson.is_free_preview && <Badge variant="teal">{t("lessons.freeBadge")}</Badge>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Lesson viewer */}
        <div>
          {!selected ? (
            <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">{t("learnPage.selectLesson")}</CardContent></Card>
          ) : selected.locked ? (
            <Card>
              <CardContent className="space-y-2 py-10 text-center">
                <Lock className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden />
                <h2 className="font-bold">{selected.title}</h2>
                <p className="text-sm text-muted-foreground">{t("learnPage.lockedMsg")}</p>
              </CardContent>
            </Card>
          ) : (
            <LessonViewer
              key={selected.id}
              lesson={selected}
              completed={completedIds.has(selected.id)}
              completing={completeMut.isPending}
              onComplete={() => completeMut.mutate(selected.id)}
              onProgress={invalidate}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function BackLink() {
  const t = useTranslations("courses");
  return (
    <Link href="/app/courses" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
      <ArrowRight className="h-4 w-4 ltr:rotate-180" aria-hidden /> {t("learnPage.back")}
    </Link>
  );
}

function LessonViewer({ lesson, completed, completing, onComplete, onProgress }: {
  lesson: Lesson;
  completed: boolean;
  completing: boolean;
  onComplete: () => void;
  onProgress: () => void;
}) {
  const t = useTranslations("courses");
  const videoAsset = (lesson.assets ?? []).find((a) => a.type === "video");
  const fileAsset = (lesson.assets ?? []).find((a) => a.type === "file" || a.type === "image");
  const contentUrl = lesson.content && /^https?:\/\//i.test(lesson.content.trim()) ? lesson.content.trim() : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {lesson.title}
          <Badge variant="outline">{t(`lessons.types.${lesson.type}` as "lessons.types.video")}</Badge>
          {lesson.is_free_preview && <Badge variant="teal">{t("learnPage.freePreviewNote")}</Badge>}
          {completed && <Badge variant="teal">{t("learnPage.completed")}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {lesson.type === "video" && (
          videoAsset
            ? <VideoPlayer lessonId={lesson.id} assetId={videoAsset.id} fallbackUrl={videoAsset.url} onEnded={() => onProgress()} />
            : <p className="text-sm text-muted-foreground">{t("learnPage.noVideo")}</p>
        )}

        {lesson.type === "text" && lesson.content && (
          <div className="whitespace-pre-wrap leading-8">{lesson.content}</div>
        )}

        {lesson.type === "pdf" && (
          <div className="space-y-3">
            {(contentUrl || fileAsset?.url) ? (
              <>
                <iframe title={lesson.title} src={(contentUrl ?? fileAsset?.url) as string} className="h-[480px] w-full rounded-xl border border-border" />
                <a href={(contentUrl ?? fileAsset?.url) as string} target="_blank" rel="noreferrer">
                  <Button variant="outline"><FileText className="h-4 w-4" aria-hidden /> {t("learnPage.openPdf")}</Button>
                </a>
              </>
            ) : <p className="whitespace-pre-wrap text-sm text-muted-foreground">{lesson.content ?? t("learnPage.noVideo")}</p>}
          </div>
        )}

        {lesson.type === "link" && contentUrl && (
          <a href={contentUrl} target="_blank" rel="noreferrer">
            <Button><ExternalLink className="h-4 w-4" aria-hidden /> {t("learnPage.openLink")}</Button>
          </a>
        )}

        {(lesson.type === "quiz" || lesson.type === "live") && lesson.content && (
          <div className="whitespace-pre-wrap leading-8">{lesson.content}</div>
        )}
        {/* A text lesson whose content is a URL, or any extra assets, stay reachable. */}
        {lesson.type === "text" && contentUrl && (
          <a href={contentUrl} target="_blank" rel="noreferrer" className="block">
            <Button variant="outline"><ExternalLink className="h-4 w-4" aria-hidden /> {t("learnPage.openLink")}</Button>
          </a>
        )}
        {fileAsset?.url && lesson.type !== "pdf" && (
          <a href={fileAsset.url} target="_blank" rel="noreferrer" className="block">
            <Button variant="outline"><FileText className="h-4 w-4" aria-hidden /> {fileAsset.url}</Button>
          </a>
        )}

        <div className="border-t border-border pt-4">
          {completed ? (
            <p className="flex items-center gap-2 text-sm font-semibold text-accent-teal">
              <CheckCircle2 className="h-5 w-5" aria-hidden /> {t("learnPage.completedBadge")}
            </p>
          ) : (
            <Button variant="live" onClick={onComplete} disabled={completing}>
              <CheckCircle2 className="h-4 w-4" aria-hidden /> {t("learnPage.completeBtn")}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** Protected video: asks the backend for the 15-minute signed URL first
 *  (access check + watermark = student mobile), then plays the asset's own
 *  URL when it has one, otherwise the signed stream URL. The watermark from
 *  the signed response is rendered over the player. */
function VideoPlayer({ lessonId, assetId, fallbackUrl, onEnded }: {
  lessonId: string;
  assetId: string;
  fallbackUrl: string | null;
  onEnded: () => void;
}) {
  const t = useTranslations("courses");
  const tc = useTranslations("common");
  const [signed, setSigned] = useState<SignedVideoUrl | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const progressMut = useMutation({ mutationFn: () => recordLessonProgress(lessonId, 100), onSuccess: onEnded });

  const play = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchSignedVideoUrl(lessonId, assetId);
      setSigned(res);
    } catch (e) {
      setError((e as ApiError)?.message ?? t("learnPage.signedError"));
    } finally {
      setLoading(false);
    }
  };

  if (!signed) {
    return (
      <div className="space-y-3">
        <div className="flex aspect-video items-center justify-center rounded-xl text-white" style={{ background: "#17142B" }}>
          <Button variant="live" size="lg" onClick={play} disabled={loading}>
            <PlayCircle className="h-5 w-5" aria-hidden /> {loading ? tc("loading") : t("learnPage.playVideo")}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{t("learnPage.watermarkNote")}</p>
        {error && <p className="text-sm text-accent-live" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-xl bg-black">
        <video
          src={fallbackUrl ?? signed.url}
          controls
          autoPlay
          className="aspect-video w-full"
          onEnded={() => progressMut.mutate()}
        />
        <span
          className="pointer-events-none absolute end-3 top-3 rounded bg-black/55 px-2 py-0.5 font-mono text-xs text-white"
          dir="ltr"
          aria-hidden
        >
          {signed.watermark}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{t("learnPage.watermarkNote")}</p>
    </div>
  );
}
