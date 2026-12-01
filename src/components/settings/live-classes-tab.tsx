"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Video } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorCard } from "@/components/shared/error-card";
import type { LiveClassSettings } from "@/types/api";

export function LiveClassesSettingsTab() {
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(false);
  const [zoomAccountId, setZoomAccountId] = useState("");
  const [zoomClientId, setZoomClientId] = useState("");
  const [zoomClientSecret, setZoomClientSecret] = useState("");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["settings-live-classes"],
    queryFn: async () => {
      const res = await apiClient.get<LiveClassSettings>("/admin/settings/live-classes");
      return res.data;
    },
  });

  useEffect(() => {
    if (data) {
      setEnabled(data.liveClassesZoomEnabled);
      setZoomAccountId(data.zoomAccountId || "");
      setZoomClientId(data.zoomClientId || "");
      setZoomClientSecret("");
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        liveClassesZoomEnabled: enabled,
        zoomAccountId: zoomAccountId.trim() || null,
        zoomClientId: zoomClientId.trim() || null,
      };
      if (zoomClientSecret.trim()) {
        payload.zoomClientSecret = zoomClientSecret.trim();
      }
      return apiClient.patch("/admin/settings/live-classes", payload);
    },
    onSuccess: async () => {
      toast.success("Live Classes (Zoom) settings saved");
      setZoomClientSecret("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["settings-live-classes"] }),
        queryClient.invalidateQueries({ queryKey: ["public-config"] }),
      ]);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (isLoading) return <Skeleton className="h-[340px] rounded-2xl" />;
  if (isError) return <ErrorCard error={error} onRetry={() => void refetch()} />;

  return (
    <div className="card-surface p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Video className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-base font-semibold text-gray-900">
                Live Classes (Zoom Server-to-Server OAuth)
              </h3>
              <Badge variant={enabled ? "success" : "neutral"}>
                {enabled ? "Enabled" : "Disabled"}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-gray-500">
              Enable automatic Zoom meeting creation when scheduling hybrid batch sessions.
            </p>
          </div>
        </div>

        <Switch checked={enabled} onCheckedChange={setEnabled} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label>Zoom Account ID</Label>
          <Input
            className="font-mono-code text-xs"
            placeholder="Account ID"
            value={zoomAccountId}
            onChange={(e) => setZoomAccountId(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Zoom Client ID</Label>
          <Input
            className="font-mono-code text-xs"
            placeholder="Client ID"
            value={zoomClientId}
            onChange={(e) => setZoomClientId(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label>Zoom Client Secret</Label>
            {data?.zoomClientSecret?.isSet && (
              <span className="font-mono-code text-[11px] text-emerald-700">
                {data.zoomClientSecret.masked || "Configured"}
              </span>
            )}
          </div>
          <Input
            type="password"
            className="font-mono-code text-xs"
            placeholder={data?.zoomClientSecret?.masked || "••••••••••••"}
            value={zoomClientSecret}
            onChange={(e) => setZoomClientSecret(e.target.value)}
          />
        </div>
      </div>

      <div className="flex justify-end border-t border-gray-100 pt-4">
        <Button disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
          <CheckCircle2 className="h-4 w-4" />
          {saveMutation.isPending ? "Saving..." : "Save Zoom Settings"}
        </Button>
      </div>
    </div>
  );
}
