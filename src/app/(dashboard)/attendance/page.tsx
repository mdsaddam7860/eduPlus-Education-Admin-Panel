"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, X, ShieldAlert, Send } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatTimeRange } from "@/lib/format";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErrorCard } from "@/components/shared/error-card";
import { LeaveRequestsTab } from "@/components/attendance/leave-requests-tab";
import type {
  AttendanceRecord,
  AttendanceStatus,
  Batch,
  BatchSession,
  PaginatedResponse,
  StudentListItem,
} from "@/types/api";

const STATUS_META: Record<
  AttendanceStatus,
  { label: string; activeClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  PRESENT: {
    label: "Present",
    activeClass: "bg-[#ECFDF5] text-[#047857] ring-1 ring-emerald-500/40",
    icon: Check,
  },
  LATE: {
    label: "Late",
    activeClass: "bg-[#FFFBEB] text-[#B45309] ring-1 ring-amber-500/40",
    icon: Clock,
  },
  ABSENT: {
    label: "Absent",
    activeClass: "bg-[#FEF2F2] text-[#BE123C] ring-1 ring-rose-500/40",
    icon: X,
  },
  EXCUSED: {
    label: "Excused",
    activeClass: "bg-gray-100 text-gray-800 ring-1 ring-gray-400/40",
    icon: ShieldAlert,
  },
};

function DailyAttendanceGrid() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { canWriteAcademics } = useApp();

  const [batchId, setBatchId] = useState<string>(searchParams.get("batchId") || "");
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [sessionId, setSessionId] = useState<string>(searchParams.get("sessionId") || "");
  const [notifyAbsent, setNotifyAbsent] = useState<boolean>(true);
  const [statusMap, setStatusMap] = useState<Record<string, AttendanceStatus>>({});

  const { data: batches } = useQuery({
    queryKey: ["batches"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Batch[] }>("/admin/batches");
      return res.data.items;
    },
  });

  useEffect(() => {
    if (!batchId && batches && batches.length > 0 && batches[0]) {
      setBatchId(batches[0].id);
    }
  }, [batches, batchId]);

  const { data: sessions } = useQuery({
    queryKey: ["sessions", batchId, date],
    queryFn: async () => {
      const res = await apiClient.get<{ items: BatchSession[] }>("/admin/sessions", {
        params: { batchId, from: `${date}T00:00:00.000Z`, to: `${date}T23:59:59.999Z` },
      });
      return res.data.items;
    },
    enabled: Boolean(batchId),
  });

  useEffect(() => {
    const paramSession = searchParams.get("sessionId");
    if (paramSession && sessions?.some((s) => s.id === paramSession)) {
      setSessionId(paramSession);
    } else if (sessions && sessions.length > 0 && sessions[0]) {
      setSessionId(sessions[0].id);
    } else {
      setSessionId("");
    }
  }, [sessions, searchParams]);

  const { data: batchStudents, isLoading: studentsLoading } = useQuery({
    queryKey: ["students-for-attendance", batchId],
    queryFn: async () => {
      const res = await apiClient.get<PaginatedResponse<StudentListItem>>("/admin/students", {
        params: { batchId, limit: 200 },
      });
      return res.data.items;
    },
    enabled: Boolean(batchId),
  });

  const {
    data: existingAttendance,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["attendance", batchId, date, sessionId],
    queryFn: async () => {
      const res = await apiClient.get<{ items: AttendanceRecord[] }>("/admin/attendance", {
        params: {
          batchId,
          date,
          ...(sessionId ? { sessionId } : {}),
        },
      });
      return res.data.items;
    },
    enabled: Boolean(batchId),
  });

  useEffect(() => {
    const next: Record<string, AttendanceStatus> = {};
    for (const st of batchStudents ?? []) {
      next[st.id] = "PRESENT";
    }
    for (const rec of existingAttendance ?? []) {
      next[rec.studentId] = rec.status;
    }
    setStatusMap(next);
  }, [batchStudents, existingAttendance]);

  const roster = batchStudents ?? [];

  const counts = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let excused = 0;
    for (const st of roster) {
      const s = statusMap[st.id] || "PRESENT";
      if (s === "PRESENT") present++;
      else if (s === "LATE") late++;
      else if (s === "ABSENT") absent++;
      else excused++;
    }
    return { present, late, absent, excused };
  }, [roster, statusMap]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!sessionId) {
        throw new Error("Select or schedule a session for this date before submitting attendance.");
      }
      const records = roster.map((st) => ({
        studentId: st.id,
        status: statusMap[st.id] || "PRESENT",
      }));
      const res = await apiClient.post<{ updated: number }>("/admin/attendance/bulk", {
        sessionId,
        records,
        notifyAbsent,
      });
      return res.data;
    },
    onSuccess: async (res) => {
      toast.success(
        `Attendance saved for ${res.updated} students${
          notifyAbsent && counts.absent > 0 ? ` · ${counts.absent} parent alerts queued` : ""
        }`
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["attendance"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const markAll = (status: AttendanceStatus) => {
    const next: Record<string, AttendanceStatus> = {};
    for (const st of roster) next[st.id] = status;
    setStatusMap(next);
  };

  if (isError) return <ErrorCard error={error} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
            Bulk Attendance
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            All students default to Present — tap only Late, Absent, or Excused exceptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success" className="tabular-nums">
            Present: {counts.present}
          </Badge>
          <Badge variant="warning" className="tabular-nums">
            Late: {counts.late}
          </Badge>
          <Badge variant="danger" className="tabular-nums">
            Absent: {counts.absent}
          </Badge>
          <Badge variant="neutral" className="tabular-nums">
            Excused: {counts.excused}
          </Badge>
        </div>
      </div>

      {/* Selector Bar */}
      <div className="card-surface grid grid-cols-1 gap-4 p-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label>Batch</Label>
          <Select value={batchId} onValueChange={setBatchId}>
            <SelectTrigger>
              <SelectValue placeholder="Choose batch" />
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

        <div className="space-y-1.5">
          <Label>Session Date</Label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        <div className="space-y-1.5">
          <Label>Session Slot</Label>
          <Select value={sessionId} onValueChange={setSessionId}>
            <SelectTrigger>
              <SelectValue placeholder="No sessions on this date" />
            </SelectTrigger>
            <SelectContent>
              {(sessions ?? []).map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.subject} ({formatTimeRange(s.startTime, s.endTime)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Bulk Quick Reset */}
      {canWriteAcademics && roster.length > 0 && (
        <div className="flex items-center justify-between px-1 text-xs text-gray-500">
          <span>Tap status pills per student</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => markAll("PRESENT")}>
              Reset All Present
            </Button>
            <Button variant="outline" size="sm" onClick={() => markAll("ABSENT")}>
              Mark All Absent
            </Button>
          </div>
        </div>
      )}

      {/* Student Roster Grid */}
      {studentsLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : roster.length === 0 ? (
        <div className="card-surface py-16 text-center text-sm text-gray-400">
          No students enrolled in this batch.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {roster.map((st) => {
            const current = statusMap[st.id] || "PRESENT";
            return (
              <div
                key={st.id}
                className="card-surface flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-primary-soft)] text-xs font-semibold text-[var(--color-brand-primary)]">
                    {st.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">{st.name}</p>
                    <p className="font-mono-code text-xs text-gray-500 tabular-nums">{st.rollNo}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {(["PRESENT", "LATE", "ABSENT", "EXCUSED"] as AttendanceStatus[]).map((status) => {
                    const meta = STATUS_META[status];
                    const Icon = meta.icon;
                    const active = current === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        disabled={!canWriteAcademics}
                        onClick={() => setStatusMap((prev) => ({ ...prev, [st.id]: status }))}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                          active
                            ? meta.activeClass
                            : "bg-gray-50 text-gray-500 hover:bg-gray-100"
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sticky Bottom Action Bar */}
      {canWriteAcademics && roster.length > 0 && (
        <div className="fixed bottom-5 left-1/2 z-20 flex w-[calc(100%-3rem)] max-w-3xl -translate-x-1/2 flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white/95 px-5 py-3.5 shadow-xl backdrop-blur-xs">
          <div className="flex items-center gap-3">
            <Switch checked={notifyAbsent} onCheckedChange={setNotifyAbsent} />
            <div>
              <p className="text-xs font-semibold text-gray-900">Notify Absent Parents</p>
              <p className="text-[11px] text-gray-500 tabular-nums">
                {counts.absent} absent student{counts.absent === 1 ? "" : "s"} will trigger guardian alerts
              </p>
            </div>
          </div>

          <Button
            variant="dark"
            disabled={saveMutation.isPending || !sessionId}
            onClick={() => saveMutation.mutate()}
          >
            <Send className="h-4 w-4" />
            {saveMutation.isPending ? "Saving..." : "Save & Notify Absent Parents"}
          </Button>
        </div>
      )}
    </div>
  );
}


export default function AttendancePage() {
  return (
    <div className="space-y-6">
      <Tabs defaultValue="roll-call">
        <TabsList>
          <TabsTrigger value="roll-call">Daily Roll Call</TabsTrigger>
          <TabsTrigger value="leaves">Leave Requests</TabsTrigger>
        </TabsList>
        <TabsContent value="roll-call">
          <DailyAttendanceGrid />
        </TabsContent>
        <TabsContent value="leaves">
          <LeaveRequestsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
