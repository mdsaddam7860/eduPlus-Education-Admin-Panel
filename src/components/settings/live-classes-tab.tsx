"use client";

import {
  CheckCircle2,
  XCircle,
  RefreshCw,
  Video,
  Terminal,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useZoomIntegrationStatus } from "@/hooks/use-zoom-live-classes";
import { formatZoomError } from "@/lib/zoom";

const REQUIRED_ENV_VARS = [
  {
    name: "ZOOM_ACCOUNT_ID",
    desc: "Server-to-Server OAuth Account ID from Zoom Marketplace",
  },
  { name: "ZOOM_CLIENT_ID", desc: "Server-to-Server OAuth Client ID" },
  {
    name: "ZOOM_CLIENT_SECRET",
    desc: "Server-to-Server OAuth Client Secret (server-only)",
  },
  {
    name: "ZOOM_HOST_EMAIL",
    desc: "Licensed or Basic Zoom host email used to create meetings",
  },
  {
    name: "ZOOM_SDK_KEY",
    desc: "Meeting SDK Key for in-app Student App joins (if enabled)",
  },
  {
    name: "ZOOM_SDK_SECRET",
    desc: "Meeting SDK Secret (server-only, never exposed to UI)",
  },
];

export function LiveClassesSettingsTab() {
  const { data, isLoading, isError, error, refetch, isFetching } =
    useZoomIntegrationStatus(true);

  const handleTestConnection = async () => {
    const result = await refetch();
    if (result.data?.connected) {
      toast.success(
        `Zoom connected${
          result.data.hostEmail ? ` (${result.data.hostEmail})` : ""
        }`
      );
    } else if (result.error) {
      toast.error(formatZoomError(result.error, "Zoom connection test failed"));
    } else {
      toast.error(result.data?.error || "Zoom is not connected");
    }
  };

  if (isLoading) return <Skeleton className="h-[340px] rounded-2xl" />;

  const connected = Boolean(!isError && data?.connected);
  const errorText = isError
    ? formatZoomError(error, "Unable to reach Zoom integration status endpoint")
    : data?.error || null;

  return (
    <div className="space-y-6">
      <div className="card-surface p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Video className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="font-display text-base font-semibold text-gray-900">
                  Integrations · Zoom Live Classes
                </h3>
                <Badge variant={connected ? "success" : "danger"}>
                  {connected ? "Connected" : "Not connected"}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-gray-500">
                Verifies live Server-to-Server OAuth connectivity between the
                backend API and Zoom.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFetching}
            onClick={() => void handleTestConnection()}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
            />
            {isFetching ? "Testing..." : "Test connection"}
          </Button>
        </div>

        {connected ? (
          <div className="flex items-center gap-2.5 rounded-2xl bg-[#ECFDF5] px-4 py-3.5 text-xs text-[#047857]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Connected as host{" "}
              <strong className="font-mono-code font-semibold">
                {data?.hostEmail || "Configured Zoom Host"}
              </strong>
              . Admins and Faculty can create Zoom meetings directly from
              Batches.
            </span>
          </div>
        ) : (
          <div className="flex items-start gap-2.5 rounded-2xl bg-[#FEF2F2] px-4 py-3.5 text-xs text-[#BE123C]">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Not connected</p>
              <p className="mt-0.5">
                {errorText ||
                  "Zoom credentials are missing or invalid on the backend server."}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Required Server Environment Variables (Names Only) */}
      <div className="card-surface p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-gray-500" />
          <h4 className="font-display text-sm font-semibold text-gray-900">
            Required Server Environment Variables
          </h4>
        </div>
        <p className="text-xs text-gray-500">
          Configure these variables in your backend deployment environment
          (Railway / `.env`). Secret values are never exposed to or stored in
          the browser.
        </p>

        <div className="divide-y divide-gray-100 rounded-2xl border border-gray-100 bg-[#F9FAFB]">
          {REQUIRED_ENV_VARS.map((item) => (
            <div
              key={item.name}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
            >
              <code className="font-mono-code font-semibold text-gray-900">
                {item.name}
              </code>
              <span className="text-gray-500">{item.desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
