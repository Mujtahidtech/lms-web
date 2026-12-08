"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button, Input } from "@/src/shared/ui";
import { createLiveSession } from "@/src/entities/live-session";
import { fetchCourses, fetchGroups } from "@/src/entities/course";
import type { ApiError } from "@/src/shared/api";

/** Schedule a live session (staff only on the backend — POST /live/sessions).
 *  The session may target a course, an academic group, or the whole tenant. */
export function ScheduleLiveForm({ onDone }: { onDone?: () => void }) {
  const t = useTranslations("live");
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState<string>("tenant"); // "tenant" | "course:<id>" | "group:<id>"
  const [when, setWhen] = useState("");
  const [duration, setDuration] = useState(60);
  const [error, setError] = useState<string | null>(null);

  const coursesQuery = useQuery({ queryKey: ["academics", "courses"], queryFn: fetchCourses, retry: false });
  const groupsQuery = useQuery({ queryKey: ["academics", "groups"], queryFn: fetchGroups, retry: false });

  const mutation = useMutation({
    mutationFn: () => {
      const [kind, id] = target.split(":");
      return createLiveSession({
        title: title.trim(),
        course_id: kind === "course" ? id : null,
        group_id: kind === "group" ? id : null,
        scheduled_at: new Date(when).toISOString(),
        duration_minutes: duration,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["live", "sessions"] });
      setTitle("");
      setWhen("");
      onDone?.();
    },
    onError: (e: ApiError) => setError(e.code === "FORBIDDEN" ? t("form.forbidden") : e.message || t("form.failed")),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        mutation.mutate();
      }}
    >
      <label className="block text-sm">
        <span className="mb-1 block font-medium">{t("form.title")}</span>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={255} placeholder={t("form.titlePlaceholder")} />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">{t("form.target")}</span>
        <select
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary"
        >
          <option value="tenant">{t("form.targetTenant")}</option>
          {(coursesQuery.data?.courses ?? []).map((c) => (
            <option key={c.id} value={`course:${c.id}`}>
              {t("form.targetCourse")}: {c.title}
            </option>
          ))}
          {(groupsQuery.data?.groups ?? []).map((g) => (
            <option key={g.id} value={`group:${g.id}`}>
              {t("form.targetGroup")}: {g.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">{t("form.when")}</span>
          <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required dir="ltr" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">{t("form.duration")}</span>
          <Input
            type="number"
            min={5}
            max={480}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            required
            dir="ltr"
          />
        </label>
      </div>
      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" disabled={mutation.isPending || !title.trim() || !when} className="w-full">
        {mutation.isPending ? t("form.scheduling") : t("form.schedule")}
      </Button>
    </form>
  );
}
