"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Calendar,
  Clock,
  MapPin,
  User,
  Trash2,
  Pencil,
  Video,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatDate, formatTimeRange } from "@/lib/format";
import {
  formatMeetingNumber,
  formatZoomError,
  getSessionZoomMeeting,
} from "@/lib/zoom";
import { useApp } from "@/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorCard } from "@/components/shared/error-card";
import { ZoomLiveClassSection } from "@/components/batches/zoom-live-class-section";
import {
  useDeleteZoomMeeting,
  useUpdateZoomMeeting,
} from "@/hooks/use-zoom-live-classes";
import type {
  Batch,
  BatchSession,
  SessionStatus,
  SessionType,
  ZoomMeetingDetails,
} from "@/types/api";

const batchSchema = z.object({
  name: z.string().min(2, "Batch name required"),
  course: z.string().min(2, "Course name required"),
  academicYear: z.string().min(4, "Academic year required"),
  isActive: z.boolean(),
});

const sessionSchema = z.object({
  batchId: z.string().min(1, "Select a batch"),
  type: z.enum(["CLASS", "STUDY_SPRINT", "TEST"]),
  subject: z.string().min(2, "Subject is required"),
  topic: z.string().min(2, "Topic is required"),
  room: z.string().optional(),
  faculty: z.string().optional(),
  startTime: z.string().min(1, "Start date & time required"),
  endTime: z.string().min(1, "End date & time required"),
  status: z.enum([
    "SCHEDULED",
    "LIVE",
    "ONGOING",
    "COMPLETED",
    "CANCELLED",
    "RESCHEDULED",
  ]),
});
type SessionFormValues = z.infer<typeof sessionSchema>;

function toLocalDatetimeInput(date: Date): string {
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

type PendingZoomDeleteAction =
  | { kind: "OFFLINE" }
  | { kind: "CANCEL"; values: SessionFormValues }
  | { kind: "DELETE_SESSION"; session: BatchSession };

function getSessionStatusVariant(
  status: SessionStatus
): "default" | "success" | "warning" | "danger" | "neutral" {
  switch (status) {
    case "LIVE":
    case "ONGOING":
      return "default";
    case "COMPLETED":
      return "success";
    case "RESCHEDULED":
      return "warning";
    case "CANCELLED":
      return "danger";
    default:
      return "neutral";
  }
}
export default function BatchesPage() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { canWriteAcademics } = useApp();

  const [selectedBatchId, setSelectedBatchId] = useState<string>("");
  const [onlyLiveFilter, setOnlyLiveFilter] = useState(false);

  const [batchDrawerOpen, setBatchDrawerOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);

  const [sessionDrawerOpen, setSessionDrawerOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<BatchSession | null>(
    null
  );
  const [isOnlineZoom, setIsOnlineZoom] = useState(false);
  const [activeZoomMeeting, setActiveZoomMeeting] =
    useState<ZoomMeetingDetails | null>(null);
  const [confirmZoomDelete, setConfirmZoomDelete] =
    useState<PendingZoomDeleteAction | null>(null);

  const updateZoomMutation = useUpdateZoomMeeting();
  const deleteZoomMutation = useDeleteZoomMeeting();

  const {
    data: batches,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["batches"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Batch[] }>("/admin/batches");
      return res.data.items;
    },
  });

  useEffect(() => {
    const paramBatch = searchParams.get("batchId");
    if (paramBatch) {
      setSelectedBatchId(paramBatch);
    } else if (
      !selectedBatchId &&
      batches &&
      batches.length > 0 &&
      batches[0]
    ) {
      setSelectedBatchId(batches[0].id);
    }
  }, [batches, searchParams, selectedBatchId]);

  const { data: sessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ["sessions", selectedBatchId],
    queryFn: async () => {
      const res = await apiClient.get<{ items: BatchSession[] }>(
        "/admin/sessions",
        {
          params: selectedBatchId ? { batchId: selectedBatchId } : undefined,
        }
      );
      return res.data.items;
    },
    enabled: Boolean(selectedBatchId),
  });

  const visibleSessions = useMemo(() => {
    const items = sessions ?? [];
    if (!onlyLiveFilter) return items;
    return items.filter((s) => Boolean(getSessionZoomMeeting(s)));
  }, [sessions, onlyLiveFilter]);

  const batchForm = useForm<z.infer<typeof batchSchema>>({
    resolver: zodResolver(batchSchema),
    defaultValues: {
      name: "",
      course: "",
      academicYear: "2026-27",
      isActive: true,
    },
  });

  const sessionForm = useForm<SessionFormValues>({
    resolver: zodResolver(sessionSchema),
    defaultValues: {
      batchId: "",
      type: "CLASS",
      subject: "",
      topic: "",
      room: "",
      faculty: "",
      startTime: "",
      endTime: "",
      status: "SCHEDULED",
    },
  });

  const saveBatchMutation = useMutation({
    mutationFn: async (vals: z.infer<typeof batchSchema>) => {
      if (editingBatch)
        return apiClient.patch(`/admin/batches/${editingBatch.id}`, vals);
      return apiClient.post("/admin/batches", vals);
    },
    onSuccess: async () => {
      toast.success(editingBatch ? "Batch updated" : "Batch created");
      await queryClient.invalidateQueries({ queryKey: ["batches"] });
      setBatchDrawerOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const persistSession = async (
    vals: SessionFormValues
  ): Promise<BatchSession> => {
    const payload = {
      batchId: vals.batchId,
      type: vals.type,
      subject: vals.subject,
      topic: vals.topic,
      room: vals.room || undefined,
      faculty: vals.faculty || undefined,
      startTime: new Date(vals.startTime).toISOString(),
      endTime: new Date(vals.endTime).toISOString(),
      status: vals.status,
    };
    if (editingSession) {
      const res = await apiClient.patch<BatchSession>(
        `/admin/sessions/${editingSession.id}`,
        payload
      );
      return res.data;
    }
    const res = await apiClient.post<BatchSession>("/admin/sessions", payload);
    return res.data;
  };

  const ensureSessionId = async (): Promise<string | null> => {
    if (editingSession?.id) return editingSession.id;
    const valid = await sessionForm.trigger();
    if (!valid) {
      toast.error(
        "Please fill in required session details before creating a Zoom meeting."
      );
      return null;
    }
    try {
      const created = await persistSession(sessionForm.getValues());
      setEditingSession(created);
      await queryClient.invalidateQueries({ queryKey: ["sessions"] });
      return created.id;
    } catch (err) {
      toast.error(getApiErrorMessage(err));
      return null;
    }
  };

  const saveSessionMutation = useMutation({
    mutationFn: async (vals: SessionFormValues) => {
      const prevStart = editingSession?.startTime
        ? new Date(editingSession.startTime).getTime()
        : null;
      const prevEnd = editingSession?.endTime
        ? new Date(editingSession.endTime).getTime()
        : null;
      const nextStart = new Date(vals.startTime).getTime();
      const nextEnd = new Date(vals.endTime).getTime();

      const saved = await persistSession(vals);

      // If date/time changed on a session that has a Zoom meeting, sync Zoom
      if (
        editingSession &&
        activeZoomMeeting &&
        vals.status !== "CANCELLED" &&
        (prevStart !== nextStart || prevEnd !== nextEnd)
      ) {
        try {
          await updateZoomMutation.mutateAsync(saved.id);
          toast.success("Zoom meeting updated");
        } catch (err) {
          toast.error(
            formatZoomError(err, "Session saved, but Zoom update failed")
          );
        }
      }

      return saved;
    },
    onSuccess: async () => {
      toast.success(editingSession ? "Session updated" : "Session scheduled");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["sessions"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      setSessionDrawerOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteSessionMutation = useMutation({
    mutationFn: async (sess: BatchSession) => {
      if (getSessionZoomMeeting(sess)) {
        try {
          await deleteZoomMutation.mutateAsync(sess.id);
        } catch {
          // proceed with session deletion even if Zoom meeting was already removed
        }
      }
      await apiClient.delete(`/admin/sessions/${sess.id}`);
    },
    onSuccess: async () => {
      toast.success("Session deleted");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["sessions"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const handleSessionSubmit = (vals: SessionFormValues) => {
    if (editingSession && activeZoomMeeting && vals.status === "CANCELLED") {
      setConfirmZoomDelete({ kind: "CANCEL", values: vals });
      return;
    }
    saveSessionMutation.mutate(vals);
  };

  const handleConfirmZoomDelete = async () => {
    if (!confirmZoomDelete) return;
    try {
      if (confirmZoomDelete.kind === "OFFLINE" && editingSession) {
        await deleteZoomMutation.mutateAsync(editingSession.id);
        setActiveZoomMeeting(null);
        setIsOnlineZoom(false);
        toast.success("Zoom meeting deleted & session switched to offline");
      } else if (confirmZoomDelete.kind === "CANCEL" && editingSession) {
        await deleteZoomMutation.mutateAsync(editingSession.id);
        setActiveZoomMeeting(null);
        setIsOnlineZoom(false);
        await saveSessionMutation.mutateAsync(confirmZoomDelete.values);
      } else if (confirmZoomDelete.kind === "DELETE_SESSION") {
        await deleteSessionMutation.mutateAsync(confirmZoomDelete.session);
      }
      setConfirmZoomDelete(null);
    } catch (err) {
      toast.error(formatZoomError(err, "Failed to delete Zoom meeting"));
    }
  };

  const openBatchDrawer = (batch?: Batch) => {
    if (batch) {
      setEditingBatch(batch);
      batchForm.reset({
        name: batch.name,
        course: batch.course,
        academicYear: batch.academicYear,
        isActive: batch.isActive,
      });
    } else {
      setEditingBatch(null);
      batchForm.reset({
        name: "",
        course: "",
        academicYear: "2026-27",
        isActive: true,
      });
    }
    setBatchDrawerOpen(true);
  };

  const openSessionDrawer = (sess?: BatchSession) => {
    if (sess) {
      setEditingSession(sess);
      const existingZoom = getSessionZoomMeeting(sess);
      setActiveZoomMeeting(existingZoom);
      setIsOnlineZoom(Boolean(existingZoom));
      sessionForm.reset({
        batchId: sess.batchId,
        type: sess.type,
        subject: sess.subject,
        topic: sess.topic,
        room: sess.room || "",
        faculty: sess.faculty || "",
        startTime: toLocalDatetimeInput(new Date(sess.startTime)),
        endTime: toLocalDatetimeInput(new Date(sess.endTime)),
        status: sess.status,
      });
    } else {
      setEditingSession(null);
      setActiveZoomMeeting(null);
      setIsOnlineZoom(false);
      const start = new Date();
      start.setMinutes(start.getMinutes() + 15, 0, 0);
      const end = new Date(start.getTime() + 60 * 60_000);
      sessionForm.reset({
        batchId: selectedBatchId,
        type: "CLASS",
        subject: "",
        topic: "",
        room: "",
        faculty: "",
        startTime: toLocalDatetimeInput(start),
        endTime: toLocalDatetimeInput(end),
        status: "SCHEDULED",
      });
    }
    setSessionDrawerOpen(true);
  };

  const watchedType = sessionForm.watch("type");
  const watchedStart = sessionForm.watch("startTime");
  const watchedEnd = sessionForm.watch("endTime");
  const hasValidSchedule =
    Boolean(watchedStart && watchedEnd) &&
    new Date(watchedEnd).getTime() > new Date(watchedStart).getTime();

  if (isError)
    return <ErrorCard error={error} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
            Batches &amp; Timetable Sessions
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            Manage cohorts and schedule offline or Zoom live classes synced to
            the Student App.
          </p>
        </div>

        {canWriteAcademics && (
          <div className="flex items-center gap-2.5">
            <Button variant="outline" onClick={() => openBatchDrawer()}>
              <Plus className="h-4 w-4" />
              New Batch
            </Button>
            <Button
              disabled={!selectedBatchId}
              onClick={() => openSessionDrawer()}
            >
              <Plus className="h-4 w-4" />
              Schedule Session
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Batch Selector */}
        <div className="space-y-3 lg:col-span-4">
          {isLoading
            ? [1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 rounded-2xl" />
              ))
            : (batches ?? []).map((b) => {
                const active = b.id === selectedBatchId;
                return (
                  <div
                    key={b.id}
                    onClick={() => setSelectedBatchId(b.id)}
                    className={`card-surface cursor-pointer p-4 transition-all ${
                      active
                        ? "ring-2 ring-[var(--color-brand-primary)]"
                        : "hover:bg-gray-50/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-sm font-semibold text-gray-900">
                          {b.name}
                        </p>
                        <p className="mt-0.5 text-xs text-gray-500">
                          {b.course} · {b.academicYear}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge variant={b.isActive ? "success" : "neutral"}>
                          {b.isActive ? "Active" : "Archived"}
                        </Badge>
                        {canWriteAcademics && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openBatchDrawer(b);
                            }}
                            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
        </div>

        {/* Right: Scheduled Sessions List */}
        <div className="card-surface overflow-hidden lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-6 py-4">
            <h2 className="font-display text-base font-semibold text-gray-900">
              Scheduled Sessions
            </h2>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-600 cursor-pointer">
              <Switch
                checked={onlyLiveFilter}
                onCheckedChange={setOnlyLiveFilter}
              />
              <span>Has live meeting</span>
            </label>
          </div>

          <div className="divide-y divide-gray-100">
            {sessionsLoading ? (
              <div className="p-6 space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : visibleSessions.length === 0 ? (
              <div className="py-16 text-center text-sm text-gray-400">
                {onlyLiveFilter
                  ? "No sessions with a live Zoom meeting in this batch."
                  : "No sessions scheduled for this batch yet."}
              </div>
            ) : (
              visibleSessions.map((sess) => {
                const zoom = getSessionZoomMeeting(sess);
                return (
                  <div
                    key={sess.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 hover:bg-gray-50/60"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            sess.type === "TEST"
                              ? "danger"
                              : sess.type === "STUDY_SPRINT"
                              ? "warning"
                              : "default"
                          }
                        >
                          {sess.type.replace("_", " ")}
                        </Badge>
                        {zoom && (
                          <Badge variant="success" className="gap-1">
                            <Video className="h-3 w-3" />
                            Live
                          </Badge>
                        )}
                        <span className="font-semibold text-gray-900">
                          {sess.subject}
                        </span>
                        <span className="text-sm text-gray-500">
                          — {sess.topic}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatDate(sess.startTime)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {formatTimeRange(sess.startTime, sess.endTime)}
                        </span>
                        {zoom?.meetingNumber && (
                          <span className="inline-flex items-center gap-1 font-mono-code text-indigo-700">
                            ID: {formatMeetingNumber(zoom.meetingNumber)}
                          </span>
                        )}
                        {sess.room && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {sess.room}
                          </span>
                        )}
                        {sess.faculty && (
                          <span className="inline-flex items-center gap-1">
                            <User className="h-3.5 w-3.5" />
                            {sess.faculty}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {zoom?.joinUrl && (
                        <Button asChild variant="outline" size="sm">
                          <a
                            href={zoom.joinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Join
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                      )}
                      <Badge variant={getSessionStatusVariant(sess.status)}>
                        {sess.status}
                      </Badge>
                      {canWriteAcademics && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openSessionDrawer(sess)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-rose-600 hover:bg-rose-50"
                            onClick={() => {
                              if (zoom) {
                                setConfirmZoomDelete({
                                  kind: "DELETE_SESSION",
                                  session: sess,
                                });
                              } else {
                                deleteSessionMutation.mutate(sess);
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Batch Drawer */}
      <Sheet open={batchDrawerOpen} onOpenChange={setBatchDrawerOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {editingBatch ? "Edit Batch" : "Create New Batch"}
            </SheetTitle>
            <SheetDescription>
              Configure cohort details and active visibility.
            </SheetDescription>
          </SheetHeader>
          <form
            onSubmit={batchForm.handleSubmit((v) =>
              saveBatchMutation.mutate(v)
            )}
            className="flex flex-1 flex-col justify-between p-6"
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Batch Name *</Label>
                <Input
                  placeholder="JEE Adv 2027 - A"
                  {...batchForm.register("name")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Course / Stream *</Label>
                <Input
                  placeholder="JEE Main + Advanced"
                  {...batchForm.register("course")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Academic Year *</Label>
                <Input
                  placeholder="2026-27"
                  {...batchForm.register("academicYear")}
                />
              </div>
              <div className="flex items-center justify-between rounded-xl bg-gray-50 p-3.5">
                <Label>Active Batch</Label>
                <Switch
                  checked={batchForm.watch("isActive")}
                  onCheckedChange={(v) => batchForm.setValue("isActive", v)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setBatchDrawerOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saveBatchMutation.isPending}>
                Save Batch
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Session Drawer */}
      <Sheet open={sessionDrawerOpen} onOpenChange={setSessionDrawerOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {editingSession ? "Edit Session" : "Schedule Session"}
            </SheetTitle>
            <SheetDescription>
              Changes reflect immediately in the Student App timetable.
            </SheetDescription>
          </SheetHeader>
          <form
            onSubmit={sessionForm.handleSubmit(handleSessionSubmit)}
            className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Batch *</Label>
                <Select
                  value={sessionForm.watch("batchId")}
                  onValueChange={(v) => sessionForm.setValue("batchId", v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(batches ?? []).map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Session Type</Label>
                  <Select
                    value={watchedType}
                    onValueChange={(v) =>
                      sessionForm.setValue("type", v as SessionType)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CLASS">Class</SelectItem>
                      <SelectItem value="STUDY_SPRINT">Study Sprint</SelectItem>
                      <SelectItem value="TEST">Test</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select
                    value={sessionForm.watch("status")}
                    onValueChange={(v) =>
                      sessionForm.setValue("status", v as SessionStatus)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                      <SelectItem value="LIVE">Live</SelectItem>
                      <SelectItem value="ONGOING">Ongoing</SelectItem>
                      <SelectItem value="COMPLETED">Completed</SelectItem>
                      <SelectItem value="CANCELLED">Cancelled</SelectItem>
                      <SelectItem value="RESCHEDULED">Rescheduled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Subject *</Label>
                  <Input
                    placeholder="Physics"
                    {...sessionForm.register("subject")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Room</Label>
                  <Input
                    placeholder="Room 201"
                    {...sessionForm.register("room")}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Topic *</Label>
                <Input
                  placeholder="Electrostatics & Gauss Law"
                  {...sessionForm.register("topic")}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Faculty Name</Label>
                <Input
                  placeholder="Dr. Mehta"
                  {...sessionForm.register("faculty")}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Start Time *</Label>
                  <Input
                    type="datetime-local"
                    {...sessionForm.register("startTime")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>End Time *</Label>
                  <Input
                    type="datetime-local"
                    {...sessionForm.register("endTime")}
                  />
                </div>
              </div>

              {/* Live Class (Zoom) Section — only for CLASS sessions & authorized roles */}
              {canWriteAcademics && watchedType === "CLASS" && (
                <ZoomLiveClassSection
                  isOnline={isOnlineZoom}
                  onToggleOnline={(next) => {
                    if (!next && activeZoomMeeting && editingSession) {
                      setConfirmZoomDelete({ kind: "OFFLINE" });
                      return;
                    }
                    setIsOnlineZoom(next);
                  }}
                  hasValidSchedule={hasValidSchedule}
                  meeting={activeZoomMeeting}
                  onMeetingCreated={(created) => {
                    setActiveZoomMeeting(created);
                    setIsOnlineZoom(true);
                  }}
                  ensureSessionId={ensureSessionId}
                />
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-gray-100 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSessionDrawerOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saveSessionMutation.isPending}>
                {saveSessionMutation.isPending ? "Saving..." : "Save Session"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Confirm Dialog for Deleting Zoom Meeting */}
      <Dialog
        open={Boolean(confirmZoomDelete)}
        onOpenChange={(open) => !open && setConfirmZoomDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Zoom Meeting?</DialogTitle>
            <DialogDescription>
              This also deletes the Zoom meeting associated with this class
              session. Students will no longer be able to join using the
              existing meeting link.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setConfirmZoomDelete(null)}
            >
              Keep Meeting
            </Button>
            <Button
              variant="destructive"
              disabled={
                deleteZoomMutation.isPending || deleteSessionMutation.isPending
              }
              onClick={() => void handleConfirmZoomDelete()}
            >
              {deleteZoomMutation.isPending
                ? "Deleting..."
                : "Confirm & Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
