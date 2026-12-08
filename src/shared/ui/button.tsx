import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib/utils";
import type { ButtonHTMLAttributes } from "react";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:pointer-events-none min-h-10 px-4",
  { variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary-deep",
        live: "bg-accent-live text-white hover:opacity-90",
        outline: "border border-border bg-surface text-foreground hover:bg-background",
        ghost: "text-foreground hover:bg-background",
      },
      size: { sm: "min-h-8 px-3 text-xs", md: "", lg: "min-h-12 px-6 text-base" },
    }, defaultVariants: { variant: "primary", size: "md" } }
);
export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;
export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
export { buttonVariants };
