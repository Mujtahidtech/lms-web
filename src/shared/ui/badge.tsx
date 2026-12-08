import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib/utils";
import type { HTMLAttributes } from "react";
const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
  { variants: { variant: {
      primary: "bg-primary text-primary-foreground",
      live: "bg-accent-live text-white",
      teal: "bg-accent-teal text-white",
      outline: "border border-border text-muted-foreground",
    } }, defaultVariants: { variant: "primary" } });
export function Badge({ className, variant, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
