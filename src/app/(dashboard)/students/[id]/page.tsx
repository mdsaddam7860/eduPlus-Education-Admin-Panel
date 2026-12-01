"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Copy,
  Check,
  QrCode,
  Flame,
  Clock,
  FileDown,
  Award,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { apiClient, downloadReceiptPdf, getApiErrorMessage } from "@/lib/api-client";
import { formatDate, formatINR } from "@/lib/format";
import { useApp } from "@/providers/app-providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErrorCard } from "@/components/shared/error-card";
import { CollectFeeDrawer, type CollectibleInstallment } from "@/components/fees/collect-fee-drawer";
import { StudentFormDrawer } from "@/components/students/student-form-drawer";
import type { Batch, Student360 } from "@/types/api";

export default function Student360Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { canWriteStudentsFees, config } = useApp();
  const [copied, setCopied] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [collectTarget, setCollectTarget] = useState<CollectibleInstallment | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["student-360", id],
    queryFn: async () => {
      const res = await apiClient.get<Student360>(`/admin/students/${id}`);
      return res.data;
    },
  });

  const { data: batches } = useQuery({
    queryKey: ["batches"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Batch[] }>("/admin/batches");
      return res.data.items;
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorCard error={error} title="Unable to load student profile" onRetry={() => void refetch()} />;
  }

  const { profile, streak, installments, receipts, recentAttendance, examResults, badges } = data;
  const batchName = profile.batchName || profile.batch?.name || "Unassigned";
  const attPct = profile.attendanceSummary?.percentage ?? profile.attendancePct ?? 0;

  const copyPhone = async () => {
    await navigator.clipboard.writeText(profile.mobile);
    setCopied(true);
    toast.success("Phone number copied");
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button asChild variant="ghost" size="sm">
          <Link href="/students">
            <ArrowLeft className="h-4 w-4" />
            Back to Students
          </Link>
        </Button>

        {canWriteStudentsFees && (
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5" />
            Edit Profile
          </Button>
        )}
      </div>

      {/* 360° Header Card */}
      <div className="card-surface grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center lg:col-span-8">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-brand-primary-soft)] font-display text-2xl font-bold text-[var(--color-brand-primary)]">
            {profile.name.charAt(0).toUpperCase()}
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold text-gray-900">{profile.name}</h1>
              <span className="rounded-full bg-gray-100 px-3 py-0.5 font-mono-code text-xs font-medium text-gray-700 tabular-nums">
                {profile.rollNo}
              </span>
              <Badge variant="default">{batchName}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
              <button
                type="button"
                onClick={() => void copyPhone()}
                className="inline-flex items-center gap-1.5 font-medium text-gray-700 hover:text-[var(--color-brand-primary)] tabular-nums cursor-pointer"
              >
                {profile.mobile}
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
              <span>Guardian: <strong className="font-medium text-gray-700">{profile.guardianName}</strong></span>
              {profile.email && <span>{profile.email}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
              <span className="inline-flex items-center gap-1 text-amber-700 font-medium tabular-nums">
                <Flame className="h-3.5 w-3.5" />
                {streak?.currentStreak ?? 0}d Streak (Best {streak?.longestStreak ?? 0}d)
              </span>
              <span className="inline-flex items-center gap-1 text-indigo-700 font-medium tabular-nums">
                <Clock className="h-3.5 w-3.5" />
                {Math.round((profile.weeklyFocusMinutes ?? 0) / 60)}h Focus This Week
              </span>
            </div>
          </div>
        </div>

        {/* Attendance Ring + Digital QR ID Card Preview */}
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#F9FAFB] p-4 lg:col-span-4">
          <div className="flex items-center gap-3">
            <div
              className="relative flex h-14 w-14 items-center justify-center rounded-full"
              style={{
                background: `conic-gradient(var(--color-brand-primary) ${attPct * 3.6}deg, #E5E7EB 0deg)`,
              }}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white font-display text-xs font-bold text-gray-900 tabular-nums">
                {attPct}%
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-900">Attendance</p>
              <p className="text-[11px] text-gray-500 tabular-nums">
                {profile.attendanceSummary
                  ? `${profile.attendanceSummary.present}/${profile.attendanceSummary.total} sessions`
                  : "Overall rate"}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end text-right">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-800">
              <QrCode className="h-6 w-6" />
            </div>
            <p className="mt-1 text-[10px] font-medium text-gray-500">
              {config.branding.instituteName} ID
            </p>
            {profile.idCardValidTill && (
              <p className="text-[10px] text-gray-400 tabular-nums">
                Valid till {formatDate(profile.idCardValidTill)}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 360° Tabs */}
      <Tabs defaultValue="fees">
        <TabsList>
          <TabsTrigger value="fees">Fee Ledger & Receipts ({installments.length})</TabsTrigger>
          <TabsTrigger value="attendance">Attendance ({recentAttendance.length})</TabsTrigger>
          <TabsTrigger value="exams">Exams & Badges ({examResults.length})</TabsTrigger>
        </TabsList>

        {/* Fee Ledger Tab */}
        <TabsContent value="fees">
          <div className="card-surface overflow-hidden">
            <div className="border-b border-gray-100 px-6 py-4">
              <h3 className="font-display text-sm font-semibold text-gray-900">Installment Schedule</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    <th className="px-6 py-3">Installment</th>
                    <th className="px-6 py-3">Due Date</th>
                    <th className="px-6 py-3">Amount</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {installments.map((inst) => {
                    const matchedReceipt = receipts.find((r) => r.installmentId === inst.id);
                    const receiptId = inst.receiptId || matchedReceipt?.id;
                    return (
                      <tr key={inst.id}>
                        <td className="px-6 py-3.5 font-medium text-gray-900">{inst.title}</td>
                        <td className="px-6 py-3.5 text-gray-600 tabular-nums">
                          {formatDate(inst.dueDate)}
                        </td>
                        <td className="px-6 py-3.5 font-semibold text-gray-900 tabular-nums">
                          {formatINR(inst.amountPaise)}
                        </td>
                        <td className="px-6 py-3.5">
                          <Badge
                            variant={
                              inst.status === "PAID"
                                ? "success"
                                : inst.status === "OVERDUE"
                                ? "danger"
                                : inst.status === "DUE_SOON"
                                ? "warning"
                                : "neutral"
                            }
                          >
                            {inst.status.replace("_", " ")}
                          </Badge>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          {inst.status === "PAID" ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={!receiptId}
                              onClick={() =>
                                receiptId &&
                                void downloadReceiptPdf(
                                  receiptId,
                                  `${matchedReceipt?.receiptNumber || profile.rollNo}.pdf`
                                ).catch((e) => toast.error(getApiErrorMessage(e)))
                              }
                            >
                              <FileDown className="h-3.5 w-3.5" />
                              {matchedReceipt?.receiptNumber || "Receipt"}
                            </Button>
                          ) : (
                            canWriteStudentsFees && (
                              <Button
                                variant="dark"
                                size="sm"
                                onClick={() =>
                                  setCollectTarget({
                                    installmentId: inst.id,
                                    studentName: profile.name,
                                    rollNo: profile.rollNo,
                                    batchName,
                                    title: inst.title,
                                    amountPaise: inst.amountPaise,
                                    dueDate: inst.dueDate,
                                  })
                                }
                              >
                                Collect Fee
                              </Button>
                            )
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* Attendance Tab */}
        <TabsContent value="attendance">
          <div className="card-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    <th className="px-6 py-3">Date</th>
                    <th className="px-6 py-3">Subject</th>
                    <th className="px-6 py-3">Topic</th>
                    <th className="px-6 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {recentAttendance.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-10 text-center text-xs text-gray-400">
                        No attendance logs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    recentAttendance.map((att) => (
                      <tr key={att.id}>
                        <td className="px-6 py-3.5 text-gray-700 tabular-nums">
                          {formatDate(att.date)}
                        </td>
                        <td className="px-6 py-3.5 font-medium text-gray-900">{att.subject}</td>
                        <td className="px-6 py-3.5 text-gray-500">{att.topic || "—"}</td>
                        <td className="px-6 py-3.5">
                          <Badge
                            variant={
                              att.status === "PRESENT"
                                ? "success"
                                : att.status === "LATE"
                                ? "warning"
                                : att.status === "ABSENT"
                                ? "danger"
                                : "neutral"
                            }
                          >
                            {att.status}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* Exams & Badges Tab */}
        <TabsContent value="exams" className="space-y-6">
          <div className="card-surface p-6">
            <h3 className="font-display text-sm font-semibold text-gray-900">Earned Badges</h3>
            {badges.length === 0 ? (
              <p className="mt-2 text-xs text-gray-400">No badges earned yet.</p>
            ) : (
              <div className="mt-4 flex flex-wrap gap-3">
                {badges.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center gap-2.5 rounded-2xl bg-[#F9FAFB] px-4 py-2.5"
                  >
                    <Award className="h-4 w-4 text-[var(--color-brand-primary)]" />
                    <div>
                      <p className="text-xs font-semibold text-gray-900">{b.title}</p>
                      <p className="text-[11px] text-gray-500">{b.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card-surface overflow-hidden">
            <div className="border-b border-gray-100 px-6 py-4">
              <h3 className="font-display text-sm font-semibold text-gray-900">Exam Performance</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    <th className="px-6 py-3">Exam</th>
                    <th className="px-6 py-3">Date</th>
                    <th className="px-6 py-3">Score</th>
                    <th className="px-6 py-3">Percentage</th>
                    <th className="px-6 py-3">Rank</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {examResults.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-xs text-gray-400">
                        No published exam results yet.
                      </td>
                    </tr>
                  ) : (
                    examResults.map((res) => (
                      <tr key={res.id}>
                        <td className="px-6 py-3.5">
                          <p className="font-medium text-gray-900">{res.examTitle}</p>
                          <p className="text-xs text-gray-500">{res.subject}</p>
                        </td>
                        <td className="px-6 py-3.5 text-gray-600 tabular-nums">
                          {formatDate(res.date)}
                        </td>
                        <td className="px-6 py-3.5 font-semibold text-gray-900 tabular-nums">
                          {res.score} / {res.maxScore}
                        </td>
                        <td className="px-6 py-3.5 tabular-nums">
                          <Badge variant={res.percentage >= 75 ? "success" : "default"}>
                            {res.percentage}%
                          </Badge>
                        </td>
                        <td className="px-6 py-3.5 text-gray-700 tabular-nums">
                          {res.rank ? `#${res.rank}${res.batchSize ? ` / ${res.batchSize}` : ""}` : "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <CollectFeeDrawer
        item={collectTarget}
        open={Boolean(collectTarget)}
        onOpenChange={(o) => !o && setCollectTarget(null)}
      />

      <StudentFormDrawer
        open={editOpen}
        onOpenChange={setEditOpen}
        batches={batches ?? []}
        student={profile}
      />
    </div>
  );
}
