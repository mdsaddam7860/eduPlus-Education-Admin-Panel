"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Zap, ShieldCheck, Smartphone, Key } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorCard } from "@/components/shared/error-card";
import type { AuthSettings, PaymentSettings } from "@/types/api";

export function AuthSecuritySettingsTab() {
  const queryClient = useQueryClient();

  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [appleEnabled, setAppleEnabled] = useState(false);
  const [phoneOtpEnabled, setPhoneOtpEnabled] = useState(true);
  const [firebaseProjectId, setFirebaseProjectId] = useState("");
  const [googleClientId, setGoogleClientId] = useState("");
  const [appleClientId, setAppleClientId] = useState("");
  const [firebaseApiKeyInput, setFirebaseApiKeyInput] = useState("");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["settings-auth"],
    queryFn: async () => {
      const res = await apiClient.get<AuthSettings>("/admin/settings/auth");
      return res.data;
    },
  });

  useEffect(() => {
    if (data) {
      setGoogleEnabled(data.googleLoginEnabled);
      setAppleEnabled(data.appleLoginEnabled);
      setPhoneOtpEnabled(data.phoneOtpEnabled);
      setFirebaseProjectId(data.firebaseProjectId || "");
      setGoogleClientId(data.googleClientId || "");
      setAppleClientId(data.appleClientId || "");
      setFirebaseApiKeyInput("");
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        googleLoginEnabled: googleEnabled,
        appleLoginEnabled: appleEnabled,
        phoneOtpEnabled,
        firebaseProjectId: firebaseProjectId.trim() || null,
        googleClientId: googleClientId.trim() || null,
        appleClientId: appleClientId.trim() || null,
      };
      if (firebaseApiKeyInput.trim()) {
        payload.firebaseApiKey = firebaseApiKeyInput.trim();
      }
      return apiClient.patch("/admin/settings/auth", payload);
    },
    onSuccess: async () => {
      toast.success("Authentication & security settings updated");
      setFirebaseApiKeyInput("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["settings-auth"] }),
        queryClient.invalidateQueries({ queryKey: ["public-config"] }),
      ]);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (isLoading) return <Skeleton className="h-[420px] rounded-2xl" />;
  if (isError) return <ErrorCard error={error} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      {/* 3-Column Login Providers */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="card-surface p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <Switch checked={googleEnabled} onCheckedChange={setGoogleEnabled} />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-gray-900">Google Login</h3>
            <p className="mt-1 text-xs text-gray-500">
              Allow students to sign in with Google OAuth in the mobile app.
            </p>
          </div>
        </div>

        <div className="card-surface p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-800">
              <Key className="h-5 w-5" />
            </div>
            <Switch checked={appleEnabled} onCheckedChange={setAppleEnabled} />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-gray-900">Apple Login</h3>
            <p className="mt-1 text-xs text-gray-500">
              Enable Sign in with Apple for iOS Student App builds.
            </p>
          </div>
        </div>

        <div className="card-surface p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Smartphone className="h-5 w-5" />
            </div>
            <Switch checked={phoneOtpEnabled} onCheckedChange={setPhoneOtpEnabled} />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-gray-900">Phone OTP</h3>
            <p className="mt-1 text-xs text-gray-500">
              SMS one-time password verification via Firebase Auth.
            </p>
          </div>
        </div>
      </div>

      {/* Firebase & OAuth Credentials */}
      <div className="card-surface p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-gray-900">
            Firebase & OAuth Credentials
          </h3>
          <p className="text-xs text-gray-500">
            Encrypted secrets are never displayed in plaintext. Leave secret fields blank to preserve existing keys.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Firebase Project ID</Label>
            <Input
              className="font-mono-code text-xs"
              placeholder="edupulse-prod-8912"
              value={firebaseProjectId}
              onChange={(e) => setFirebaseProjectId(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Firebase Web API Key</Label>
              {data?.firebaseApiKey?.isSet && (
                <span className="font-mono-code text-[11px] text-emerald-700">
                  Configured ({data.firebaseApiKey.masked || "••••••••"})
                </span>
              )}
            </div>
            <Input
              type="password"
              className="font-mono-code text-xs"
              placeholder={data?.firebaseApiKey?.masked || "Enter new Firebase API key"}
              value={firebaseApiKeyInput}
              onChange={(e) => setFirebaseApiKeyInput(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Google OAuth Client ID</Label>
            <Input
              className="font-mono-code text-xs"
              placeholder="1234567890-abc.apps.googleusercontent.com"
              value={googleClientId}
              onChange={(e) => setGoogleClientId(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Apple Service / Client ID</Label>
            <Input
              className="font-mono-code text-xs"
              placeholder="com.edupulse.student.signin"
              value={appleClientId}
              onChange={(e) => setAppleClientId(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
            <CheckCircle2 className="h-4 w-4" />
            {saveMutation.isPending ? "Saving..." : "Save Auth Settings"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function PaymentGatewaysSettingsTab() {
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<"TEST" | "LIVE">("TEST");
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    mode: string;
    latencyMs: number;
    message: string;
  } | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["settings-payments"],
    queryFn: async () => {
      const res = await apiClient.get<PaymentSettings>("/admin/settings/payments");
      return res.data;
    },
  });

  useEffect(() => {
    if (data) {
      setMode(data.razorpayMode);
      setKeyId("");
      setKeySecret("");
      setWebhookSecret("");
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = { razorpayMode: mode };
      if (keyId.trim()) payload.razorpayKeyId = keyId.trim();
      if (keySecret.trim()) payload.razorpayKeySecret = keySecret.trim();
      if (webhookSecret.trim()) payload.razorpayWebhookSecret = webhookSecret.trim();
      return apiClient.patch("/admin/settings/payments", payload);
    },
    onSuccess: async () => {
      toast.success("Razorpay gateway configuration saved");
      setKeyId("");
      setKeySecret("");
      setWebhookSecret("");
      await queryClient.invalidateQueries({ queryKey: ["settings-payments"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const testMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post<{
        ok: boolean;
        mode: string;
        latencyMs: number;
        message: string;
      }>("/admin/settings/payments/razorpay/test");
      return res.data;
    },
    onSuccess: (res) => {
      setTestResult(res);
      if (res.ok) toast.success(`Razorpay connected (${res.latencyMs}ms)`);
      else toast.error(res.message);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (isLoading) return <Skeleton className="h-[360px] rounded-2xl" />;
  if (isError) return <ErrorCard error={error} onRetry={() => void refetch()} />;

  return (
    <div className="card-surface p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="font-display text-base font-semibold text-gray-900">
              Razorpay Payment Gateway
            </h3>
            <Badge variant={mode === "LIVE" ? "success" : "warning"}>
              {mode === "LIVE" ? "Live Mode" : "Test Mode"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Configure Razorpay API keys for online Student App fee payments and webhook reconciliation.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-xl bg-gray-50 px-3.5 py-2">
          <span className="text-xs font-medium text-gray-600">Test</span>
          <Switch
            checked={mode === "LIVE"}
            onCheckedChange={(checked) => setMode(checked ? "LIVE" : "TEST")}
          />
          <span className="text-xs font-semibold text-gray-900">Live</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label>Razorpay Key ID</Label>
            {data?.razorpayKeyId?.isSet && (
              <span className="font-mono-code text-[11px] text-emerald-700">
                {data.razorpayKeyId.masked || "Set"}
              </span>
            )}
          </div>
          <Input
            type="password"
            className="font-mono-code text-xs"
            placeholder={data?.razorpayKeyId?.masked || "rzp_test_••••••••"}
            value={keyId}
            onChange={(e) => setKeyId(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label>Razorpay Key Secret</Label>
            {data?.razorpayKeySecret?.isSet && (
              <span className="font-mono-code text-[11px] text-emerald-700">
                {data.razorpayKeySecret.masked || "Set"}
              </span>
            )}
          </div>
          <Input
            type="password"
            className="font-mono-code text-xs"
            placeholder={data?.razorpayKeySecret?.masked || "••••••••••••"}
            value={keySecret}
            onChange={(e) => setKeySecret(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label>Webhook Secret</Label>
            {data?.razorpayWebhookSecret?.isSet && (
              <span className="font-mono-code text-[11px] text-emerald-700">
                {data.razorpayWebhookSecret.masked || "Set"}
              </span>
            )}
          </div>
          <Input
            type="password"
            className="font-mono-code text-xs"
            placeholder={data?.razorpayWebhookSecret?.masked || "••••••••••••"}
            value={webhookSecret}
            onChange={(e) => setWebhookSecret(e.target.value)}
          />
        </div>
      </div>

      {testResult && (
        <div
          className={`flex items-center justify-between rounded-xl px-4 py-3 text-xs ${
            testResult.ok ? "bg-[#ECFDF5] text-[#047857]" : "bg-[#FEF2F2] text-[#BE123C]"
          }`}
        >
          <span>{testResult.message}</span>
          <span className="font-mono-code font-semibold tabular-nums">
            {testResult.mode} · {testResult.latencyMs}ms
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={testMutation.isPending}
          onClick={() => testMutation.mutate()}
        >
          <Zap className="h-4 w-4" />
          {testMutation.isPending ? "Testing..." : "Test Connection"}
        </Button>

        <Button disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
          <CheckCircle2 className="h-4 w-4" />
          {saveMutation.isPending ? "Saving..." : "Save Gateway Settings"}
        </Button>
      </div>
    </div>
  );
}
