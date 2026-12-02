"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Palette,
  ShieldCheck,
  CreditCard,
  Video,
  Activity,
  Mail,
  Sliders,
  ShieldAlert,
} from "lucide-react";
import { useApp } from "@/providers/app-providers";
import { BrandingSettingsTab } from "@/components/settings/branding-tab";
import {
  AuthSecuritySettingsTab,
  PaymentGatewaysSettingsTab,
} from "@/components/settings/auth-payments-tabs";
import { LiveClassesSettingsTab } from "@/components/settings/live-classes-tab";
import {
  CommunicationsSettingsTab,
  InfrastructureHealthTab,
  ModuleTogglesSettingsTab,
} from "@/components/settings/infra-comm-modules-tabs";

type SettingsTabKey =
  | "branding"
  | "auth"
  | "payments"
  | "live-classes"
  | "infrastructure"
  | "communications"
  | "modules";

const SETTINGS_TABS: Array<{
  key: SettingsTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "branding", label: "Branding & White-Label", icon: Palette },
  { key: "auth", label: "Auth & Security", icon: ShieldCheck },
  { key: "payments", label: "Payment Gateways", icon: CreditCard },
  { key: "live-classes", label: "Integrations · Zoom", icon: Video },
  { key: "infrastructure", label: "System Health", icon: Activity },
  { key: "communications", label: "Communication & SMTP", icon: Mail },
  { key: "modules", label: "Feature Toggles", icon: Sliders },
];

export default function SettingsPage() {
  const searchParams = useSearchParams();
  const { isSuperAdmin, isLoadingUser } = useApp();
  const [activeTab, setActiveTab] = useState<SettingsTabKey>("branding");

  useEffect(() => {
    const t = searchParams.get("tab") as SettingsTabKey | null;
    if (t && SETTINGS_TABS.some((item) => item.key === t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  if (!isLoadingUser && !isSuperAdmin) {
    return (
      <div className="card-surface flex flex-col items-center justify-center p-12 text-center">
        <ShieldAlert className="h-10 w-10 text-rose-500" />
        <h2 className="mt-3 font-display text-lg font-semibold text-gray-900">
          Super Admin Access Required
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Institute configuration, payment credentials, and system health are
          restricted to Super Admins.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
          Settings &amp; Configuration Hub
        </h1>
        <p className="mt-0.5 text-sm text-gray-500">
          Configure white-label branding, authentication, Razorpay, Zoom live
          classes, and feature flags.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <nav className="flex gap-1.5 overflow-x-auto pb-2 lg:col-span-3 lg:flex-col lg:space-y-1 lg:gap-0 lg:overflow-visible lg:pb-0">
          {SETTINGS_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all cursor-pointer lg:w-full ${
                  active
                    ? "bg-white text-[var(--color-brand-primary)] shadow-xs font-semibold"
                    : "text-gray-600 hover:bg-white/60 hover:text-gray-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="lg:col-span-9">
          {activeTab === "branding" && <BrandingSettingsTab />}
          {activeTab === "auth" && <AuthSecuritySettingsTab />}
          {activeTab === "payments" && <PaymentGatewaysSettingsTab />}
          {activeTab === "live-classes" && <LiveClassesSettingsTab />}
          {activeTab === "infrastructure" && <InfrastructureHealthTab />}
          {activeTab === "communications" && <CommunicationsSettingsTab />}
          {activeTab === "modules" && <ModuleTogglesSettingsTab />}
        </div>
      </div>
    </div>
  );
}
