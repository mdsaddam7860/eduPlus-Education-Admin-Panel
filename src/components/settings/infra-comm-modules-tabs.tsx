"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Database,
  Server,
  Clock,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ErrorCard } from "@/components/shared/error-card";
import type { CommunicationSettings, ModuleToggles, SystemHealth } from "@/types/api";

/* 4. Strictly Read-Only System Health & Infrastructure */
export function InfrastructureHealthTab() {
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["system-health"],
    queryFn: async () => {
      const res = await apiClient.get<SystemHealth>("/admin/system/health");
      return res.data;
    },
  });

  if (isLoading) return <Skeleton className="h-[420px] rounded-2xl" />;
  if (isError || !data) return <ErrorCard error={error} onRetry={() => void refetch()} />;

  const dbUp = data.database.status === "UP";
  const srvUp = data.server.status === "UP";
  const uptimeMins = Math.floor(data.server.uptimeSeconds / 60);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-gray-900">
            System Health & Secure Environment
          </h3>
          <p className="text-xs text-gray-500">
            Read-only runtime diagnostics. Database credentials are managed strictly via server environment variables.
          </p>
        </div>

        <Button variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()}>
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
          Refresh Health
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* PostgreSQL Database Status */}
        <div className="card-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-display text-sm font-semibold text-gray-900">
                  PostgreSQL Database Connection
                </h4>
                <p className="text-xs text-gray-500">Prisma ORM Pool</p>
              </div>
            </div>
            <Badge variant={dbUp ? "success" : "danger"}>
              {dbUp ? (
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <XCircle className="h-3 w-3" /> Down
                </span>
              )}
            </Badge>
          </div>
          <div className="rounded-xl bg-[#F9FAFB] px-4 py-3 flex items-center justify-between text-xs">
            <span className="text-gray-500">Query Roundtrip Latency</span>
            <span className="font-mono-code font-semibold text-gray-900 tabular-nums">
              {data.database.latencyMs} ms
            </span>
          </div>
        </div>

        {/* API Server Status */}
        <div className="card-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Server className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-display text-sm font-semibold text-gray-900">
                  API Server Status
                </h4>
                <p className="text-xs text-gray-500">
                  Node {data.server.nodeVersion} · {data.server.environment}
                </p>
              </div>
            </div>
            <Badge variant={srvUp ? "success" : "danger"}>
              {srvUp ? "Healthy" : "Degraded"}
            </Badge>
          </div>
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F9FAFB] px-4 py-3 text-xs">
            <div>
              <p className="text-gray-400">Uptime</p>
              <p className="font-mono-code font-semibold text-gray-900 tabular-nums">
                {uptimeMins}m
              </p>
            </div>
            <div>
              <p className="text-gray-400">RSS Memory</p>
              <p className="font-mono-code font-semibold text-gray-900 tabular-nums">
                {data.server.memoryMb.rss} MB
              </p>
            </div>
            <div>
              <p className="text-gray-400">Heap Used</p>
              <p className="font-mono-code font-semibold text-gray-900 tabular-nums">
                {data.server.memoryMb.heapUsed} MB
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Cron Jobs Table */}
      <div className="card-surface overflow-hidden">
        <div className="flex items-center gap-2 border-b border-gray-100 px-6 py-4">
          <Clock className="h-4 w-4 text-gray-500" />
          <h4 className="font-display text-sm font-semibold text-gray-900">
            Cron Job / Task Scheduler Health
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                <th className="px-6 py-3">Job Name</th>
                <th className="px-6 py-3">Schedule</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Last Run</th>
                <th className="px-6 py-3">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {data.cronJobs.map((job) => (
                <tr key={job.jobName}>
                  <td className="px-6 py-3.5 font-mono-code text-xs font-semibold text-gray-900">
                    {job.jobName}
                    {job.lastError && (
                      <p className="mt-0.5 font-sans text-xs font-normal text-rose-600">
                        {job.lastError}
                      </p>
                    )}
                  </td>
                  <td className="px-6 py-3.5 font-mono-code text-xs text-gray-600">
                    {job.schedule}
                  </td>
                  <td className="px-6 py-3.5">
                    <Badge variant={job.lastError ? "danger" : "success"}>{job.status}</Badge>
                  </td>
                  <td className="px-6 py-3.5 text-xs text-gray-500 tabular-nums">
                    {formatDate(job.lastRunAt)}
                  </td>
                  <td className="px-6 py-3.5 font-mono-code text-xs text-gray-600 tabular-nums">
                    {job.lastDurationMs != null ? `${job.lastDurationMs}ms` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* 5. Communication & SMTP */
export function CommunicationsSettingsTab() {
  const queryClient = useQueryClient();
  const [formState, setFormState] = useState({
    smtpHost: "",
    smtpPort: "587",
    smtpSecure: true,
    smtpUser: "",
    smtpPassInput: "",
    smtpFromEmail: "",
    whatsappEnabled: false,
    whatsappPhoneNumberId: "",
    whatsappBusinessAccountId: "",
    whatsappAccessTokenInput: "",
    smsProvider: "MSG91",
    smsSenderId: "",
    smsDltTemplateId: "",
    smsApiKeyInput: "",
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["settings-communications"],
    queryFn: async () => {
      const res = await apiClient.get<CommunicationSettings>("/admin/settings/communications");
      return res.data;
    },
  });

  useEffect(() => {
    if (data) {
      setFormState({
        smtpHost: data.smtpHost || "",
        smtpPort: data.smtpPort ? String(data.smtpPort) : "587",
        smtpSecure: data.smtpSecure,
        smtpUser: data.smtpUser || "",
        smtpPassInput: "",
        smtpFromEmail: data.smtpFromEmail || "",
        whatsappEnabled: data.whatsappEnabled,
        whatsappPhoneNumberId: data.whatsappPhoneNumberId || "",
        whatsappBusinessAccountId: data.whatsappBusinessAccountId || "",
        whatsappAccessTokenInput: "",
        smsProvider: data.smsProvider || "MSG91",
        smsSenderId: data.smsSenderId || "",
        smsDltTemplateId: data.smsDltTemplateId || "",
        smsApiKeyInput: "",
      });
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        smtpHost: formState.smtpHost || null,
        smtpPort: Number(formState.smtpPort) || 587,
        smtpSecure: formState.smtpSecure,
        smtpUser: formState.smtpUser || null,
        smtpFromEmail: formState.smtpFromEmail || null,
        whatsappEnabled: formState.whatsappEnabled,
        whatsappPhoneNumberId: formState.whatsappPhoneNumberId || null,
        whatsappBusinessAccountId: formState.whatsappBusinessAccountId || null,
        smsProvider: formState.smsProvider || null,
        smsSenderId: formState.smsSenderId || null,
        smsDltTemplateId: formState.smsDltTemplateId || null,
      };
      if (formState.smtpPassInput.trim()) payload.smtpPass = formState.smtpPassInput.trim();
      if (formState.whatsappAccessTokenInput.trim()) {
        payload.whatsappAccessToken = formState.whatsappAccessTokenInput.trim();
      }
      if (formState.smsApiKeyInput.trim()) payload.smsApiKey = formState.smsApiKeyInput.trim();
      return apiClient.patch("/admin/settings/communications", payload);
    },
    onSuccess: async () => {
      toast.success("Communication channels saved");
      await queryClient.invalidateQueries({ queryKey: ["settings-communications"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const testSmtpMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post<{ ok: boolean; message: string }>(
        "/admin/settings/communications/smtp/test"
      );
      return res.data;
    },
    onSuccess: (res) => {
      if (res.ok) toast.success(res.message || "SMTP connection verified");
      else toast.error(res.message);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (isLoading) return <Skeleton className="h-[460px] rounded-2xl" />;
  if (isError) return <ErrorCard error={error} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      {/* SMTP Email */}
      <div className="card-surface p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-gray-900">SMTP Email</h3>
            <p className="text-xs text-gray-500">
              Used for fee receipts, password resets, and parent digests.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={testSmtpMutation.isPending}
            onClick={() => testSmtpMutation.mutate()}
          >
            <Send className="h-3.5 w-3.5" />
            {testSmtpMutation.isPending ? "Testing..." : "Test SMTP Connection"}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>SMTP Host</Label>
            <Input
              placeholder="smtp.zeptomail.in"
              value={formState.smtpHost}
              onChange={(e) => setFormState((p) => ({ ...p, smtpHost: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>SMTP Port</Label>
            <Input
              type="number"
              className="tabular-nums"
              value={formState.smtpPort}
              onChange={(e) => setFormState((p) => ({ ...p, smtpPort: e.target.value }))}
            />
          </div>
          <div className="flex items-center justify-between rounded-xl bg-gray-50 px-3.5 py-2.5 self-end">
            <Label>TLS / SSL</Label>
            <Switch
              checked={formState.smtpSecure}
              onCheckedChange={(v) => setFormState((p) => ({ ...p, smtpSecure: v }))}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>SMTP Username</Label>
            <Input
              value={formState.smtpUser}
              onChange={(e) => setFormState((p) => ({ ...p, smtpUser: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>SMTP Password</Label>
            <Input
              type="password"
              placeholder={data?.smtpPass?.masked || "••••••••"}
              value={formState.smtpPassInput}
              onChange={(e) => setFormState((p) => ({ ...p, smtpPassInput: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>From Email</Label>
            <Input
              placeholder="noreply@edupulse.in"
              value={formState.smtpFromEmail}
              onChange={(e) => setFormState((p) => ({ ...p, smtpFromEmail: e.target.value }))}
            />
          </div>
        </div>
      </div>

      {/* WhatsApp API (Meta) */}
      <div className="card-surface p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-gray-900">
              WhatsApp Cloud API (Meta)
            </h3>
            <p className="text-xs text-gray-500">
              Automated absentee alerts and installment fee reminders on WhatsApp.
            </p>
          </div>
          <Switch
            checked={formState.whatsappEnabled}
            onCheckedChange={(v) => setFormState((p) => ({ ...p, whatsappEnabled: v }))}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Phone Number ID</Label>
            <Input
              className="font-mono-code text-xs"
              value={formState.whatsappPhoneNumberId}
              onChange={(e) =>
                setFormState((p) => ({ ...p, whatsappPhoneNumberId: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>Business Account ID</Label>
            <Input
              className="font-mono-code text-xs"
              value={formState.whatsappBusinessAccountId}
              onChange={(e) =>
                setFormState((p) => ({ ...p, whatsappBusinessAccountId: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>Permanent Access Token</Label>
            <Input
              type="password"
              className="font-mono-code text-xs"
              placeholder={data?.whatsappAccessToken?.masked || "EAAB••••••••"}
              value={formState.whatsappAccessTokenInput}
              onChange={(e) =>
                setFormState((p) => ({ ...p, whatsappAccessTokenInput: e.target.value }))
              }
            />
          </div>
        </div>
      </div>

      {/* SMS Gateway */}
      <div className="card-surface p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-gray-900">SMS Gateway (DLT)</h3>
          <p className="text-xs text-gray-500">Transactional SMS alerts for India DLT compliance.</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label>Provider</Label>
            <Select
              value={formState.smsProvider}
              onValueChange={(v) => setFormState((p) => ({ ...p, smsProvider: v }))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MSG91">MSG91</SelectItem>
                <SelectItem value="TWILIO">Twilio</SelectItem>
                <SelectItem value="GUPSHUP">Gupshup</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Sender ID</Label>
            <Input
              className="font-mono-code uppercase text-xs"
              placeholder="EDPULS"
              value={formState.smsSenderId}
              onChange={(e) => setFormState((p) => ({ ...p, smsSenderId: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>DLT Template ID</Label>
            <Input
              className="font-mono-code text-xs"
              value={formState.smsDltTemplateId}
              onChange={(e) => setFormState((p) => ({ ...p, smsDltTemplateId: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>API Key</Label>
            <Input
              type="password"
              className="font-mono-code text-xs"
              placeholder={data?.smsApiKey?.masked || "••••••••"}
              value={formState.smsApiKeyInput}
              onChange={(e) => setFormState((p) => ({ ...p, smsApiKeyInput: e.target.value }))}
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
            <CheckCircle2 className="h-4 w-4" />
            {saveMutation.isPending ? "Saving..." : "Save Communication Settings"}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* 6. Feature Toggles (Module Management) */
const MODULE_ITEMS: Array<{
  key: keyof Omit<ModuleToggles, "weeklyFocusGoalMinutes">;
  title: string;
  description: string;
}> = [
  {
    key: "onlineExamsEnabled",
    title: "Online Exams",
    description: "Show published test scores, section-wise analytics, and batch ranks in Student App.",
  },
  {
    key: "liveClassesZoomEnabled",
    title: "Live Classes (Zoom)",
    description: "Enable live video class join links directly inside daily timetable sessions.",
  },
  {
    key: "transportModuleEnabled",
    title: "Transport Module",
    description: "Display institute bus routes, pickup timings, and transport pass status.",
  },
  {
    key: "focusModeEnabled",
    title: "Focus Mode & Pomodoro",
    description: "Enable study timer sessions and weekly focus goal tracking for students.",
  },
  {
    key: "gamifiedBadgesEnabled",
    title: "Gamified Progress & Badges",
    description: "Show achievement badges, study streaks, and milestone celebrations.",
  },
  {
    key: "whatsappRemindersEnabled",
    title: "WhatsApp Fee Reminders",
    description: "Allow automated and 1-click WhatsApp fee due reminders to guardians.",
  },
];

export function ModuleTogglesSettingsTab() {
  const queryClient = useQueryClient();
  const [modules, setModules] = useState<ModuleToggles>({
    onlineExamsEnabled: true,
    liveClassesZoomEnabled: false,
    transportModuleEnabled: false,
    focusModeEnabled: true,
    gamifiedBadgesEnabled: true,
    whatsappRemindersEnabled: false,
    weeklyFocusGoalMinutes: 600,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["settings-modules"],
    queryFn: async () => {
      const res = await apiClient.get<ModuleToggles>("/admin/settings/modules");
      return res.data;
    },
  });

  useEffect(() => {
    if (data) setModules(data);
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async (nextState: ModuleToggles) =>
      apiClient.patch("/admin/settings/modules", nextState),
    onSuccess: async () => {
      toast.success("Module feature flags updated");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["settings-modules"] }),
        queryClient.invalidateQueries({ queryKey: ["public-config"] }),
      ]);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (isLoading) return <Skeleton className="h-[420px] rounded-2xl" />;
  if (isError) return <ErrorCard error={error} onRetry={() => void refetch()} />;

  return (
    <div className="card-surface overflow-hidden">
      <div className="border-b border-gray-100 px-6 py-5">
        <h3 className="font-display text-base font-semibold text-gray-900">
          Student App Feature Flags
        </h3>
        <p className="text-xs text-gray-500">
          Toggle Student App modules instantaneously without redeploying mobile builds.
        </p>
      </div>

      <div className="divide-y divide-gray-100">
        {MODULE_ITEMS.map((item) => (
          <div key={item.key} className="flex items-center justify-between gap-4 px-6 py-4">
            <div>
              <p className="text-sm font-semibold text-gray-900">{item.title}</p>
              <p className="text-xs text-gray-500">{item.description}</p>
            </div>
            <Switch
              checked={Boolean(modules[item.key])}
              onCheckedChange={(checked) => {
                const updated = { ...modules, [item.key]: checked };
                setModules(updated);
                saveMutation.mutate(updated);
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
