"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { useApp } from "@/providers/app-providers";
import { Badge } from "@/components/ui/badge";

interface ModuleDisabledBannerProps {
  moduleKey?: string;
  moduleLabel?: string;
  moduleName?: string;
  enabled?: boolean;
}

export function ModuleDisabledBanner({
  moduleKey,
  moduleLabel,
  moduleName,
  enabled,
}: ModuleDisabledBannerProps) {
  const { config, isSuperAdmin } = useApp();
  const modulesMap = (config?.modules ?? {}) as unknown as Record<
    string,
    boolean | undefined
  >;

  const isDisabled =
    typeof enabled === "boolean"
      ? !enabled
      : moduleKey
      ? modulesMap[moduleKey] === false
      : false;

  if (!isDisabled) return null;

  const label = moduleLabel || moduleName || "This module";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D97706]/30 bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#92400E] dark:border-amber-800 dark:bg-[#451A03] dark:text-amber-200">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />
        <Badge variant="warning">Disabled for Students</Badge>
        <span>
          <strong>{label}</strong> is currently hidden in the Student App.
          Admins can still manage records here.
        </span>
      </div>
      {isSuperAdmin && (
        <Link
          href="/settings?tab=modules"
          className="font-semibold underline hover:opacity-80"
        >
          Manage in Settings
        </Link>
      )}
    </div>
  );
}
