"use client";

import { Bell, IndianRupee, Receipt } from "lucide-react";
import { formatDate, formatINRFromPaise } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTableShell } from "@/components/shared/data-table-shell";

export interface FeeInstallmentRow {
  id: string;
  studentName: string;
  rollNumber?: string;
  batchName?: string;
  title: string;
  dueDate: string;
  amountPaise: number;
  status: "PAID" | "DUE_SOON" | "OVERDUE" | "PENDING" | "UPCOMING";
  receiptNumber?: string | null;
}

interface FeesTableViewProps {
  rows: FeeInstallmentRow[];
  total: number;
  page: number;
  pageSize: number;
  search: string;
  isLoading: boolean;
  canWrite: boolean;
  remindingId: string | null;
  filters?: React.ReactNode;
  onSearchChange: (val: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onCollect: (row: FeeInstallmentRow) => void;
  onRemind: (installmentId: string) => void;
  onViewReceipt?: (row: FeeInstallmentRow) => void;
}

function getFeeBadgeVariant(status: FeeInstallmentRow["status"]) {
  switch (status) {
    case "PAID":
      return "success";
    case "OVERDUE":
      return "danger";
    case "DUE_SOON":
    case "PENDING":
      return "warning";
    default:
      return "neutral";
  }
}

export function FeesTableView({
  rows,
  total,
  page,
  pageSize,
  search,
  isLoading,
  canWrite,
  remindingId,
  filters,
  onSearchChange,
  onPageChange,
  onPageSizeChange,
  onCollect,
  onRemind,
  onViewReceipt,
}: FeesTableViewProps) {
  return (
    <DataTableShell
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder="Search student, roll no, installment..."
      filters={filters}
      isLoading={isLoading}
      isEmpty={rows.length === 0}
      emptyMessage="No fee installments match your filters."
      page={page}
      pageSize={pageSize}
      totalItems={total}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
    >
      <table className="w-full border-collapse text-left text-xs">
        <thead className="sticky top-0 z-10 border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#94A3B8]">
          <tr>
            <th className="px-4 py-2.5">Student</th>
            <th className="px-4 py-2.5">Installment</th>
            <th className="px-4 py-2.5">Due Date</th>
            <th className="px-4 py-2.5 text-right">Amount</th>
            <th className="px-4 py-2.5">Status</th>
            <th className="px-4 py-2.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
          {rows.map((row) => (
            <tr
              key={row.id}
              className="hover:bg-[#F8FAFC] dark:hover:bg-[#0F172A]/50"
            >
              <td className="px-4 py-2.5">
                <p className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  {row.studentName}
                </p>
                <p className="text-[11px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                  {[row.rollNumber, row.batchName].filter(Boolean).join(" · ")}
                </p>
              </td>
              <td className="px-4 py-2.5 font-medium">{row.title}</td>
              <td className="px-4 py-2.5 tabular-nums text-[#475569] dark:text-[#CBD5E1]">
                {formatDate(row.dueDate)}
              </td>
              <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                {formatINRFromPaise(row.amountPaise)}
              </td>
              <td className="px-4 py-2.5">
                <Badge variant={getFeeBadgeVariant(row.status)}>
                  {row.status.replace("_", " ")}
                </Badge>
              </td>
              <td className="px-4 py-2.5 text-right">
                <div className="inline-flex items-center justify-end gap-1.5">
                  {row.status === "PAID"
                    ? onViewReceipt && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2.5 text-[11px]"
                          onClick={() => onViewReceipt(row)}
                        >
                          <Receipt className="h-3 w-3" />
                          Receipt
                        </Button>
                      )
                    : canWrite && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-[11px]"
                            disabled={remindingId === row.id}
                            onClick={() => onRemind(row.id)}
                            title="Send fee reminder"
                          >
                            <Bell className="h-3 w-3 text-[#D97706]" />
                            {remindingId === row.id ? "Sending..." : "Remind"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 bg-[var(--color-brand-primary)] px-2.5 text-[11px] text-white"
                            onClick={() => onCollect(row)}
                          >
                            <IndianRupee className="h-3 w-3" />
                            Collect
                          </Button>
                        </>
                      )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </DataTableShell>
  );
}
