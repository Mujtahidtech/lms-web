"use client";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  ArrowDown, ArrowUp, ChevronDown, FileText, Link2, Pencil, Plus, Trash2, Video,
} from "lucide-react";
import { Badge, Button, Card, CardContent, Input, Modal, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import {
  addLessonAsset, createLesson, createUnit, deleteLesson, deleteUnit, fetchCourseContent,
  reorderCourse, updateLesson, updateUnit, uploadLessonAsset,
  type CourseUnit, type Lesson, type LessonAsset,
} from "@/src/entities/course";

const LESSON_TYPES = ["video", "text", "pdf", "quiz", "live", "link"] as const;
const ASSET_TYPES = ["video", "file", "image"] as const;

const selectCls = "min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm";
const textareaCls = "w-full rounded-lg border border-border bg-surface px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function ContentBuilder({ courseId }: { courseId: string }) {
  const t = useTranslations("courses");
  const tc = useTranslations("common");
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ["academics", "content", courseId, tenantId],
    queryFn: () => fetchCourseContent(courseId),
    retry: false,
  });
  const units = [...(q.data?.course.units ?? [])].sort((a, b) => a.sort - b.sort);

  const [newUnitTitle, setNewUnitTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editingUnit, setEditingUnit] = useState<CourseUnit | null>(null);
  const [unitTitleDraft, setUnitTitleDraft] = useState("");
  const [lessonDraft, setLessonDraft] = useState<{ unit: CourseUnit; lesson: Lesson | null } | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["academics", "content", courseId] });
  const onErr = (e: { message?: string }) => setError(e?.message ?? tc("serverError"));

  const addUnitMut = useMutation({
    mutationFn: () => createUnit(courseId, { title: newUnitTitle.trim() }),
    onSuccess: () => { setNewUnitTitle(""); setError(null); invalidate(); },
    onError: onErr,
  });
  const saveUnitMut = useMutation({
    mutationFn: () => updateUnit(editingUnit!.id, { title: unitTitleDraft.trim() }),
    onSuccess: () => { setEditingUnit(null); invalidate(); },
    onError: onErr,
  });
  const delUnitMut = useMutation({ mutationFn: (u: CourseUnit) => deleteUnit(u.id), onSuccess: invalidate, onError: onErr });
  const delLessonMut = useMutation({ mutationFn: (l: Lesson) => deleteLesson(l.id), onSuccess: invalidate, onError: onErr });
  const reorderMut = useMutation({
    mutationFn: (body: { units?: string[]; lessons?: string[] }) => reorderCourse(courseId, body),
    onSuccess: invalidate,
    onError: onErr,
  });

  const moveUnit = (idx: number, dir: -1 | 1) => {
    const ids = units.map((u) => u.id);
    const j = idx + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    reorderMut.mutate({ units: ids });
  };
  const moveLesson = (unit: CourseUnit, idx: number, dir: -1 | 1) => {
    const lessons = [...unit.lessons].sort((a, b) => a.sort - b.sort);
    const ids = lessons.map((l) => l.id);
    const j = idx + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    reorderMut.mutate({ lessons: ids });
  };

  if (q.isLoading) return <Skeleton className="h-64 rounded-2xl" />;
  if (q.isError) {
    return (
      <Card><CardContent className="space-y-3 py-6 text-center">
        <p className="text-sm text-muted-foreground">{tc("connectionError")}</p>
        <Button variant="outline" onClick={() => q.refetch()}>{tc("tryAgain")}</Button>
      </CardContent></Card>
    );
  }

  return (
    <div className="space-y-4">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => { e.preventDefault(); if (newUnitTitle.trim()) addUnitMut.mutate(); }}
      >
        <div className="min-w-56 flex-1">
          <label htmlFor="new-unit" className="mb-1.5 block text-sm font-semibold">{t("units.unitTitle")}</label>
          <Input id="new-unit" value={newUnitTitle} onChange={(e) => setNewUnitTitle(e.target.value)} />
        </div>
        <Button type="submit" disabled={!newUnitTitle.trim() || addUnitMut.isPending}>
          <Plus className="h-4 w-4" aria-hidden /> {t("units.add")}
        </Button>
      </form>
      {error && <p className="text-sm text-accent-live" role="alert">{error}</p>}

      {units.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("units.empty")}</p>
      ) : (
        units.map((unit, ui) => {
          const lessons = [...unit.lessons].sort((a, b) => a.sort - b.sort);
          return (
            <Card key={unit.id}>
              <CardContent className="space-y-3 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold">{unit.title}</h3>
                  <Badge variant="outline">{t("units.lessonsCount", { count: lessons.length })}</Badge>
                  <span className="ms-auto flex gap-1.5">
                    <Button size="sm" variant="outline" disabled={ui === 0 || reorderMut.isPending} onClick={() => moveUnit(ui, -1)} aria-label={t("units.moveUp")}>
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                    <Button size="sm" variant="outline" disabled={ui === units.length - 1 || reorderMut.isPending} onClick={() => moveUnit(ui, 1)} aria-label={t("units.moveDown")}>
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => { setEditingUnit(unit); setUnitTitleDraft(unit.title); }} aria-label={`${t("units.edit")} ${unit.title}`}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                    <Button size="sm" variant="outline" className="text-accent-live" aria-label={`${t("units.delete")} ${unit.title}`}
                      onClick={() => { if (window.confirm(t("units.deleteConfirm", { name: unit.title }))) delUnitMut.mutate(unit); }}>
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                  </span>
                </div>

                {lessons.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t("lessons.empty")}</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {lessons.map((lesson, li) => (
                      <LessonRow
                        key={lesson.id}
                        lesson={lesson}
                        isFirst={li === 0}
                        isLast={li === lessons.length - 1}
                        busy={reorderMut.isPending}
                        onMove={(dir) => moveLesson(unit, li, dir)}
                        onEdit={() => setLessonDraft({ unit, lesson })}
                        onDelete={() => { if (window.confirm(t("lessons.deleteConfirm", { name: lesson.title }))) delLessonMut.mutate(lesson); }}
                      />
                    ))}
                  </ul>
                )}

                <Button size="sm" variant="outline" onClick={() => setLessonDraft({ unit, lesson: null })}>
                  <Plus className="h-3.5 w-3.5" aria-hidden /> {t("lessons.add")}
                </Button>
              </CardContent>
            </Card>
          );
        })
      )}

      {/* Unit title edit */}
      <Modal open={!!editingUnit} onClose={() => setEditingUnit(null)} title={t("units.edit")}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (unitTitleDraft.trim()) saveUnitMut.mutate(); }}>
          <div>
            <label htmlFor="unit-title-edit" className="mb-1.5 block text-sm font-semibold">{t("units.unitTitle")}</label>
            <Input id="unit-title-edit" value={unitTitleDraft} onChange={(e) => setUnitTitleDraft(e.target.value)} required />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={saveUnitMut.isPending}>{tc("save")}</Button>
            <Button type="button" variant="outline" onClick={() => setEditingUnit(null)}>{tc("cancel")}</Button>
          </div>
        </form>
      </Modal>

      {/* Lesson create/edit */}
      {lessonDraft && (
        <LessonFormModal
          unit={lessonDraft.unit}
          lesson={lessonDraft.lesson}
          onClose={() => setLessonDraft(null)}
          onSaved={invalidate}
        />
      )}
    </div>
  );
}

function LessonRow({ lesson, isFirst, isLast, busy, onMove, onEdit, onDelete }: {
  lesson: Lesson;
  isFirst: boolean;
  isLast: boolean;
  busy: boolean;
  onMove: (dir: -1 | 1) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("courses");
  const [assetsOpen, setAssetsOpen] = useState(false);
  return (
    <li className="py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {lesson.type === "video" ? <Video className="h-4 w-4 text-primary" aria-hidden /> : lesson.type === "link" ? <Link2 className="h-4 w-4 text-primary" aria-hidden /> : <FileText className="h-4 w-4 text-primary" aria-hidden />}
        <span className="font-semibold">{lesson.title}</span>
        <Badge variant="outline">{t(`lessons.types.${lesson.type}` as "lessons.types.video")}</Badge>
        {lesson.is_free_preview && <Badge variant="teal">{t("lessons.freeBadge")}</Badge>}
        <span className="ms-auto flex gap-1.5">
          <Button size="sm" variant="outline" disabled={isFirst || busy} onClick={() => onMove(-1)} aria-label={t("units.moveUp")}>
            <ArrowUp className="h-3.5 w-3.5" aria-hidden />
          </Button>
          <Button size="sm" variant="outline" disabled={isLast || busy} onClick={() => onMove(1)} aria-label={t("units.moveDown")}>
            <ArrowDown className="h-3.5 w-3.5" aria-hidden />
          </Button>
          <Button size="sm" variant="outline" onClick={() => setAssetsOpen((v) => !v)} aria-expanded={assetsOpen}>
            {t("assets.title")} <ChevronDown className="h-3.5 w-3.5" aria-hidden />
          </Button>
          <Button size="sm" variant="outline" onClick={onEdit} aria-label={`${t("units.edit")} ${lesson.title}`}>
            <Pencil className="h-3.5 w-3.5" aria-hidden />
          </Button>
          <Button size="sm" variant="outline" className="text-accent-live" onClick={onDelete} aria-label={`${t("units.delete")} ${lesson.title}`}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
          </Button>
        </span>
      </div>
      {assetsOpen && <AssetPanel lesson={lesson} />}
    </li>
  );
}

function LessonFormModal({ unit, lesson, onClose, onSaved }: {
  unit: CourseUnit;
  lesson: Lesson | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("courses");
  const tc = useTranslations("common");
  const [title, setTitle] = useState(lesson?.title ?? "");
  const [type, setType] = useState(lesson?.type ?? "video");
  const [content, setContent] = useState(lesson?.content ?? "");
  const [freePreview, setFreePreview] = useState(lesson?.is_free_preview ?? false);
  const [error, setError] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: () => {
      const body = { title: title.trim(), type, content: content.trim() || null, is_free_preview: freePreview };
      return lesson ? updateLesson(lesson.id, body) : createLesson(unit.id, body);
    },
    onSuccess: () => { onSaved(); onClose(); },
    onError: (e: { message?: string }) => setError(e?.message ?? tc("serverError")),
  });

  const hint = type === "text" ? t("lessons.contentHintText") : type === "video" || type === "link" || type === "pdf" ? t("lessons.contentHintUrl") : t("lessons.contentHintGeneric");

  return (
    <Modal open onClose={onClose} title={lesson ? `${t("units.edit")} — ${lesson.title}` : t("lessons.add")}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (title.trim()) mut.mutate(); }}>
        <div>
          <label htmlFor="lesson-title" className="mb-1.5 block text-sm font-semibold">{t("lessons.title")}</label>
          <Input id="lesson-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="lesson-type" className="mb-1.5 block text-sm font-semibold">{t("lessons.type")}</label>
          <select id="lesson-type" value={type} onChange={(e) => setType(e.target.value)} className={selectCls}>
            {LESSON_TYPES.map((lt) => (
              <option key={lt} value={lt}>{t(`lessons.types.${lt}` as "lessons.types.video")}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="lesson-content" className="mb-1.5 block text-sm font-semibold">{t("lessons.content")}</label>
          <textarea id="lesson-content" value={content} onChange={(e) => setContent(e.target.value)} rows={5} className={textareaCls} />
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={freePreview} onChange={(e) => setFreePreview(e.target.checked)} className="mt-1" />
          <span>{t("lessons.freePreview")}</span>
        </label>
        {error && <p className="text-sm text-accent-live" role="alert">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" disabled={mut.isPending}>{mut.isPending ? tc("loading") : tc("save")}</Button>
          <Button type="button" variant="outline" onClick={onClose}>{tc("cancel")}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Assets of one lesson: list (from the content payload) + add by URL or file upload.
 *  The backend has no asset DELETE endpoint — documented in the UI note. */
function AssetPanel({ lesson }: { lesson: Lesson }) {
  const t = useTranslations("courses");
  const tc = useTranslations("common");
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState("video");
  const [url, setUrl] = useState("");
  const [duration, setDuration] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const assets: LessonAsset[] = lesson.assets ?? [];
  const invalidate = () => qc.invalidateQueries({ queryKey: ["academics", "content"] });
  const onErr = (e: { message?: string }) => setError(e?.message ?? tc("serverError"));

  const addMut = useMutation({
    mutationFn: () => addLessonAsset(lesson.id, {
      type,
      url: url.trim() || null,
      duration_seconds: duration ? Number(duration) : null,
    }),
    onSuccess: () => { setUrl(""); setDuration(""); setError(null); setNotice(null); invalidate(); },
    onError: onErr,
  });
  const uploadMut = useMutation({
    mutationFn: (file: File) => uploadLessonAsset(lesson.id, file, type === "video" ? "video" : "file", duration ? Number(duration) : null),
    onSuccess: () => { setError(null); if (fileRef.current) fileRef.current.value = ""; invalidate(); },
    onError: onErr,
  });

  return (
    <div className="mt-3 space-y-3 rounded-xl border border-border bg-background p-3">
      {assets.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("assets.empty")}</p>
      ) : (
        <ul className="space-y-1.5">
          {assets.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-2 text-sm">
              <Badge variant="outline">{t(`assets.types.${a.type}` as "assets.types.video")}</Badge>
              {a.url ? (
                <a href={a.url} target="_blank" rel="noreferrer" className="max-w-md truncate text-primary underline" dir="ltr">{a.url}</a>
              ) : (
                <span className="max-w-md truncate" dir="ltr">{a.storage_path ?? "—"}</span>
              )}
              {a.duration_seconds != null && <span className="text-xs text-muted-foreground">{t("assets.durationValue", { seconds: a.duration_seconds })}</span>}
            </li>
          ))}
        </ul>
      )}
      <form className="grid gap-2 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (url.trim()) addMut.mutate(); }}>
        <div>
          <label htmlFor={`asset-type-${lesson.id}`} className="mb-1 block text-xs font-semibold">{t("assets.type")}</label>
          <select id={`asset-type-${lesson.id}`} value={type} onChange={(e) => setType(e.target.value)} className={selectCls}>
            {ASSET_TYPES.map((at) => (
              <option key={at} value={at}>{t(`assets.types.${at}` as "assets.types.video")}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`asset-duration-${lesson.id}`} className="mb-1 block text-xs font-semibold">{t("assets.duration")}</label>
          <Input id={`asset-duration-${lesson.id}`} type="number" min={0} value={duration} onChange={(e) => setDuration(e.target.value)} dir="ltr" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor={`asset-url-${lesson.id}`} className="mb-1 block text-xs font-semibold">{t("assets.url")}</label>
          <Input id={`asset-url-${lesson.id}`} value={url} onChange={(e) => setUrl(e.target.value)} dir="ltr" placeholder="https://…" />
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
          <Button type="submit" size="sm" disabled={!url.trim() || addMut.isPending}>
            <Plus className="h-3.5 w-3.5" aria-hidden /> {t("assets.add")}
          </Button>
          <span className="text-xs text-muted-foreground">{t("assets.orFile")}</span>
          <input
            ref={fileRef}
            type="file"
            className="max-w-56 text-xs"
            aria-label={t("assets.orFile")}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadMut.mutate(f); }}
          />
          {uploadMut.isPending && <span className="text-xs text-muted-foreground">{tc("loading")}</span>}
        </div>
      </form>
      {notice && <p className="text-xs text-muted-foreground">{notice}</p>}
      {error && <p className="text-sm text-accent-live" role="alert">{error}</p>}
      <p className="text-xs text-muted-foreground">{t("assets.noDeleteNote")}</p>
    </div>
  );
}
