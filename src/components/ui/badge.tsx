import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap",
  {
    variants: {
      variant: {
        default:
          "border-[var(--color-brand-primary)]/25 bg-[var(--color-brand-primary-soft)] text-[var(--color-brand-primary)] dark:text-blue-300",
        success:
          "border-[#15803D]/25 bg-[#F0FDF4] text-[#15803D] dark:border-emerald-800 dark:bg-[#052E16] dark:text-emerald-300",
        warning:
          "border-[#D97706]/30 bg-[#FFFBEB] text-[#B45309] dark:border-amber-800 dark:bg-[#451A03] dark:text-amber-300",
        danger:
          "border-[#DC2626]/25 bg-[#FEF2F2] text-[#DC2626] dark:border-rose-800 dark:bg-[#450A0A] dark:text-rose-300",
        neutral:
          "border-[#E2E8F0] bg-[#F1F5F9] text-[#475569] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
