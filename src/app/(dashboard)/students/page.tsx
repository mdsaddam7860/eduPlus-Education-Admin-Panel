"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Search, Pencil, KeyRound, Eye } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatINR } from "@/lib/format";
import { useApp } from "@/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ErrorCard } from "@/components/shared/error-card";
import { TablePagination } from "@/components/shared/table-pagination";
import { StudentFormDrawer } from "@/components/students/student-form-drawer";
import type { Batch, PaginatedResponse, StudentListItem } from "@/types/api";

export default function StudentsPage() {
  const searchParams = useSearchParams();
  const { canWriteStudentsFees } = useApp();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [batchFilter, setBatchFilter] = useState<string>("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentListItem | null>(null);
  const [resetTarget, setResetTarget] = useState<StudentListItem | null>(null);
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (searchParams.get("action") === "add" && canWriteStudentsFees) {
      setEditingStudent(null);
      setDrawerOpen(true);
    }
  }, [searchParams, canWriteStudentsFees]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data: batchesData } = useQuery({
    queryKey: ["batches"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Batch[] }>("/admin/batches");
      return res.data.items;
    },
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["students", page, limit, batchFilter, debouncedQ],
    queryFn: async () => {
      const res = await apiClient.get<PaginatedResponse<StudentListItem>>("/admin/students", {
        params: {
          page,
          limit,
          ...(batchFilter !== "ALL" ? { batchId: batchFilter } : {}),
          ...(debouncedQ ? { q: debouncedQ } : {}),
        },
      });
      return res.data;
    },
  });

  const resetPwMutation = useMutation({
    mutationFn: async () => {
      if (!resetTarget || newPassword.length < 6) {
        throw new Error("Password must be at least 6 characters");
      }
      await apiClient.post(`/admin/students/${resetTarget.id}/reset-password`, {
        newPassword,
      });
    },
    onSuccess: () => {
      toast.success(`Password reset for ${resetTarget?.name}`);
      setResetTarget(null);
      setNewPassword("");
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const batches = batchesData ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">Students</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            Manage enrolled students, batch assignments, and Student App credentials.
          </p>
        </div>

        {canWriteStudentsFees && (
          <Button
            onClick={() => {
              setEditingStudent(null);
              setDrawerOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Student
          </Button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, roll no, or mobile..."
            className="pl-10"
          />
        </div>

        <div className="w-full sm:w-56">
          <Select
            value={batchFilter}
            onValueChange={(v) => {
              setBatchFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All Batches" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Batches</SelectItem>
              {batches.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isError ? (
        <ErrorCard error={error} onRetry={() => void refetch()} />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="px-6 py-3.5">Student</th>
                  <th className="px-6 py-3.5">Roll No.</th>
                  <th className="px-6 py-3.5">Batch</th>
                  <th className="px-6 py-3.5">Mobile / Guardian</th>
                  <th className="px-6 py-3.5">Pending Dues</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={6} className="px-6 py-3.5">
                        <Skeleton className="h-8 w-full" />
                      </td>
                    </tr>
                  ))
                ) : (data?.items ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-sm text-gray-400">
                      No students matched the current filters.
                    </td>
                  </tr>
                ) : (
                  (data?.items ?? []).map((st) => {
                    const bName = st.batchName || st.batch?.name || "Unassigned";
                    return (
                      <tr key={st.id} className="transition-colors hover:bg-gray-50/70">
                        <td className="px-6 py-3.5">
                          <Link
                            href={`/students/${st.id}`}
                            className="flex items-center gap-3 font-medium text-gray-900 hover:text-[var(--color-brand-primary)]"
                          >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-primary-soft)] text-xs font-semibold text-[var(--color-brand-primary)]">
                              {st.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p>{st.name}</p>
                              {st.email && <p className="text-xs text-gray-400">{st.email}</p>}
                            </div>
                          </Link>
                        </td>
                        <td className="px-6 py-3.5 font-mono-code text-xs text-gray-600 tabular-nums">
                          {st.rollNo}
                        </td>
                        <td className="px-6 py-3.5">
                          <Badge variant="neutral">{bName}</Badge>
                        </td>
                        <td className="px-6 py-3.5">
                          <p className="text-xs font-medium text-gray-800 tabular-nums">{st.mobile}</p>
                          <p className="text-xs text-gray-400">{st.guardianName}</p>
                        </td>
                        <td className="px-6 py-3.5 tabular-nums">
                          {(st.pendingDuesPaise ?? 0) > 0 ? (
                            <span className="font-semibold text-amber-700">
                              {formatINR(st.pendingDuesPaise)}
                            </span>
                          ) : (
                            <Badge variant="success">Cleared</Badge>
                          )}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button asChild variant="outline" size="sm">
                              <Link href={`/students/${st.id}`}>
                                <Eye className="h-3.5 w-3.5" />
                                360°
                              </Link>
                            </Button>
                            {canWriteStudentsFees && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Edit Student"
                                  onClick={() => {
                                    setEditingStudent(st);
                                    setDrawerOpen(true);
                                  }}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Reset App Password"
                                  onClick={() => {
                                    setResetTarget(st);
                                    setNewPassword("");
                                  }}
                                >
                                  <KeyRound className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {data && (
            <TablePagination
              page={data.page}
              limit={data.limit}
              total={data.total}
              onPageChange={setPage}
              onLimitChange={(newLimit) => {
                setLimit(newLimit);
                setPage(1);
              }}
            />
          )}
        </div>
      )}

      <StudentFormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        batches={batches}
        student={editingStudent}
      />

      <Dialog open={Boolean(resetTarget)} onOpenChange={(o) => !o && setResetTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Student Password</DialogTitle>
            <DialogDescription>
              Set a new login password for {resetTarget?.name} ({resetTarget?.rollNo}).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label>New Password (min 6 characters)</Label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password"
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setResetTarget(null)}>
                Cancel
              </Button>
              <Button
                disabled={resetPwMutation.isPending || newPassword.length < 6}
                onClick={() => resetPwMutation.mutate()}
              >
                {resetPwMutation.isPending ? "Resetting..." : "Reset Password"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
