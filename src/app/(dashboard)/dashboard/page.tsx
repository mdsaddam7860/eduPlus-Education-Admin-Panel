"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Video,
  UserPlus,
  BellRing,
  QrCode,
  Megaphone,
  Clock,
  ExternalLink,
  HelpCircle,
  CalendarClock,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  Users,
  Layers,
} from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { formatINRFromPaise, formatTimeRange } from "@/lib/format";
import { getSessionZoomMeeting } from "@/lib/zoom";
import { useApp } from "@/providers/app-providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorCard } from "@/components/shared/error-card";
import type { BatchSession, SessionStatus } from "@/types/api";

interface DashboardSummary {
  activeStudentsCount?: number;
  activeBatchesCount?: number;
  attendanceRatePercent?: number;
  collectedFeePaise?: number;
  overdueFeePaise?: number;
  overdueInstallmentsCount?: number;
  pendingDoubtsCount?: number;
  pendingLeavesCount?: number;
  todaySessions?: BatchSession[];
}

function getStatusBadgeVariant(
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

export default function DashboardPage() {
  const { user, canWriteStudentsFees, canWriteAcademics } = useApp();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: async () => {
      const res = await apiClient.get<DashboardSummary>("/admin/dashboard");
      return res.data;
    },
  });

  if (isError) {
    return <ErrorCard error={error} onRetry={() => void refetch()} />;
  }

  const todaySessions = data?.todaySessions ?? [];
  const liveCount = todaySessions.filter(
    (s) => s.status === "LIVE" || s.status === "ONGOING"
  ).length;

  const collectedPaise = data?.collectedFeePaise ?? 0;
  const overduePaise = data?.overdueFeePaise ?? 0;
  const totalFeeScope = collectedPaise + overduePaise;
  const collectionPercent =
    totalFeeScope > 0
      ? Math.round((collectedPaise / totalFeeScope) * 100)
      : 100;

  const attendanceRate = data?.attendanceRatePercent ?? 0;
  const pendingDoubts = data?.pendingDoubtsCount ?? 0;
  const pendingLeaves = data?.pendingLeavesCount ?? 0;
  const totalPendingReviews = pendingDoubts + pendingLeaves;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
            Operational Overview
          </h1>
          <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
            Welcome back, {user?.name || "Admin"}. Live status across batches,
            attendance, and fee ledger.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canWriteAcademics && (
            <Button
              asChild
              size="sm"
              className="bg-[var(--color-brand-primary)] text-white"
            >
              <Link href="/batches">
                <Video className="h-3.5 w-3.5" />
                Schedule Live Class
              </Link>
            </Button>
          )}
          <Button asChild size="sm" variant="outline">
            <Link href="/gate">
              <QrCode className="h-3.5 w-3.5" />
              Gate QR
            </Link>
          </Button>
        </div>
      </div>

      {/* Layer 1: Asymmetric Bento Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Primary Verdict Block (8 cols) */}
        <section className="card-surface p-5 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                Today&apos;s Operational Verdict
              </p>
              <div className="mt-1 flex items-center gap-2.5">
                <h2 className="font-display text-lg font-bold">
                  {liveCount > 0
                    ? `${liveCount} Live Class${
                        liveCount > 1 ? "es" : ""
                      } In Progress`
                    : `${todaySessions.length} Session${
                        todaySessions.length === 1 ? "" : "s"
                      } Scheduled Today`}
                </h2>
                <Badge variant={liveCount > 0 ? "success" : "neutral"}>
                  {liveCount > 0 ? "Live Now" : "On Track"}
                </Badge>
              </div>
            </div>

            <Link
              href="/fees?status=OVERDUE"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-brand-primary)] hover:underline"
            >
              View Fee Ledger
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {isLoading ? (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-20 rounded-lg" />
              ))}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {/* Fee Collection vs Overdue */}
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#334155] dark:bg-[#0F172A]">
                <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                  Fee Collected
                </p>
                <p className="mt-1 font-display text-lg font-bold tabular-nums text-[#15803D] dark:text-emerald-400">
                  {formatINRFromPaise(collectedPaise)}
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#334155]">
                  <div
                    className="h-full bg-[#15803D]"
                    style={{ width: `${collectionPercent}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                  Overdue:{" "}
                  <span className="font-semibold text-[#DC2626] dark:text-rose-400">
                    {formatINRFromPaise(overduePaise)}
                  </span>
                </p>
              </div>

              {/* Attendance Rate */}
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#334155] dark:bg-[#0F172A]">
                <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                  Attendance Rate
                </p>
                <p className="mt-1 font-display text-lg font-bold tabular-nums">
                  {attendanceRate}%
                </p>
                <div className="mt-2 flex items-center gap-1 text-[11px]">
                  {attendanceRate >= 75 ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                      <span className="text-[#15803D] dark:text-emerald-400">
                        Healthy threshold
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5 text-[#D97706]" />
                      <span className="text-[#D97706] dark:text-amber-400">
                        Below 75% target
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Active Batches */}
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#334155] dark:bg-[#0F172A]">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                    Active Batches
                  </p>
                  <Layers className="h-3.5 w-3.5 text-[#64748B]" />
                </div>
                <p className="mt-1 font-display text-lg font-bold tabular-nums">
                  {data?.activeBatchesCount ?? 0}
                </p>
                <p className="mt-2 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  {todaySessions.length} classes on today&apos;s roster
                </p>
              </div>

              {/* Active Students */}
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#334155] dark:bg-[#0F172A]">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                    Active Students
                  </p>
                  <Users className="h-3.5 w-3.5 text-[#64748B]" />
                </div>
                <p className="mt-1 font-display text-lg font-bold tabular-nums">
                  {data?.activeStudentsCount ?? 0}
                </p>
                <p className="mt-2 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  {data?.overdueInstallmentsCount ?? 0} overdue installments
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Quick Actions Bento Block (4 cols) */}
        <section className="card-surface flex flex-col justify-between p-5 lg:col-span-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
              Quick Actions
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2">
              {canWriteAcademics && (
                <Link
                  href="/batches"
                  className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold hover:border-[var(--color-brand-primary)] dark:border-[#334155] dark:bg-[#0F172A]"
                >
                  <span className="flex items-center gap-2">
                    <Video className="h-4 w-4 text-[var(--color-brand-primary)]" />
                    Create Session / Zoom Live Class
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#64748B]" />
                </Link>
              )}

              {canWriteStudentsFees && (
                <>
                  <Link
                    href="/students?action=add"
                    className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold hover:border-[var(--color-brand-primary)] dark:border-[#334155] dark:bg-[#0F172A]"
                  >
                    <span className="flex items-center gap-2">
                      <UserPlus className="h-4 w-4 text-[var(--color-brand-primary)]" />
                      Add Student
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#64748B]" />
                  </Link>

                  <Link
                    href="/fees?status=OVERDUE"
                    className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold hover:border-[var(--color-brand-primary)] dark:border-[#334155] dark:bg-[#0F172A]"
                  >
                    <span className="flex items-center gap-2">
                      <BellRing className="h-4 w-4 text-[#D97706]" />
                      Send Fee Reminders
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#64748B]" />
                  </Link>

                  <Link
                    href="/notices?action=add"
                    className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold hover:border-[var(--color-brand-primary)] dark:border-[#334155] dark:bg-[#0F172A]"
                  >
                    <span className="flex items-center gap-2">
                      <Megaphone className="h-4 w-4 text-[#475569] dark:text-[#CBD5E1]" />
                      Publish Notice
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#64748B]" />
                  </Link>
                </>
              )}

              <Link
                href="/gate"
                className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold hover:border-[var(--color-brand-primary)] dark:border-[#334155] dark:bg-[#0F172A]"
              >
                <span className="flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-[#15803D]" />
                  Verify Gate QR
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#64748B]" />
              </Link>
            </div>
          </div>
        </section>

        {/* Today's Live & Upcoming Schedule (8 cols) */}
        <section className="card-surface overflow-hidden lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5 dark:border-[#334155]">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-bold">
                Today&apos;s Live &amp; Upcoming Schedule
              </h2>
              <Badge variant="neutral" className="tabular-nums">
                {todaySessions.length}
              </Badge>
            </div>
            <Link
              href="/batches"
              className="text-xs font-semibold text-[var(--color-brand-primary)] hover:underline"
            >
              Manage all
            </Link>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
            {isLoading ? (
              <div className="space-y-2.5 p-5">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : todaySessions.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                No classes scheduled for today.
              </div>
            ) : (
              todaySessions.slice(0, 6).map((sess) => {
                const zoom = getSessionZoomMeeting(sess);
                return (
                  <div
                    key={sess.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-[#F8FAFC] dark:hover:bg-[#0F172A]/60"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">
                          {sess.subject}
                        </span>
                        <span className="truncate text-xs text-[#64748B] dark:text-[#94A3B8]">
                          — {sess.topic}
                        </span>
                        {zoom && (
                          <Badge variant="success">
                            <Video className="h-3 w-3" />
                            Zoom
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatTimeRange(sess.startTime, sess.endTime)}
                        </span>
                        {sess.batchName && <span>{sess.batchName}</span>}
                        {sess.faculty && <span>{sess.faculty}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge variant={getStatusBadgeVariant(sess.status)}>
                        {sess.status}
                      </Badge>
                      {zoom?.joinUrl && (
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="h-7 px-2.5 text-xs"
                        >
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
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Pending Reviews Bento Block (4 cols) */}
        <section className="card-surface flex flex-col justify-between p-5 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                Pending Reviews
              </p>
              <Badge
                variant={totalPendingReviews > 0 ? "warning" : "success"}
                className="tabular-nums"
              >
                {totalPendingReviews} open
              </Badge>
            </div>

            <div className="mt-4 space-y-2.5">
              <Link
                href="/doubts"
                className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 hover:border-[var(--color-brand-primary)] dark:border-[#334155] dark:bg-[#0F172A]"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFFBEB] text-[#D97706] dark:bg-[#451A03] dark:text-amber-300">
                    <HelpCircle className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold">Student Doubts</p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      Awaiting faculty reply
                    </p>
                  </div>
                </div>
                <span className="font-display text-base font-bold tabular-nums">
                  {pendingDoubts}
                </span>
              </Link>

              <Link
                href="/attendance?tab=leaves"
                className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 hover:border-[var(--color-brand-primary)] dark:border-[#334155] dark:bg-[#0F172A]"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-brand-primary-soft)] text-[var(--color-brand-primary)] dark:text-blue-300">
                    <CalendarClock className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold">Leave Requests</p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      Pending approval
                    </p>
                  </div>
                </div>
                <span className="font-display text-base font-bold tabular-nums">
                  {pendingLeaves}
                </span>
              </Link>
            </div>
          </div>

          <p className="mt-4 border-t border-[#E2E8F0] pt-3 text-[11px] text-[#64748B] dark:border-[#334155] dark:text-[#94A3B8]">
            Review queues sync automatically with Student App submissions.
          </p>
        </section>
      </div>
    </div>
  );
}
