"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

interface DataTableShellProps {
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  actions?: React.ReactNode;
  isLoading?: boolean;
  isEmpty?: boolean;
  emptyMessage?: string;
  page: number;
  pageSize: number;
  totalItems: number;
  pageSizeOptions?: number[];
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
  children: React.ReactNode;
}

export function DataTableShell({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search records...",
  filters,
  actions,
  isLoading,
  isEmpty,
  emptyMessage = "No matching records found.",
  page,
  pageSize,
  totalItems,
  pageSizeOptions = [10, 25, 50],
  onPageChange,
  onPageSizeChange,
  children,
}: DataTableShellProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startRow = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const endRow = Math.min(page * pageSize, totalItems);

  return (
    <div className="card-surface overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3 dark:border-[#334155]">
        <div className="flex flex-1 flex-wrap items-center gap-2.5 min-w-[220px]">
          {onSearchChange && (
            <div className="relative w-full max-w-[280px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={searchValue ?? ""}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-9 rounded-lg border-[#E2E8F0] bg-[#F8FAFC] pl-8 text-xs dark:border-[#334155] dark:bg-[#0F172A]"
              />
            </div>
          )}
          {filters}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>

      {/* Table Body */}
      {isLoading ? (
        <div className="space-y-2 p-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-10 w-full rounded-md" />
          ))}
        </div>
      ) : isEmpty ? (
        <div className="py-14 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
          {emptyMessage}
        </div>
      ) : (
        <div className="max-h-[640px] overflow-auto">{children}</div>
      )}

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#64748B] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#94A3B8]">
        <div className="flex items-center gap-3 tabular-nums">
          <span>
            Showing{" "}
            <strong className="text-[#0F172A] dark:text-[#F8FAFC]">
              {startRow}–{endRow}
            </strong>{" "}
            of{" "}
            <strong className="text-[#0F172A] dark:text-[#F8FAFC]">
              {totalItems}
            </strong>
          </span>

          {onPageSizeChange && (
            <div className="flex items-center gap-1.5">
              <span>Rows:</span>
              <Select
                value={String(pageSize)}
                onValueChange={(v) => onPageSizeChange(Number(v))}
              >
                <SelectTrigger className="h-7 w-[68px] rounded-md border-[#E2E8F0] bg-white text-xs dark:border-[#334155] dark:bg-[#1E293B]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pageSizeOptions.map((opt) => (
                    <SelectItem key={opt} value={String(opt)}>
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 tabular-nums">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </Button>
          <span className="px-2 font-medium text-[#0F172A] dark:text-[#F8FAFC]">
            {page} / {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
