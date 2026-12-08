import { cn } from "../lib/utils";
import type { HTMLAttributes } from "react";
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("animate-pulse rounded-lg bg-border/60", className)} {...props} />;
}
