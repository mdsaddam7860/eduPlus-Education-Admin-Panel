"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Search, FileDown } from "lucide-react";
import { toast } from "sonner";
import { apiClient, downloadReceiptPdf, getApiErrorMessage } from "@/lib/api-client";
import { formatINR, formatMonthShort, formatTimeRange, paiseToRupees } from "@/lib/format";
import { useApp } from "@/providers/app-providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorCard } from "@/components/shared/error-card";
import { CollectFeeDrawer, type CollectibleInstallment } from "@/components/fees/collect-fee-drawer";
import DashboardLoading from "./loading";
import type { DashboardData, InstallmentStatus } from "@/types/api";

function getStatusBadge(status: InstallmentStatus) {
  switch (status) {
    case "PAID":
      return <Badge variant="success">Paid</Badge>;
    case "OVERDUE":
      return <Badge variant="danger">Overdue</Badge>;
    case "DUE_SOON":
      return <Badge variant="warning">Due Soon</Badge>;
    default:
      return <Badge variant="neutral">Pending</Badge>;
  }
}

export default function DashboardPage() {
  const { canWriteStudentsFees, canWriteAcademics } = useApp();
  const [duesSearch, setDuesSearch] = useState("");
  const [collectTarget, setCollectTarget] = useState<CollectibleInstallment | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const res = await apiClient.get<DashboardData>("/admin/dashboard");
      return res.data;
    },
  });

  const filteredDues = useMemo(() => {
    const items = data?.upcomingDues ?? [];
    if (!duesSearch.trim()) return items;
    const q = duesSearch.toLowerCase();
    return items.filter(
      (d) =>
        d.studentName.toLowerCase().includes(q) ||
        d.rollNo.toLowerCase().includes(q) ||
        d.batchName.toLowerCase().includes(q)
    );
  }, [data?.upcomingDues, duesSearch]);

  if (isLoading) return <DashboardLoading />;
  if (isError || !data) {
    return <ErrorCard error={error} title="Failed to load dashboard metrics" onRetry={() => void refetch()} />;
  }

  const studentSpark = (data.kpis.activeStudents.sparkline ?? []).map((v, i) => ({ i, v }));
  const duesSpark = (data.kpis.pendingDues.sparkline ?? []).map((v, i) => ({ i, v }));
  const chartData = (data.feeTrends ?? []).map((item) => ({
    month: formatMonthShort(item.month),
    collected: paiseToRupees(item.collectedPaise),
    pending: paiseToRupees(item.pendingPaise),
  }));

  const handleReceiptDownload = async (receiptId: string, rollNo: string) => {
    try {
      await downloadReceiptPdf(receiptId, `Receipt-${rollNo}.pdf`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Unable to download receipt PDF"));
    }
  };

  return (
    <div className="space-y-6">
      {/* Row 1: 4 Floating KPI Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {/* Active Students */}
        <div className="card-surface flex items-center justify-between p-5">
          <div>
            <p className="text-xs font-medium text-gray-500">Active Students</p>
            <p className="mt-2 font-display text-3xl font-bold tracking-tight text-gray-900 tabular-nums">
              {data.kpis.activeStudents.count.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="h-14 w-24">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={studentSpark}>
                <defs>
                  <linearGradient id="sparkBlue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-brand-primary)" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="var(--color-brand-primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke="var(--color-brand-primary)"
                  strokeWidth={2.2}
                  fill="url(#sparkBlue)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Fees Collected */}
        <div className="card-surface flex flex-col justify-between p-5">
          <div>
            <p className="text-xs font-medium text-gray-500">Fees Collected</p>
            <div className="mt-2 flex items-baseline justify-between">
              <p className="font-display text-3xl font-bold tracking-tight text-gray-900 tabular-nums">
                {formatINR(data.kpis.feesCollected.amountPaise, true)}
              </p>
              <span className="text-xs font-medium text-gray-500 tabular-nums">
                {data.kpis.feesCollected.targetPct}%
              </span>
            </div>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-[var(--color-brand-primary)] transition-all"
              style={{ width: `${Math.min(100, Math.max(0, data.kpis.feesCollected.targetPct))}%` }}
            />
          </div>
        </div>

        {/* Pending Dues */}
        <div className="card-surface flex items-center justify-between p-5">
          <div>
            <p className="text-xs font-medium text-gray-500">Pending Dues</p>
            <p className="mt-2 font-display text-3xl font-bold tracking-tight text-gray-900 tabular-nums">
              {formatINR(data.kpis.pendingDues.amountPaise, true)}
            </p>
            <p className="mt-1 text-xs text-gray-500 tabular-nums">
              {data.kpis.pendingDues.overdueCount} Overdue
            </p>
          </div>
          <div className="h-14 w-24">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={duesSpark}>
                <defs>
                  <linearGradient id="sparkAmber" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  fill="url(#sparkAmber)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Today Attendance */}
        <div className="card-surface flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-gray-500">Today Attendance</p>
            <Badge variant="success" className="tabular-nums">
              {data.kpis.todayAttendance.presentCount.toLocaleString("en-IN")} Present
            </Badge>
          </div>
          <p className="mt-2 font-display text-3xl font-bold tracking-tight text-gray-900 tabular-nums">
            {data.kpis.todayAttendance.percentage}%
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${Math.min(100, Math.max(0, data.kpis.todayAttendance.percentage))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Row 2: Middle Split — Fee Collection Trends & Live Batches */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Monthly Fee Collection vs Pending Dues */}
        <div className="card-surface p-6 lg:col-span-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-gray-900">
              Monthly Fee Collection vs. Pending Dues
            </h2>
            <div className="flex items-center gap-4 text-xs text-gray-600">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-brand-primary)]" />
                Collected
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-brand-primary)]/30" />
                Pending
              </span>
            </div>
          </div>

          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barGap={6}>
                <defs>
                  <linearGradient id="barCollectedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-brand-primary)" stopOpacity={1} />
                    <stop offset="100%" stopColor="var(--color-brand-primary)" stopOpacity={0.78} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#F3F4F6" />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#6B7280", fontSize: 12 }}
                />
                <YAxis hide />
                <Tooltip
                  cursor={{ fill: "#F9FAFB" }}
                  formatter={(value: number) =>
                    new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: "INR",
                      maximumFractionDigits: 0,
                    }).format(value)
                  }
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #F3F4F6",
                    boxShadow: "0 10px 25px rgba(0,0,0,0.06)",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="collected"
                  name="Collected"
                  fill="url(#barCollectedGrad)"
                  radius={[8, 8, 4, 4]}
                  maxBarSize={26}
                />
                <Bar
                  dataKey="pending"
                  name="Pending"
                  fill="var(--color-brand-primary)"
                  fillOpacity={0.28}
                  radius={[8, 8, 4, 4]}
                  maxBarSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live Batches */}
        <div className="card-surface flex flex-col p-6 lg:col-span-5">
          <div>
            <h2 className="font-display text-base font-semibold text-gray-900">Live Batches</h2>
            <p className="text-xs text-gray-500">Today Live Batches</p>
          </div>

          <div className="mt-4 flex-1 space-y-3">
            {data.todayLiveBatches.length === 0 ? (
              <div className="flex h-44 items-center justify-center rounded-2xl bg-[#F9FAFB] text-xs text-gray-400">
                No sessions scheduled for today.
              </div>
            ) : (
              data.todayLiveBatches.map((session) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[#F9FAFB] px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">
                      {session.batchName}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-gray-500 tabular-nums">
                      {formatTimeRange(session.startTime, session.endTime)} · {session.subject}
                    </p>
                  </div>

                  {canWriteAcademics ? (
                    <Button asChild variant="outline" size="sm" className="shrink-0">
                      <Link
                        href={`/attendance?batchId=${session.batchId}&sessionId=${session.id}`}
                      >
                        Mark Attendance
                      </Link>
                    </Button>
                  ) : (
                    <Badge variant="neutral">{session.status}</Badge>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Upcoming Installment Dues Table */}
      <div className="card-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
          <h2 className="font-display text-base font-semibold text-gray-900">
            Upcoming Installment Dues
          </h2>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <Input
              value={duesSearch}
              onChange={(e) => setDuesSearch(e.target.value)}
              placeholder="Search..."
              className="h-9 pl-9 text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-y border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                <th className="px-6 py-3">Student</th>
                <th className="px-6 py-3">Roll No.</th>
                <th className="px-6 py-3">Batch</th>
                <th className="px-6 py-3">Due Amount</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {filteredDues.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-xs text-gray-400">
                    No matching installment records found.
                  </td>
                </tr>
              ) : (
                filteredDues.map((row) => (
                  <tr key={row.installmentId} className="transition-colors hover:bg-gray-50/70">
                    <td className="px-6 py-3.5">
                      <Link
                        href={`/students/${row.studentId}`}
                        className="flex items-center gap-3 font-medium text-gray-900 hover:text-[var(--color-brand-primary)]"
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-primary-soft)] text-xs font-semibold text-[var(--color-brand-primary)]">
                          {row.studentName.charAt(0).toUpperCase()}
                        </div>
                        <span>{row.studentName}</span>
                      </Link>
                    </td>
                    <td className="px-6 py-3.5 font-mono-code text-xs text-gray-600 tabular-nums">
                      {row.rollNo}
                    </td>
                    <td className="px-6 py-3.5 text-gray-700">{row.batchName}</td>
                    <td className="px-6 py-3.5 font-semibold text-gray-900 tabular-nums">
                      {formatINR(row.amountPaise)}
                    </td>
                    <td className="px-6 py-3.5">{getStatusBadge(row.status)}</td>
                    <td className="px-6 py-3.5 text-right">
                      {row.status === "PAID" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!row.receiptId}
                          onClick={() =>
                            row.receiptId && void handleReceiptDownload(row.receiptId, row.rollNo)
                          }
                        >
                          <FileDown className="h-3.5 w-3.5" />
                          Receipt
                        </Button>
                      ) : canWriteStudentsFees ? (
                        <Button
                          variant="dark"
                          size="sm"
                          onClick={() =>
                            setCollectTarget({
                              installmentId: row.installmentId,
                              studentName: row.studentName,
                              rollNo: row.rollNo,
                              batchName: row.batchName,
                              title: row.title,
                              amountPaise: row.amountPaise,
                              dueDate: row.dueDate,
                            })
                          }
                        >
                          Collect Fee
                        </Button>
                      ) : (
                        <span className="text-xs text-gray-400">View only</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CollectFeeDrawer
        item={collectTarget}
        open={Boolean(collectTarget)}
        onOpenChange={(open) => !open && setCollectTarget(null)}
      />
    </div>
  );
}
