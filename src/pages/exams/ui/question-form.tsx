"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import { Button, Input, Label } from "@/src/shared/ui";
import type { Question, QuestionFormBody, QuestionType } from "@/src/entities/exam";
import { selectCls, textareaCls } from "./exam-bits";

type OptionDraft = { body: string };

/**
 * Create/edit form for one bank question. Matches QuestionBankController's
 * contract: MCQ questions send options[] + correct_index (the backend
 * replaces options wholesale and resolves the correct option from the
 * index), true/false sends correct_boolean, essays may allow image answers.
 */
export function QuestionForm({
  initial,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  initial?: Question | null;
  pending: boolean;
  error: string | null;
  onSubmit: (body: QuestionFormBody) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("exams");
  const tc = useTranslations("common");
  const [type, setType] = useState<QuestionType>((initial?.type as QuestionType) ?? "mcq");
  const [body, setBody] = useState(initial?.body ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.image_url ?? "");
  const [points, setPoints] = useState(String(initial?.points ?? 1));
  const [allowImageAnswer, setAllowImageAnswer] = useState(initial?.allow_image_answer ?? false);
  const [options, setOptions] = useState<OptionDraft[]>(
    initial?.options?.length ? initial.options.map((o) => ({ body: o.body })) : [{ body: "" }, { body: "" }]
  );
  const [correctIndex, setCorrectIndex] = useState<number>(() => {
    if (!initial?.options || !initial.correct_option_id) return 0;
    const idx = initial.options.findIndex((o) => o.id === initial.correct_option_id);
    return idx >= 0 ? idx : 0;
  });
  const [correctBoolean, setCorrectBoolean] = useState<boolean>(initial?.correct_boolean ?? true);
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = () => {
    setLocalError(null);
    const pts = Number(points);
    const base: QuestionFormBody = {
      type,
      body: body.trim(),
      image_url: imageUrl.trim() || null,
      points: Number.isNaN(pts) || pts < 1 ? 1 : Math.trunc(pts),
    };
    if (!base.body) { setLocalError(t("questionForm.body")); return; }
    if (type === "mcq") {
      const clean = options.map((o) => ({ body: o.body.trim() })).filter((o) => o.body);
      if (clean.length < 2 || correctIndex >= clean.length) {
        setLocalError(t("questionForm.needTwoOptions"));
        return;
      }
      // correctIndex refers to the visible list; if blank rows were dropped
      // before it, shift it to the matching non-empty option.
      const visible = options.map((o, i) => ({ o, i })).filter(({ o }) => o.body.trim());
      const mapped = visible.findIndex(({ i }) => i === correctIndex);
      base.options = clean.map((o, i) => ({ body: o.body, sort: i }));
      base.correct_index = mapped >= 0 ? mapped : 0;
    } else if (type === "true_false") {
      base.correct_boolean = correctBoolean;
    } else {
      base.allow_image_answer = allowImageAnswer;
    }
    onSubmit(base);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
        <div className="space-y-1">
          <Label htmlFor="q-type">{t("questionForm.type")}</Label>
          <select id="q-type" value={type} onChange={(e) => setType(e.target.value as QuestionType)} className={selectCls}>
            <option value="mcq">{t("type.mcq")}</option>
            <option value="true_false">{t("type.true_false")}</option>
            <option value="essay">{t("type.essay")}</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="q-points">{t("questionForm.points")}</Label>
          <Input id="q-points" type="number" min={1} step={1} value={points} onChange={(e) => setPoints(e.target.value)} />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="q-body">{t("questionForm.body")}</Label>
        <textarea id="q-body" rows={3} value={body} onChange={(e) => setBody(e.target.value)} className={textareaCls} required />
      </div>

      <div className="space-y-1">
        <Label htmlFor="q-image">{t("questionForm.imageUrl")}</Label>
        <Input id="q-image" type="url" dir="ltr" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" />
        {imageUrl.trim() && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl.trim()} alt="" className="mt-2 max-h-40 rounded-lg border border-border object-contain" />
        )}
      </div>

      {type === "mcq" && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">{t("questionForm.options")}</legend>
          {options.map((opt, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="radio" name="q-correct" checked={correctIndex === i} onChange={() => setCorrectIndex(i)}
                aria-label={t("questionForm.markCorrect")} className="h-4 w-4 accent-primary"
              />
              <Input
                value={opt.body}
                onChange={(e) => setOptions((prev) => prev.map((o, j) => (j === i ? { body: e.target.value } : o)))}
                placeholder={`${t("questionForm.optionBody")} ${i + 1}`}
                aria-label={`${t("questionForm.optionBody")} ${i + 1}`}
              />
              <Button
                type="button" size="sm" variant="ghost" aria-label={t("questionForm.removeOption")}
                onClick={() => setOptions((prev) => prev.filter((_, j) => j !== i))}
                disabled={options.length <= 2}
              >
                <Trash2 className="h-4 w-4 text-accent-live" aria-hidden />
              </Button>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">{t("questionForm.markCorrect")}</p>
          <Button type="button" size="sm" variant="outline" onClick={() => setOptions((prev) => [...prev, { body: "" }])}>
            <Plus className="h-3.5 w-3.5" aria-hidden /> {t("questionForm.addOption")}
          </Button>
        </fieldset>
      )}

      {type === "true_false" && (
        <div className="space-y-1">
          <Label htmlFor="q-bool">{t("questionForm.correctBoolean")}</Label>
          <select id="q-bool" value={correctBoolean ? "true" : "false"} onChange={(e) => setCorrectBoolean(e.target.value === "true")} className={selectCls}>
            <option value="true">{t("questionForm.true")}</option>
            <option value="false">{t("questionForm.false")}</option>
          </select>
        </div>
      )}

      {type === "essay" && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={allowImageAnswer} onChange={(e) => setAllowImageAnswer(e.target.checked)} className="h-4 w-4 accent-primary" />
          {t("questionForm.allowImageAnswer")}
        </label>
      )}

      <p className="text-xs text-muted-foreground">{t("questionForm.difficultyNote")}</p>
      {(localError || error) && <p role="alert" className="text-sm text-accent-live">{localError ?? error}</p>}

      <div className="flex gap-2">
        <Button type="button" disabled={pending} onClick={submit}>
          {initial ? t("questionForm.save") : t("questionForm.saveCreate")}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>{tc("cancel")}</Button>
      </div>
    </div>
  );
}
