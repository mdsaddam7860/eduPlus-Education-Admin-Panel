"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, FileDown, BellRing } from "lucide-react";
import { toast } from "sonner";
import { apiClient, downloadReceiptPdf, getApiErrorMessage } from "@/lib/api-client";
import { formatDate, formatINR, rupeesToPaise } from "@/lib/format";
import { useApp } from "@/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import { TablePagination } from "@/components/shared/table-pagination";
import { CollectFeeDrawer, type CollectibleInstallment } from "@/components/fees/collect-fee-drawer";
import type { Installment, InstallmentStatus, PaginatedResponse, StudentListItem } from "@/types/api";

const newInstallmentSchema = z.object({
  studentId: z.string().min(1, "Select student"),
  title: z.string().min(2, "Installment title required"),
  amountRupees: z.coerce.number().min(1, "Amount must be greater than 0"),
  dueDate: z.string().min(1, "Due date required"),
});

export default function FeesPage() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { canWriteStudentsFees } = useApp();

  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get("status") || "ALL");
  const [search, setSearch] = useState<string>(searchParams.get("q") || "");
  const [page, setPage] = useState(1);

  const [collectTarget, setCollectTarget] = useState<CollectibleInstallment | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    const s = searchParams.get("status");
    const q = searchParams.get("q");
    if (s) setStatusFilter(s);
    if (q) setSearch(q);
  }, [searchParams]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["installments", statusFilter],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Installment[] }>("/admin/fees/installments", {
        params: statusFilter !== "ALL" ? { status: statusFilter } : undefined,
      });
      return res.data.items;
    },
  });

  const { data: students } = useQuery({
    queryKey: ["students-for-fees"],
    queryFn: async () => {
      const res = await apiClient.get<PaginatedResponse<StudentListItem>>("/admin/students", {
        params: { limit: 200 },
      });
      return res.data.items;
    },
    enabled: createOpen,
  });

  const form = useForm<z.infer<typeof newInstallmentSchema>>({
    resolver: zodResolver(newInstallmentSchema),
    defaultValues: {
      studentId: "",
      title: "Installment",
      amountRupees: 15000,
      dueDate: new Date().toISOString().slice(0, 10),
    },
  });

  const createMutation = useMutation({
    mutationFn: async (vals: z.infer<typeof newInstallmentSchema>) =>
      apiClient.post("/admin/fees/installments", {
        studentId: vals.studentId,
        title: vals.title,
        amountPaise: rupeesToPaise(vals.amountRupees),
        dueDate: vals.dueDate,
      }),
    onSuccess: async () => {
      toast.success("Installment added to student ledger");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["installments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      form.reset();
      setCreateOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const remindMutation = useMutation({
    mutationFn: async (installmentId: string) =>
      apiClient.post<{ notifiedStudents: number }>("/admin/fees/remind", {
        installmentIds: [installmentId],
      }),
    onSuccess: (res) => {
      toast.success(`Payment reminder dispatched (${res.data.notifiedStudents} student)`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const filtered = useMemo(() => {
    const items = data ?? [];
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter((inst) => {
      const name = (inst.studentName || inst.student?.name || "").toLowerCase();
      const roll = (inst.rollNo || inst.student?.rollNo || "").toLowerCase();
      const receipt = (inst.receiptNumber || "").toLowerCase();
      return (
        name.includes(q) ||
        roll.includes(q) ||
        receipt.includes(q) ||
        inst.title.toLowerCase().includes(q)
      );
    });
  }, [data, search]);

  const pageSize = 25;
  const paginatedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const renderBadge = (status: InstallmentStatus) => {
    if (status === "PAID") return <Badge variant="success">Paid</Badge>;
    if (status === "OVERDUE") return <Badge variant="danger">Overdue</Badge>;
    if (status === "DUE_SOON") return <Badge variant="warning">Due Soon</Badge>;
    return <Badge variant="neutral">Pending</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
            Fees & Receipts
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            Track installment schedules, record payments, send reminders, and download PDF receipts.
          </p>
        </div>

        {canWriteStudentsFees && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Installment
          </Button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search student, roll no, or receipt..."
            className="pl-10"
          />
        </div>

        <div className="w-full sm:w-48">
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="OVERDUE">Overdue</SelectItem>
              <SelectItem value="DUE_SOON">Due Soon</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="PAID">Paid</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {isError ? (
        <ErrorCard error={error} onRetry={() => void refetch()} />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="px-6 py-3">Student</th>
                  <th className="px-6 py-3">Installment</th>
                  <th className="px-6 py-3">Due Date</th>
                  <th className="px-6 py-3">Amount</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="p-6">
                      <Skeleton className="h-44 w-full" />
                    </td>
                  </tr>
                ) : paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-xs text-gray-400">
                      No installments match the selected filter.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((inst) => {
                    const stName = inst.studentName || inst.student?.name || "Student";
                    const stRoll = inst.rollNo || inst.student?.rollNo || "";
                    const bName = inst.batchName || inst.student?.batch?.name || "";
                    return (
                      <tr key={inst.id} className="hover:bg-gray-50/70">
                        <td className="px-6 py-3.5">
                          <Link
                            href={`/students/${inst.studentId}`}
                            className="font-medium text-gray-900 hover:text-[var(--color-brand-primary)]"
                          >
                            {stName}
                          </Link>
                          <p className="font-mono-code text-xs text-gray-500 tabular-nums">
                            {stRoll} {bName ? `· ${bName}` : ""}
                          </p>
                        </td>
                        <td className="px-6 py-3.5 text-gray-700">{inst.title}</td>
                        <td className="px-6 py-3.5 text-gray-600 tabular-nums">
                          {formatDate(inst.dueDate)}
                        </td>
                        <td className="px-6 py-3.5 font-semibold text-gray-900 tabular-nums">
                          {formatINR(inst.amountPaise)}
                        </td>
                        <td className="px-6 py-3.5">{renderBadge(inst.status)}</td>
                        <td className="px-6 py-3.5 text-right space-x-2">
                          {inst.status === "PAID" ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={!inst.receiptId}
                              onClick={() =>
                                inst.receiptId &&
                                void downloadReceiptPdf(
                                  inst.receiptId,
                                  `${inst.receiptNumber || stRoll}.pdf`
                                ).catch((e) => toast.error(getApiErrorMessage(e)))
                              }
                            >
                              <FileDown className="h-3.5 w-3.5" />
                              {inst.receiptNumber || "Receipt"}
                            </Button>
                          ) : (
                            canWriteStudentsFees && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={remindMutation.isPending}
                                  onClick={() => remindMutation.mutate(inst.id)}
                                >
                                  <BellRing className="h-3.5 w-3.5" />
                                  Send Reminder
                                </Button>
                                <Button
                                  variant="dark"
                                  size="sm"
                                  onClick={() =>
                                    setCollectTarget({
                                      installmentId: inst.id,
                                      studentName: stName,
                                      rollNo: stRoll,
                                      batchName: bName,
                                      title: inst.title,
                                      amountPaise: inst.amountPaise,
                                      dueDate: inst.dueDate,
                                    })
                                  }
                                >
                                  Collect Fee
                                </Button>
                              </>
                            )
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={page}
            limit={pageSize}
            total={filtered.length}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Create Installment Drawer */}
      <Sheet open={createOpen} onOpenChange={setCreateOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Create Fee Installment</SheetTitle>
            <SheetDescription>Add an ad-hoc or custom fee installment to a student.</SheetDescription>
          </SheetHeader>
          <form
            onSubmit={form.handleSubmit((v) => createMutation.mutate(v))}
            className="flex flex-1 flex-col justify-between p-6"
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Student *</Label>
                <Select
                  value={form.watch("studentId")}
                  onValueChange={(v) => form.setValue("studentId", v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose student" />
                  </SelectTrigger>
                  <SelectContent>
                    {(students ?? []).map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} ({s.rollNo})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Installment Title *</Label>
                <Input placeholder="Installment 2 / Test Series Fee" {...form.register("title")} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Amount (₹) *</Label>
                  <Input type="number" className="tabular-nums" {...form.register("amountRupees")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Due Date *</Label>
                  <Input type="date" {...form.register("dueDate")} />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                Create Installment
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      <CollectFeeDrawer
        item={collectTarget}
        open={Boolean(collectTarget)}
        onOpenChange={(o) => !o && setCollectTarget(null)}
      />
    </div>
  );
}
