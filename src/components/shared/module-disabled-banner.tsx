import Link from "next/link";
import { AlertTriangle, ArrowUpRight } from "lucide-react";
import { useApp } from "@/providers/app-providers";

interface ModuleDisabledBannerProps {
  moduleName: string;
  enabled: boolean;
}

export function ModuleDisabledBanner({ moduleName, enabled }: ModuleDisabledBannerProps) {
  const { isSuperAdmin } = useApp();
  if (enabled) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FFFBEB] px-4 py-3 text-xs text-[#B45309]">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/80 px-2.5 py-0.5 font-semibold text-[#B45309]">
          <AlertTriangle className="h-3.5 w-3.5" />
          Disabled for Students
        </span>
        <span>
          <strong>{moduleName}</strong> is currently turned off in the Student App. You can continue configuring records here before enabling it.
        </span>
      </div>
      {isSuperAdmin && (
        <Link
          href="/settings?tab=modules"
          className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline"
        >
          Manage in Settings
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}
