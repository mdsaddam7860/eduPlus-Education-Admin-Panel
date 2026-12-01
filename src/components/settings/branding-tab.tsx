"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload, CheckCircle2, Globe } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { resolveAssetUrl } from "@/lib/format";
import { useApp } from "@/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorCard } from "@/components/shared/error-card";
import type { BrandingSettings } from "@/types/api";

const COLOR_PRESETS = ["#4F46E5", "#2563EB", "#0F766E", "#7C3AED", "#DB2777", "#EA580C"];

export function BrandingSettingsTab() {
  const queryClient = useQueryClient();
  const { setBrandColorPreview } = useApp();
  const lightInputRef = useRef<HTMLInputElement>(null);
  const darkInputRef = useRef<HTMLInputElement>(null);

  const [formState, setFormState] = useState<BrandingSettings>({
    instituteName: "",
    institutePhone: "",
    instituteEmail: "",
    instituteAddress: "",
    instituteGstin: "",
    lightLogoUrl: null,
    darkLogoUrl: null,
    primaryBrandColor: "#4F46E5",
    customDomain: "",
    customDomainVerified: false,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["settings-branding"],
    queryFn: async () => {
      const res = await apiClient.get<BrandingSettings>("/admin/settings/branding");
      return res.data;
    },
  });

  useEffect(() => {
    if (data) {
      setFormState({
        ...data,
        instituteAddress: data.instituteAddress || "",
        instituteGstin: data.instituteGstin || "",
        customDomain: data.customDomain || "",
      });
    }
  }, [data]);

  const uploadLogoMutation = useMutation({
    mutationFn: async ({ file, mode }: { file: File; mode: "light" | "dark" }) => {
      if (file.size > 2 * 1024 * 1024) {
        throw new Error("Logo file must be 2MB or smaller.");
      }
      const fd = new FormData();
      fd.append("file", file);
      fd.append("mode", mode);
      const res = await apiClient.post<{ mode: "light" | "dark"; url: string }>(
        "/admin/settings/branding/logo",
        fd
      );
      return res.data;
    },
    onSuccess: async (res) => {
      toast.success(`${res.mode === "light" ? "Light" : "Dark"} mode logo uploaded`);
      setFormState((prev) => ({
        ...prev,
        ...(res.mode === "light" ? { lightLogoUrl: res.url } : { darkLogoUrl: res.url }),
      }));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["settings-branding"] }),
        queryClient.invalidateQueries({ queryKey: ["public-config"] }),
      ]);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.patch<BrandingSettings>("/admin/settings/branding", {
        instituteName: formState.instituteName,
        institutePhone: formState.institutePhone,
        instituteEmail: formState.instituteEmail,
        instituteAddress: formState.instituteAddress || null,
        instituteGstin: formState.instituteGstin || null,
        primaryBrandColor: formState.primaryBrandColor,
        customDomain: formState.customDomain?.trim() || null,
      });
      return res.data;
    },
    onSuccess: async () => {
      setBrandColorPreview(null);
      toast.success("Branding & white-label settings saved");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["settings-branding"] }),
        queryClient.invalidateQueries({ queryKey: ["public-config"] }),
      ]);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (isLoading) return <Skeleton className="h-[460px] rounded-2xl" />;
  if (isError) return <ErrorCard error={error} onRetry={() => void refetch()} />;

  const lightLogo = resolveAssetUrl(formState.lightLogoUrl);
  const darkLogo = resolveAssetUrl(formState.darkLogoUrl);

  return (
    <div className="space-y-6">
      {/* Logo Upload Zones */}
      <div className="card-surface p-6 space-y-5">
        <div>
          <h3 className="font-display text-base font-semibold text-gray-900">
            Institute Logos (White-Label)
          </h3>
          <p className="text-xs text-gray-500">
            PNG, JPEG, WebP, or SVG up to 2MB. Displayed across Admin Portal, Student App, and PDF Receipts.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Light Mode Logo */}
          <div className="rounded-2xl border border-dashed border-gray-200 bg-[#F9FAFB] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-800">Light Mode Logo</span>
              <input
                ref={lightInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadLogoMutation.mutate({ file: f, mode: "light" });
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => lightInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Light Logo
              </Button>
            </div>
            <div className="mt-4 flex h-24 items-center justify-center rounded-xl bg-white p-4">
              {lightLogo ? (
                <img src={lightLogo} alt="Light Logo" className="max-h-16 w-auto object-contain" />
              ) : (
                <span className="text-xs text-gray-400">No light logo uploaded</span>
              )}
            </div>
          </div>

          {/* Dark Mode Logo */}
          <div className="rounded-2xl border border-dashed border-gray-200 bg-[#F9FAFB] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-800">Dark Mode Logo</span>
              <input
                ref={darkInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadLogoMutation.mutate({ file: f, mode: "dark" });
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => darkInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Dark Logo
              </Button>
            </div>
            <div className="mt-4 flex h-24 items-center justify-center rounded-xl bg-slate-900 p-4">
              {darkLogo ? (
                <img src={darkLogo} alt="Dark Logo" className="max-h-16 w-auto object-contain" />
              ) : (
                <span className="text-xs text-slate-400">No dark logo uploaded</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Primary Brand Color + Live Mini Preview */}
      <div className="card-surface p-6 space-y-5">
        <div>
          <h3 className="font-display text-base font-semibold text-gray-900">
            Primary Brand Color
          </h3>
          <p className="text-xs text-gray-500">
            Live-updates sidebar active pills, primary buttons, and Student App accents.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex flex-wrap items-center gap-3">
            {COLOR_PRESETS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => {
                  setFormState((p) => ({ ...p, primaryBrandColor: hex }));
                  setBrandColorPreview(hex);
                }}
                className={`h-8 w-8 rounded-full transition-transform cursor-pointer ${
                  formState.primaryBrandColor.toUpperCase() === hex
                    ? "scale-110 ring-2 ring-offset-2 ring-gray-900"
                    : ""
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}

            <div className="flex items-center gap-2 pl-2">
              <input
                type="color"
                value={formState.primaryBrandColor}
                onChange={(e) => {
                  setFormState((p) => ({ ...p, primaryBrandColor: e.target.value }));
                  setBrandColorPreview(e.target.value);
                }}
                className="h-9 w-10 cursor-pointer rounded-lg border border-gray-200 bg-white p-0.5"
              />
              <Input
                value={formState.primaryBrandColor}
                onChange={(e) => {
                  setFormState((p) => ({ ...p, primaryBrandColor: e.target.value }));
                  if (/^#[0-9A-Fa-f]{6}$/.test(e.target.value)) {
                    setBrandColorPreview(e.target.value);
                  }
                }}
                className="w-28 font-mono-code text-xs uppercase"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-[#F9FAFB] px-4 py-3">
            <span
              className="rounded-full px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: `color-mix(in srgb, ${formState.primaryBrandColor} 12%, transparent)`,
                color: formState.primaryBrandColor,
              }}
            >
              Active Nav Pill
            </span>
            <span
              className="rounded-xl px-3.5 py-1.5 text-xs font-medium text-white"
              style={{ backgroundColor: formState.primaryBrandColor }}
            >
              Primary CTA
            </span>
          </div>
        </div>
      </div>

      {/* Institute Receipt Details & Custom Domain */}
      <div className="card-surface p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-gray-900">
          Institute Details & Custom Domain
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Institute Name</Label>
            <Input
              value={formState.instituteName}
              onChange={(e) => setFormState((p) => ({ ...p, instituteName: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Support Phone</Label>
            <Input
              className="tabular-nums"
              value={formState.institutePhone}
              onChange={(e) => setFormState((p) => ({ ...p, institutePhone: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Support Email</Label>
            <Input
              value={formState.instituteEmail}
              onChange={(e) => setFormState((p) => ({ ...p, instituteEmail: e.target.value }))}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Receipt Campus Address</Label>
            <Input
              placeholder="2nd Floor, Boring Road, Patna, Bihar 800001"
              value={formState.instituteAddress || ""}
              onChange={(e) => setFormState((p) => ({ ...p, instituteAddress: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>GSTIN (Optional)</Label>
            <Input
              placeholder="10AAACE1234F1Z5"
              className="font-mono-code uppercase"
              value={formState.instituteGstin || ""}
              onChange={(e) => setFormState((p) => ({ ...p, instituteGstin: e.target.value }))}
            />
          </div>
        </div>

        <div className="space-y-1.5 pt-2">
          <Label>Custom Domain Mapping</Label>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[260px]">
              <Globe className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
              <Input
                placeholder="app.clientschool.com"
                className="pl-10 font-mono-code text-xs"
                value={formState.customDomain || ""}
                onChange={(e) => setFormState((p) => ({ ...p, customDomain: e.target.value }))}
              />
            </div>
            {formState.customDomain ? (
              <Badge variant={formState.customDomainVerified ? "success" : "warning"}>
                {formState.customDomainVerified ? "SSL & CNAME Verified" : "Pending DNS CNAME"}
              </Badge>
            ) : (
              <Badge variant="neutral">Default Subdomain</Badge>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-3">
          <Button disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
            <CheckCircle2 className="h-4 w-4" />
            {saveMutation.isPending ? "Saving..." : "Save Branding Settings"}
          </Button>
        </div>
      </div>
    </div>
  );
}
