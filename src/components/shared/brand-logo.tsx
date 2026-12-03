"use client";

import { useEffect, useState } from "react";
import { resolveAssetUrl } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useTheme } from "@/providers/theme-provider";

export interface BrandLogoProps {
  instituteName?: string | null;
  lightLogoUrl?: string | null;
  darkLogoUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  size?: "sm" | "md" | "lg";
  showName?: boolean;
  subtitle?: string;
  className?: string;
}

export function resolveInstituteName(instituteName?: string | null): string {
  const trimmed = instituteName?.trim();
  if (trimmed) return trimmed;
  const envName = process.env.NEXT_PUBLIC_APP_NAME?.trim();
  return envName || "Coaching Institute";
}

export function deriveBrandInitials(name: string): string {
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const first = words[0];
  const second = words[1];

  if (first && second) {
    return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
  }
  if (first && first.length >= 2) {
    return first.slice(0, 2).toUpperCase();
  }
  return (first?.charAt(0) || "C").toUpperCase().padEnd(2, "I");
}

const SIZE_MAP = {
  sm: { box: "h-8 w-8", px: 32, title: "text-sm", subtitle: "text-[11px]" },
  md: { box: "h-9 w-9", px: 36, title: "text-[15px]", subtitle: "text-xs" },
  lg: { box: "h-12 w-12", px: 48, title: "text-lg", subtitle: "text-xs" },
} as const;

export function BrandLogo({
  instituteName,
  lightLogoUrl,
  darkLogoUrl,
  primaryColor,
  secondaryColor,
  size = "md",
  showName = true,
  subtitle,
  className,
}: BrandLogoProps) {
  const { theme } = useTheme();
  const [imgError, setImgError] = useState(false);

  const displayName = resolveInstituteName(instituteName);
  const initials = deriveBrandInitials(displayName);
  const rawUrl =
    theme === "dark"
      ? darkLogoUrl || lightLogoUrl
      : lightLogoUrl || darkLogoUrl;
  const resolvedUrl = resolveAssetUrl(rawUrl);

  useEffect(() => {
    setImgError(false);
  }, [resolvedUrl]);

  const dims = SIZE_MAP[size];
  const fillPrimary =
    primaryColor?.trim() || "var(--color-brand-primary, #1D4ED8)";
  const strokeSecondary =
    secondaryColor?.trim() || "var(--color-brand-secondary, #D97706)";

  return (
    <div className={cn("flex items-center gap-2.5 min-w-0", className)}>
      {resolvedUrl && !imgError ? (
        <img
          src={resolvedUrl}
          alt={displayName}
          width={dims.px}
          height={dims.px}
          onError={() => setImgError(true)}
          className={cn(
            dims.box,
            "shrink-0 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white object-contain p-0.5"
          )}
        />
      ) : (
        <svg
          viewBox="0 0 40 40"
          width={dims.px}
          height={dims.px}
          role="img"
          aria-label={displayName}
          className={cn(dims.box, "shrink-0")}
        >
          <rect x="0" y="0" width="40" height="40" rx="9" fill={fillPrimary} />
          <rect
            x="3"
            y="3"
            width="34"
            height="34"
            rx="6.5"
            fill="none"
            stroke={strokeSecondary}
            strokeWidth="1.25"
            strokeOpacity="0.85"
          />
          <text
            x="20"
            y="21"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#FFFFFF"
            fontSize="15"
            fontWeight="700"
            letterSpacing="0.04em"
            fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
          >
            {initials}
          </text>
        </svg>
      )}

      {showName && (
        <div className="min-w-0 leading-tight">
          <p
            className={cn(
              "truncate font-display font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]",
              dims.title
            )}
          >
            {displayName}
          </p>
          {subtitle && (
            <p
              className={cn(
                "truncate text-[#64748B] dark:text-[#94A3B8]",
                dims.subtitle
              )}
            >
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
