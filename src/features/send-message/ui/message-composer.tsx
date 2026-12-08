"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Paperclip, Send, X } from "lucide-react";
import { Button } from "@/src/shared/ui";
import type { ChatMessage } from "@/src/entities/conversation";

export type ComposerPayload = { body?: string; attachment_url?: string; type?: string };

/**
 * Message composer (phase 6). The backend contract accepts an
 * `attachment_url` string (types: text|image|file|voice) — there is no chat
 * upload endpoint, so attachments are attached by URL and rendered inline
 * when they point at an image. Typing pings are throttled by the parent.
 */
export function MessageComposer({
  disabled,
  locked,
  muted,
  replyTo,
  onCancelReply,
  onTyping,
  onSend,
}: {
  disabled?: boolean;
  locked?: boolean;
  muted?: boolean;
  replyTo: ChatMessage | null;
  onCancelReply: () => void;
  onTyping: () => void;
  onSend: (payload: ComposerPayload) => Promise<void>;
}) {
  const t = useTranslations("chat");
  const [text, setText] = useState("");
  const [attachUrl, setAttachUrl] = useState("");
  const [showAttach, setShowAttach] = useState(false);
  const [sending, setSending] = useState(false);
  const lastTypingRef = useRef(0);

  const blocked = disabled || locked || muted;

  const handleTyping = () => {
    const now = Date.now();
    if (now - lastTypingRef.current > 2500) {
      lastTypingRef.current = now;
      onTyping();
    }
  };

  const submit = async () => {
    const body = text.trim();
    const url = attachUrl.trim();
    if ((!body && !url) || sending || blocked) return;
    const isImage = /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(url);
    setSending(true);
    try {
      await onSend({
        body: body || undefined,
        attachment_url: url || undefined,
        type: url ? (isImage ? "image" : "file") : "text",
      });
      setText("");
      setAttachUrl("");
      setShowAttach(false);
    } finally {
      setSending(false);
    }
  };

  if (locked) {
    return (
      <div className="border-t border-border bg-surface px-4 py-3 text-center text-sm text-muted-foreground" role="note">
        {t("composer.locked")}
      </div>
    );
  }
  if (muted) {
    return (
      <div className="border-t border-border bg-surface px-4 py-3 text-center text-sm text-muted-foreground" role="note">
        {t("composer.muted")}
      </div>
    );
  }

  return (
    <div className="border-t border-border bg-surface px-3 py-2.5">
      {replyTo && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-background px-3 py-1.5 text-xs">
          <span className="min-w-0 truncate text-muted-foreground">
            {t("composer.replyingTo")}: <span className="font-semibold text-foreground">{replyTo.body ?? t("message.attachment")}</span>
          </span>
          <button type="button" onClick={onCancelReply} aria-label={t("composer.cancelReply")} className="shrink-0 text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {showAttach && (
        <div className="mb-2 flex items-center gap-2">
          <input
            value={attachUrl}
            onChange={(e) => setAttachUrl(e.target.value)}
            placeholder={t("composer.attachmentUrlPlaceholder")}
            className="min-h-9 flex-1 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
            dir="ltr"
          />
          <button type="button" onClick={() => { setShowAttach(false); setAttachUrl(""); }} aria-label={t("composer.cancelReply")} className="text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={() => setShowAttach((v) => !v)}
          aria-label={t("composer.attach")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-background hover:text-foreground"
        >
          <Paperclip className="h-5 w-5" />
        </button>
        <textarea
          value={text}
          onChange={(e) => { setText(e.target.value); handleTyping(); }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void submit();
            }
          }}
          rows={1}
          placeholder={t("composer.placeholder")}
          disabled={disabled}
          aria-label={t("composer.placeholder")}
          className="max-h-32 min-h-10 flex-1 resize-none rounded-2xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-primary disabled:opacity-50"
        />
        <Button onClick={() => void submit()} disabled={blocked || sending || (!text.trim() && !attachUrl.trim())} className="h-10 w-10 shrink-0 rounded-full p-0" aria-label={t("composer.send")}>
          <Send className="h-4 w-4 rtl:-scale-x-100" />
        </Button>
      </div>
    </div>
  );
}
