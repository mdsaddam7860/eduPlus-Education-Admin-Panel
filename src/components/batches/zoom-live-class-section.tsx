"use client";

import { useState } from "react";
import {
  Video,
  Copy,
  Check,
  Eye,
  EyeOff,
  ExternalLink,
  Loader2,
  Link2,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  formatMeetingNumber,
  formatZoomError,
  parseZoomJoinUrl,
} from "@/lib/zoom";
import {
  useAttachZoomLink,
  useCreateZoomMeeting,
} from "@/hooks/use-zoom-live-classes";
import type { ZoomMeetingDetails } from "@/types/api";

interface ZoomLiveClassSectionProps {
  isOnline: boolean;
  onToggleOnline: (next: boolean) => void;
  hasValidSchedule: boolean;
  meeting: ZoomMeetingDetails | null;
  onMeetingCreated: (meeting: ZoomMeetingDetails) => void;
  ensureSessionId: () => Promise<string | null>;
}

export function ZoomLiveClassSection({
  isOnline,
  onToggleOnline,
  hasValidSchedule,
  meeting,
  onMeetingCreated,
  ensureSessionId,
}: ZoomLiveClassSectionProps) {
  const [useExistingLink, setUseExistingLink] = useState(false);
  const [linkInput, setLinkInput] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const createZoomMutation = useCreateZoomMeeting();
  const attachLinkMutation = useAttachZoomLink();

  const parsedLink = linkInput.trim() ? parseZoomJoinUrl(linkInput) : null;
  const linkInvalid = Boolean(linkInput.trim()) && !parsedLink;

  const copyValue = async (field: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(field);
    toast.success(`${field} copied`);
    setTimeout(() => setCopiedField(null), 1600);
  };

  const handleCreateZoom = async () => {
    const sessionId = await ensureSessionId();
    if (!sessionId) return;
    try {
      const created = await createZoomMutation.mutateAsync(sessionId);
      onMeetingCreated(created);
      toast.success("Zoom meeting created");
    } catch (err) {
      toast.error(formatZoomError(err, "Unable to create Zoom meeting"));
    }
  };

  const handleAttachExisting = async () => {
    if (!parsedLink) return;
    const sessionId = await ensureSessionId();
    if (!sessionId) return;
    try {
      const saved = await attachLinkMutation.mutateAsync({
        sessionId,
        joinUrl: parsedLink.joinUrl,
      });
      onMeetingCreated(saved);
      setUseExistingLink(false);
      setLinkInput("");
      toast.success("Existing Zoom link attached");
    } catch (err) {
      toast.error(formatZoomError(err, "Unable to attach Zoom link"));
    }
  };

  return (
    <div className="space-y-3.5 rounded-2xl border border-gray-100 bg-[#F9FAFB] p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Video className="h-4 w-4 text-[var(--color-brand-primary)]" />
          <div>
            <p className="text-xs font-semibold text-gray-900">Live class</p>
            <p className="text-[11px] text-gray-500">Online (Zoom)</p>
          </div>
        </div>
        <Switch checked={isOnline} onCheckedChange={onToggleOnline} />
      </div>

      {isOnline && (
        <div className="space-y-3 border-t border-gray-200/70 pt-3">
          {meeting ? (
            <div className="space-y-3 rounded-xl bg-white p-3.5 border border-gray-100">
              <div className="flex items-center justify-between">
                <Badge variant="success">Live Meeting Ready</Badge>
                {meeting.joinUrl && (
                  <a
                    href={meeting.joinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-brand-primary)] hover:underline"
                  >
                    Test open
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              {/* Meeting Number */}
              <div className="flex items-center justify-between gap-2 rounded-lg bg-[#F9FAFB] px-3 py-2">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-gray-400">
                    Meeting Number
                  </p>
                  <p className="font-mono-code text-xs font-semibold text-gray-900 tabular-nums">
                    {formatMeetingNumber(meeting.meetingNumber)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() =>
                    void copyValue("Meeting number", meeting.meetingNumber)
                  }
                >
                  {copiedField === "Meeting number" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>

              {/* Passcode */}
              {meeting.passcode && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-[#F9FAFB] px-3 py-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-gray-400">
                      Passcode
                    </p>
                    <p className="font-mono-code text-xs font-semibold text-gray-900">
                      {showPasscode ? meeting.passcode : "••••••••"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setShowPasscode((s) => !s)}
                      title={showPasscode ? "Hide passcode" : "Reveal passcode"}
                    >
                      {showPasscode ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() =>
                        void copyValue("Passcode", meeting.passcode || "")
                      }
                    >
                      {copiedField === "Passcode" ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {/* Join Link */}
              {meeting.joinUrl && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-[#F9FAFB] px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-gray-400">
                      Join Link
                    </p>
                    <p className="truncate font-mono-code text-[11px] text-gray-700">
                      {meeting.joinUrl}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0"
                    onClick={() => void copyValue("Join link", meeting.joinUrl)}
                  >
                    {copiedField === "Join link" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {!useExistingLink ? (
                <>
                  <Button
                    type="button"
                    className="w-full"
                    disabled={!hasValidSchedule || createZoomMutation.isPending}
                    onClick={() => void handleCreateZoom()}
                  >
                    {createZoomMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Creating Zoom meeting...
                      </>
                    ) : (
                      <>
                        <Video className="h-4 w-4" />
                        Create Zoom meeting
                      </>
                    )}
                  </Button>
                  {!hasValidSchedule && (
                    <p className="text-[11px] text-amber-700">
                      Enter a valid date, start time, and end time first.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setUseExistingLink(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-brand-primary)] hover:underline cursor-pointer"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Use an existing Zoom link instead
                  </button>
                </>
              ) : (
                <div className="space-y-2.5 rounded-xl bg-white p-3.5 border border-gray-100">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Existing Zoom Join Link</Label>
                    <button
                      type="button"
                      onClick={() => {
                        setUseExistingLink(false);
                        setLinkInput("");
                      }}
                      className="text-[11px] text-gray-500 hover:text-gray-800 cursor-pointer"
                    >
                      Back to auto-create
                    </button>
                  </div>

                  <Input
                    type="url"
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    placeholder="https://us02web.zoom.us/j/12345678901?pwd=..."
                    className="font-mono-code text-xs"
                  />

                  {linkInvalid && (
                    <p className="text-[11px] text-rose-600">
                      Link must match
                      https://&lt;domain&gt;.zoom.us/j/&lt;digits&gt;?pwd=...
                    </p>
                  )}

                  {parsedLink && (
                    <div className="rounded-lg bg-indigo-50/60 px-3 py-2 text-[11px] text-indigo-950 space-y-0.5">
                      <p>
                        Meeting Number:{" "}
                        <strong className="font-mono-code tabular-nums">
                          {formatMeetingNumber(parsedLink.meetingNumber)}
                        </strong>
                      </p>
                      <p>
                        Passcode:{" "}
                        <strong className="font-mono-code">
                          {parsedLink.passcode || "None in URL"}
                        </strong>
                      </p>
                    </div>
                  )}

                  <Button
                    type="button"
                    size="sm"
                    className="w-full"
                    disabled={
                      !parsedLink ||
                      !hasValidSchedule ||
                      attachLinkMutation.isPending
                    }
                    onClick={() => void handleAttachExisting()}
                  >
                    {attachLinkMutation.isPending ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Saving Zoom link...
                      </>
                    ) : (
                      "Save Zoom Link"
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Notes for Admins */}
          <div className="flex items-start gap-2 rounded-xl bg-amber-50/70 px-3 py-2.5 text-[11px] text-amber-900">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            <ul className="space-y-1">
              <li>
                In your Zoom account,{" "}
                <strong>&ldquo;Only authenticated users can join&rdquo;</strong>{" "}
                must be <strong>OFF</strong>, otherwise students in the app
                cannot join.
              </li>
              <li>
                Students can join from <strong>15 minutes before</strong> the
                start time until <strong>30 minutes after</strong> the end.
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
