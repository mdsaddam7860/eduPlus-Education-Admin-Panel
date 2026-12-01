"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { useApp } from "@/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
import { ErrorCard } from "@/components/shared/error-card";
import type { LeaveRequest, LeaveStatus } from "@/types/api";

export function LeaveRequestsTab() {
  const queryClient = useQueryClient();
  const { canWriteAcademics, canWriteStudentsFees } = useApp();
  const canReview = canWriteAcademics || canWriteStudentsFees;

  const [statusFilter, setStatusFilter] = useState<LeaveStatus>("PENDING");
  const [actionTarget, setActionTarget] = useState<{
    leave: LeaveRequest;
    decision: "APPROVED" | "REJECTED";
  } | null>(null);
  const [remark, setRemark] = useState("");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin", "leaves", statusFilter],
    queryFn: async () => {
      const res = await apiClient.get<{ items: LeaveRequest[] }>("/admin/leaves", {
        params: { status: statusFilter },
      });
      return res.data.items;
    },
  });

  const decisionMutation = useMutation({
    mutationFn: async () => {
      if (!actionTarget) throw new Error("No leave request selected");
      return apiClient.patch(`/admin/leaves/${actionTarget.leave.id}`, {
        status: actionTarget.decision,
        adminRemark: remark.trim() || undefined,
      });
    },
    onSuccess: async () => {
      toast.success(`Leave request ${actionTarget?.decision.toLowerCase()}`);
      await queryClient.invalidateQueries({ queryKey: ["admin", "leaves"] });
      setActionTarget(null);
      setRemark("");
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  return (
    <div className="space-y-4">
      <div className="card-surface flex items-center justify-between p-4">
        <p className="text-xs text-gray-500">
          Review student leave applications submitted from the Student App.
        </p>
        <div className="w-44">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as LeaveStatus)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PENDING">Pending Review</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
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
                  <th className="px-6 py-3">Leave Dates</th>
                  <th className="px-6 py-3">Reason</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="p-6">
                      <Skeleton className="h-32 w-full" />
                    </td>
                  </tr>
                ) : (data ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-xs text-gray-400">
                      No {statusFilter.toLowerCase()} leave requests found.
                    </td>
                  </tr>
                ) : (
                  (data ?? []).map((leave) => {
                    const name = leave.studentName || leave.student?.name || "Student";
                    const roll = leave.rollNo || leave.student?.rollNo || "";
                    const batch = leave.batchName || leave.student?.batch?.name || "";
                    return (
                      <tr key={leave.id} className="hover:bg-gray-50/70">
                        <td className="px-6 py-3.5">
                          <p className="font-semibold text-gray-900">{name}</p>
                          <p className="font-mono-code text-xs text-gray-500 tabular-nums">
                            {roll} {batch ? `· ${batch}` : ""}
                          </p>
                        </td>
                        <td className="px-6 py-3.5 text-xs font-medium text-gray-700 tabular-nums">
                          {formatDate(leave.fromDate)} → {formatDate(leave.toDate)}
                        </td>
                        <td className="px-6 py-3.5 max-w-md">
                          <p className="text-sm text-gray-700">{leave.reason}</p>
                          {leave.adminRemark && (
                            <p className="mt-0.5 text-xs text-gray-400">
                              Remark: {leave.adminRemark}
                            </p>
                          )}
                        </td>
                        <td className="px-6 py-3.5">
                          <Badge
                            variant={
                              leave.status === "APPROVED"
                                ? "success"
                                : leave.status === "REJECTED"
                                ? "danger"
                                : "warning"
                            }
                          >
                            {leave.status}
                          </Badge>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          {leave.status === "PENDING" && canReview ? (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-emerald-700 hover:bg-emerald-50"
                                onClick={() => {
                                  setActionTarget({ leave, decision: "APPROVED" });
                                  setRemark("");
                                }}
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-rose-600 hover:bg-rose-50"
                                onClick={() => {
                                  setActionTarget({ leave, decision: "REJECTED" });
                                  setRemark("");
                                }}
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog open={Boolean(actionTarget)} onOpenChange={(o) => !o && setActionTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionTarget?.decision === "APPROVED" ? "Approve Leave Request" : "Reject Leave Request"}
            </DialogTitle>
            <DialogDescription>
              Add an optional remark visible to the student and guardian.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label>Admin Remark (Optional)</Label>
            <Textarea
              rows={3}
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="e.g. Approved, please catch up on Electrostatics notes."
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setActionTarget(null)}>
                Cancel
              </Button>
              <Button
                variant={actionTarget?.decision === "REJECTED" ? "destructive" : "default"}
                disabled={decisionMutation.isPending}
                onClick={() => decisionMutation.mutate()}
              >
                Confirm {actionTarget?.decision === "APPROVED" ? "Approval" : "Rejection"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
