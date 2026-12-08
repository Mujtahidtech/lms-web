"use client";
import type { ApiError } from "@/src/shared/api";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">{message}</p>;
}

/** Map the backend's unified `errors` object ({field: [messages]}) onto form fields. */
export function applyServerErrors<T extends FieldValues>(err: ApiError, setError: UseFormSetError<T>) {
  if (err.errors && typeof err.errors === "object" && !Array.isArray(err.errors)) {
    for (const [field, msgs] of Object.entries(err.errors as Record<string, unknown>)) {
      if (Array.isArray(msgs) && msgs.length) setError(field as Path<T>, { message: String(msgs[0]) });
    }
  }
}

export function isApiError(e: unknown): e is ApiError {
  return typeof e === "object" && e !== null && "status" in e && "code" in e;
}

/** Extract debug_otp when the backend returns it (local/dev only). */
export function debugOtpOf(e: unknown): string | null {
  if (isApiError(e) && e.errors && typeof e.errors === "object" && !Array.isArray(e.errors)) {
    const v = (e.errors as Record<string, unknown>)["debug_otp"];
    if (typeof v === "string") return v;
  }
  return null;
}
