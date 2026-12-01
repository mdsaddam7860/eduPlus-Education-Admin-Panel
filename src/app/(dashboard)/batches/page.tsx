"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Calendar, Clock, MapPin, User, Trash2, Pencil, Video, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatDate, formatTimeRange } from "@/lib/format";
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
import { ErrorCard } from "@/components/shared/error-card";
import type { Batch, BatchSession, MeetingProvider, SessionStatus, SessionType } from "@/types/api";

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
  status: z.enum(["SCHEDULED", "LIVE", "COMPLETED", "CANCELLED"]),
  meetingProvider: z.enum(["NONE", "ZOOM", "MEET", "YOUTUBE_LIVE", "CUSTOM"]),
  meetingUrl: z.string().optional(),
  autoCreateZoom: z.boolean(),
});

export default function BatchesPage() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { canWriteAcademics } = useApp();

  const [selectedBatchId, setSelectedBatchId] = useState<string>("");
  const [batchDrawerOpen, setBatchDrawerOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);

  const [sessionDrawerOpen, setSessionDrawerOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<BatchSession | null>(null);

  const { data: batches, isLoading, isError, error, refetch } = useQuery({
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
    } else if (!selectedBatchId && batches && batches.length > 0 && batches[0]) {
      setSelectedBatchId(batches[0].id);
    }
  }, [batches, searchParams, selectedBatchId]);

  const { data: sessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ["sessions", selectedBatchId],
    queryFn: async () => {
      const res = await apiClient.get<{ items: BatchSession[] }>("/admin/sessions", {
        params: selectedBatchId ? { batchId: selectedBatchId } : undefined,
      });
      return res.data.items;
    },
    enabled: Boolean(selectedBatchId),
  });

  const batchForm = useForm<z.infer<typeof batchSchema>>({
    resolver: zodResolver(batchSchema),
    defaultValues: { name: "", course: "", academicYear: "2026-27", isActive: true },
  });

  const sessionForm = useForm<z.infer<typeof sessionSchema>>({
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
      meetingProvider: "NONE",
      meetingUrl: "",
      autoCreateZoom: false,
    },
  });

  const saveBatchMutation = useMutation({
    mutationFn: async (vals: z.infer<typeof batchSchema>) => {
      if (editingBatch) {
        return apiClient.patch(`/admin/batches/${editingBatch.id}`, vals);
      }
      return apiClient.post("/admin/batches", vals);
    },
    onSuccess: async () => {
      toast.success(editingBatch ? "Batch updated" : "Batch created");
      await queryClient.invalidateQueries({ queryKey: ["batches"] });
      setBatchDrawerOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const saveSessionMutation = useMutation({
    mutationFn: async (vals: z.infer<typeof sessionSchema>) => {
      const payload: Record<string, unknown> = {
        batchId: vals.batchId,
        type: vals.type,
        subject: vals.subject,
        topic: vals.topic,
        startTime: new Date(vals.startTime).toISOString(),
        endTime: new Date(vals.endTime).toISOString(),
        status: vals.status,
        room: vals.room || undefined,
        faculty: vals.faculty || undefined,
      };
      if (vals.autoCreateZoom) {
        payload.autoCreateZoom = true;
        payload.meetingProvider = "ZOOM";
      } else {
        if (vals.meetingProvider !== "NONE") {
          payload.meetingProvider = vals.meetingProvider;
        } else if (editingSession) {
          payload.meetingProvider = null;
        }
        if (vals.meetingUrl?.trim()) {
          payload.meetingUrl = vals.meetingUrl.trim();
        } else if (editingSession) {
          payload.meetingUrl = null;
        }
      }

      if (editingSession) {
        return apiClient.patch(`/admin/sessions/${editingSession.id}`, payload);
      }
      return apiClient.post("/admin/sessions", payload);
    },
    onSuccess: async () => {
      toast.success(editingSession ? "Session updated & synced" : "Session scheduled");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["sessions"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      setSessionDrawerOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteSessionMutation = useMutation({
    mutationFn: async (id: string) => apiClient.delete(`/admin/sessions/${id}`),
    onSuccess: async () => {
      toast.success("Session removed");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["sessions"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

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
      batchForm.reset({ name: "", course: "", academicYear: "2026-27", isActive: true });
    }
    setBatchDrawerOpen(true);
  };

  const openSessionDrawer = (sess?: BatchSession) => {
    if (sess) {
      setEditingSession(sess);
      sessionForm.reset({
        batchId: sess.batchId,
        type: sess.type,
        subject: sess.subject,
        topic: sess.topic,
        room: sess.room || "",
        faculty: sess.faculty || "",
        startTime: sess.startTime.slice(0, 16),
        endTime: sess.endTime.slice(0, 16),
        status: sess.status,
        meetingProvider: sess.meetingProvider || "NONE",
        meetingUrl: sess.meetingUrl || "",
        autoCreateZoom: false,
      });
    } else {
      setEditingSession(null);
      const now = new Date();
      now.setMinutes(0, 0, 0);
      const end = new Date(now.getTime() + 90 * 60000);
      sessionForm.reset({
        batchId: selectedBatchId,
        type: "CLASS",
        subject: "",
        topic: "",
        room: "",
        faculty: "",
        startTime: now.toISOString().slice(0, 16),
        endTime: end.toISOString().slice(0, 16),
        status: "SCHEDULED",
        meetingProvider: "NONE",
        meetingUrl: "",
        autoCreateZoom: false,
      });
    }
    setSessionDrawerOpen(true);
  };

  const autoZoomChecked = sessionForm.watch("autoCreateZoom");

  if (isError) return <ErrorCard error={error} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
            Batches &amp; Timetable Sessions
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            Manage cohorts and schedule offline or hybrid live classes (Zoom / Meet / YouTube Live).
          </p>
        </div>

        {canWriteAcademics && (
          <div className="flex items-center gap-2.5">
            <Button variant="outline" onClick={() => openBatchDrawer()}>
              <Plus className="h-4 w-4" />
              New Batch
            </Button>
            <Button disabled={!selectedBatchId} onClick={() => openSessionDrawer()}>
              <Plus className="h-4 w-4" />
              Schedule Session
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-4">
          {isLoading
            ? [1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)
            : (batches ?? []).map((b) => {
                const active = b.id === selectedBatchId;
                return (
                  <div
                    key={b.id}
                    onClick={() => setSelectedBatchId(b.id)}
                    className={`card-surface cursor-pointer p-4 transition-all ${
                      active ? "ring-2 ring-[var(--color-brand-primary)]" : "hover:bg-gray-50/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-sm font-semibold text-gray-900">{b.name}</p>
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

        <div className="card-surface overflow-hidden lg:col-span-8">
          <div className="border-b border-gray-100 px-6 py-4">
            <h2 className="font-display text-base font-semibold text-gray-900">
              Scheduled Sessions
            </h2>
          </div>

          <div className="divide-y divide-gray-100">
            {sessionsLoading ? (
              <div className="p-6 space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : (sessions ?? []).length === 0 ? (
              <div className="py-16 text-center text-sm text-gray-400">
                No sessions scheduled for this batch yet.
              </div>
            ) : (
              (sessions ?? []).map((sess) => (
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
                      <span className="font-semibold text-gray-900">{sess.subject}</span>
                      <span className="text-sm text-gray-500">— {sess.topic}</span>
                      {sess.meetingUrl && (
                        <a
                          href={sess.meetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <Video className="h-3 w-3" />
                          {sess.meetingProvider || "Live Link"}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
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
                    <Badge
                      variant={
                        sess.status === "CANCELLED"
                          ? "danger"
                          : sess.status === "COMPLETED"
                          ? "success"
                          : "neutral"
                      }
                    >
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
                          onClick={() => deleteSessionMutation.mutate(sess.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Batch Drawer */}
      <Sheet open={batchDrawerOpen} onOpenChange={setBatchDrawerOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{editingBatch ? "Edit Batch" : "Create New Batch"}</SheetTitle>
            <SheetDescription>Configure cohort details and active visibility.</SheetDescription>
          </SheetHeader>
          <form
            onSubmit={batchForm.handleSubmit((v) => saveBatchMutation.mutate(v))}
            className="flex flex-1 flex-col justify-between p-6"
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Batch Name *</Label>
                <Input placeholder="JEE Adv 2027 - A" {...batchForm.register("name")} />
              </div>
              <div className="space-y-1.5">
                <Label>Course / Stream *</Label>
                <Input placeholder="JEE Main + Advanced" {...batchForm.register("course")} />
              </div>
              <div className="space-y-1.5">
                <Label>Academic Year *</Label>
                <Input placeholder="2026-27" {...batchForm.register("academicYear")} />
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
              <Button type="button" variant="outline" onClick={() => setBatchDrawerOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveBatchMutation.isPending}>
                Save Batch
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Session Drawer with Hybrid Live Class Options */}
      <Sheet open={sessionDrawerOpen} onOpenChange={setSessionDrawerOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{editingSession ? "Edit Session" : "Schedule Session"}</SheetTitle>
            <SheetDescription>Changes reflect immediately in the Student App timetable.</SheetDescription>
          </SheetHeader>
          <form
            onSubmit={sessionForm.handleSubmit((v) => saveSessionMutation.mutate(v))}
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
                    value={sessionForm.watch("type")}
                    onValueChange={(v) => sessionForm.setValue("type", v as SessionType)}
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
                    onValueChange={(v) => sessionForm.setValue("status", v as SessionStatus)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                      <SelectItem value="LIVE">Live</SelectItem>
                      <SelectItem value="COMPLETED">Completed</SelectItem>
                      <SelectItem value="CANCELLED">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Subject *</Label>
                  <Input placeholder="Physics" {...sessionForm.register("subject")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Room</Label>
                  <Input placeholder="Room 201" {...sessionForm.register("room")} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Topic *</Label>
                <Input placeholder="Electrostatics & Gauss Law" {...sessionForm.register("topic")} />
              </div>

              <div className="space-y-1.5">
                <Label>Faculty Name</Label>
                <Input placeholder="Dr. Mehta" {...sessionForm.register("faculty")} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Start Time *</Label>
                  <Input type="datetime-local" {...sessionForm.register("startTime")} />
                </div>
                <div className="space-y-1.5">
                  <Label>End Time *</Label>
                  <Input type="datetime-local" {...sessionForm.register("endTime")} />
                </div>
              </div>

              {/* Hybrid Live Class Controls */}
              <div className="space-y-3 rounded-2xl bg-[#F9FAFB] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-gray-800">
                  <Video className="h-4 w-4 text-[var(--color-brand-primary)]" />
                  Hybrid Live Class (Optional)
                </div>

                <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 border border-gray-100">
                  <div>
                    <p className="text-xs font-medium text-gray-900">Auto-create Zoom Meeting</p>
                    <p className="text-[11px] text-gray-500">
                      Automatically provisions a Zoom link via Settings
                    </p>
                  </div>
                  <Switch
                    checked={autoZoomChecked}
                    onCheckedChange={(v) => {
                      sessionForm.setValue("autoCreateZoom", v);
                      if (v) sessionForm.setValue("meetingProvider", "ZOOM");
                    }}
                  />
                </div>

                {!autoZoomChecked && (
                  <>
                    <div className="space-y-1.5">
                      <Label>Meeting Provider</Label>
                      <Select
                        value={sessionForm.watch("meetingProvider")}
                        onValueChange={(v) =>
                          sessionForm.setValue("meetingProvider", v as MeetingProvider | "NONE")
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NONE">Offline Only (No Link)</SelectItem>
                          <SelectItem value="ZOOM">Zoom</SelectItem>
                          <SelectItem value="MEET">Google Meet</SelectItem>
                          <SelectItem value="YOUTUBE_LIVE">YouTube Live</SelectItem>
                          <SelectItem value="CUSTOM">Custom Meeting URL</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {sessionForm.watch("meetingProvider") !== "NONE" && (
                      <div className="space-y-1.5">
                        <Label>Meeting Join URL</Label>
                        <Input
                          type="url"
                          placeholder="https://zoom.us/j/..."
                          {...sessionForm.register("meetingUrl")}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-gray-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setSessionDrawerOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveSessionMutation.isPending}>
                {saveSessionMutation.isPending ? "Saving..." : "Save Session"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
