"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "../lib/utils";

export function Modal({ open, onClose, title, children, labelledBy = "sml-modal-title" }: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  labelledBy?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Parents usually pass an inline `onClose`, i.e. a new function on every
  // render. Reading it through a ref keeps the focus effect below tied to
  // `open` only — otherwise every keystroke in a field inside the dialog
  // re-ran the effect, which moved focus to the panel and the user had to
  // click the input again after each character.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCloseRef.current(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    // A11y (phase 8): move focus into the dialog on open and return it to the
    // element that opened the dialog when it closes, so keyboard/screen-reader
    // users are never left on a hidden background element.
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
      <button aria-hidden tabIndex={-1} className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <div ref={panelRef} tabIndex={-1} className={cn("relative w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl outline-none")}>
        <h2 id={labelledBy} className="text-xl font-bold">{title}</h2>
        <div className="mt-3">{children}</div>
      </div>
    </div>
  );
}
