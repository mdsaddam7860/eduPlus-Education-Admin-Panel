"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import { Search, Users, Layers, ReceiptText, ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { apiClient } from "@/lib/api-client";
import { formatINR } from "@/lib/format";
import type { GlobalSearchResponse } from "@/types/api";

interface CommandSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandSearchDialog({ open, onOpenChange }: CommandSearchDialogProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 220);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setDebounced("");
    }
  }, [open]);

  const { data, isFetching } = useQuery({
    queryKey: ["global-search", debounced],
    queryFn: async () => {
      const res = await apiClient.get<GlobalSearchResponse>("/admin/search", {
        params: { q: debounced },
      });
      return res.data;
    },
    enabled: open && debounced.length >= 2,
  });

  const navigate = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 max-w-xl gap-0">
        <DialogTitle className="sr-only">Global Search</DialogTitle>
        <Command shouldFilter={false} className="w-full">
          <div className="flex items-center border-b border-gray-100 px-4">
            <Search className="mr-2.5 h-4 w-4 shrink-0 text-gray-400" />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Search students, roll numbers, batches, receipts..."
              className="flex h-12 w-full bg-transparent text-sm text-gray-900 placeholder:text-gray-400 outline-none"
            />
          </div>

          <Command.List className="max-h-[360px] overflow-y-auto p-2">
            {debounced.length < 2 && (
              <div className="py-10 text-center text-xs text-gray-400">
                Type at least 2 characters to search across students, batches, and receipts.
              </div>
            )}

            {debounced.length >= 2 && isFetching && (
              <div className="py-10 text-center text-xs text-gray-400">Searching...</div>
            )}

            {debounced.length >= 2 &&
              !isFetching &&
              data &&
              data.students.length === 0 &&
              data.batches.length === 0 &&
              data.receipts.length === 0 && (
                <div className="py-10 text-center text-xs text-gray-500">
                  No results matched &ldquo;{debounced}&rdquo;.
                </div>
              )}

            {data?.students && data.students.length > 0 && (
              <Command.Group heading="Students" className="px-1 py-1.5 text-[11px] font-semibold text-gray-400">
                {data.students.map((s) => (
                  <Command.Item
                    key={s.id}
                    value={`student-${s.id}`}
                    onSelect={() => navigate(`/students/${s.id}`)}
                    className="mt-1 flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-sm text-gray-800 aria-selected:bg-gray-100"
                  >
                    <div className="flex items-center gap-2.5">
                      <Users className="h-4 w-4 text-[var(--color-brand-primary)]" />
                      <div>
                        <p className="font-medium text-gray-900">{s.name}</p>
                        <p className="text-xs text-gray-500">
                          <span className="font-mono-code tabular-nums">{s.rollNo}</span>
                          {s.batchName ? ` · ${s.batchName}` : ""}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-gray-400" />
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {data?.batches && data.batches.length > 0 && (
              <Command.Group heading="Batches" className="px-1 py-1.5 text-[11px] font-semibold text-gray-400">
                {data.batches.map((b) => (
                  <Command.Item
                    key={b.id}
                    value={`batch-${b.id}`}
                    onSelect={() => navigate(`/batches?batchId=${b.id}`)}
                    className="mt-1 flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-sm text-gray-800 aria-selected:bg-gray-100"
                  >
                    <div className="flex items-center gap-2.5">
                      <Layers className="h-4 w-4 text-emerald-600" />
                      <div>
                        <p className="font-medium text-gray-900">{b.name}</p>
                        <p className="text-xs text-gray-500">
                          {b.course} · {b.academicYear}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-gray-400" />
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {data?.receipts && data.receipts.length > 0 && (
              <Command.Group heading="Receipts" className="px-1 py-1.5 text-[11px] font-semibold text-gray-400">
                {data.receipts.map((r) => (
                  <Command.Item
                    key={r.id}
                    value={`receipt-${r.id}`}
                    onSelect={() => navigate(`/fees?q=${encodeURIComponent(r.receiptNumber)}`)}
                    className="mt-1 flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-sm text-gray-800 aria-selected:bg-gray-100"
                  >
                    <div className="flex items-center gap-2.5">
                      <ReceiptText className="h-4 w-4 text-amber-600" />
                      <div>
                        <p className="font-mono-code font-medium text-gray-900">{r.receiptNumber}</p>
                        <p className="text-xs text-gray-500">
                          {r.studentName} · <span className="tabular-nums">{formatINR(r.amountPaise)}</span>
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-gray-400" />
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
