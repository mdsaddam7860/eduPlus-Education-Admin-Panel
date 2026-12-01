"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HelpCircle, Send, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatDateIST } from "@/lib/format";
import { useApp } from "@/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ErrorCard } from "@/components/shared/error-card";
import type { Batch, Doubt, DoubtStatus } from "@/types/api";

export default function DoubtsInboxPage() {
  const queryClient = useQueryClient();
  const { canWriteAcademics } = useApp();

  const [batchFilter, setBatchFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("OPEN");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const { data: batches } = useQuery({
    queryKey: ["batches"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Batch[] }>("/admin/batches");
      return res.data.items;
    },
  });

  const { data: doubts, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin", "doubts", batchFilter, statusFilter],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (batchFilter !== "ALL") params.batchId = batchFilter;
      if (statusFilter !== "ALL") params.status = statusFilter;
      const res = await apiClient.get<{ items: Doubt[] }>("/admin/doubts", { params });
      return res.data.items;
    },
  });

  const activeDoubt = useMemo(() => {
    const items = doubts ?? [];
    if (!items.length) return null;
    return items.find((d) => d.id === selectedId) ?? items[0] ?? null;
  }, [doubts, selectedId]);

  const replyMutation = useMutation({
    mutationFn: async () => {
      if (!activeDoubt || !replyText.trim()) throw new Error("Enter a reply message");
      return apiClient.post(`/admin/doubts/${activeDoubt.id}/replies`, {
        message: replyText.trim(),
      });
    },
    onSuccess: async () => {
      toast.success("Reply posted to student");
      setReplyText("");
      await queryClient.invalidateQueries({ queryKey: ["admin", "doubts"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: DoubtStatus }) =>
      apiClient.patch(`/admin/doubts/${id}`, { status }),
    onSuccess: async () => {
      toast.success("Doubt status updated");
      await queryClient.invalidateQueries({ queryKey: ["admin", "doubts"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const statusBadge = (status: DoubtStatus) => {
    if (status === "OPEN") return <Badge variant="warning">Open</Badge>;
    if (status === "ANSWERED") return <Badge variant="success">Answered</Badge>;
    return <Badge variant="neutral">Closed</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
            Doubts &amp; Faculty Q&amp;A Inbox
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            Answer student subject doubts and track resolution status across batches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-48">
            <Select value={batchFilter} onValueChange={setBatchFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Batches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Batches</SelectItem>
                {(batches ?? []).map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-40">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="OPEN">Open</SelectItem>
                <SelectItem value="ANSWERED">Answered</SelectItem>
                <SelectItem value="CLOSED">Closed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {isError ? (
        <ErrorCard error={error} onRetry={() => void refetch()} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Doubt List */}
          <div className="space-y-2.5 lg:col-span-5">
            {isLoading ? (
              [1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)
            ) : (doubts ?? []).length === 0 ? (
              <div className="card-surface py-16 text-center text-sm text-gray-400">
                No doubts in this queue.
              </div>
            ) : (
              (doubts ?? []).map((d) => {
                const selected = activeDoubt?.id === d.id;
                const stName = d.studentName || d.student?.name || "Student";
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedId(d.id)}
                    className={`card-surface w-full p-4 text-left transition-all cursor-pointer ${
                      selected ? "ring-2 ring-[var(--color-brand-primary)]" : "hover:bg-gray-50/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="default">{d.subject}</Badge>
                      {statusBadge(d.status)}
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm font-semibold text-gray-900">
                      {d.title || d.question}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
                      <span>{stName}</span>
                      <span className="tabular-nums">{formatDateIST(d.createdAt)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right: Thread & Reply Box */}
          <div className="card-surface flex min-h-[480px] flex-col justify-between p-6 lg:col-span-7">
            {activeDoubt ? (
              <>
                <div className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="default">{activeDoubt.subject}</Badge>
                        {activeDoubt.topic && (
                          <span className="text-xs text-gray-500">{activeDoubt.topic}</span>
                        )}
                      </div>
                      <h2 className="mt-2 font-display text-lg font-semibold text-gray-900">
                        {activeDoubt.title || "Student Question"}
                      </h2>
                      <p className="mt-0.5 text-xs text-gray-500">
                        Asked by{" "}
                        <strong className="text-gray-800">
                          {activeDoubt.studentName || activeDoubt.student?.name || "Student"}
                        </strong>{" "}
                        · {formatDateIST(activeDoubt.createdAt)}
                      </p>
                    </div>

                    {canWriteAcademics && (
                      <Select
                        value={activeDoubt.status}
                        onValueChange={(v) =>
                          statusMutation.mutate({
                            id: activeDoubt.id,
                            status: v as DoubtStatus,
                          })
                        }
                      >
                        <SelectTrigger className="h-8 w-36 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="OPEN">Open</SelectItem>
                          <SelectItem value="ANSWERED">Answered</SelectItem>
                          <SelectItem value="CLOSED">Closed</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  <div className="rounded-2xl bg-[#F9FAFB] p-4 text-sm text-gray-800 whitespace-pre-wrap">
                    {activeDoubt.question}
                  </div>

                  {/* Replies Thread */}
                  <div className="space-y-3">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                      <MessageCircle className="h-3.5 w-3.5" />
                      Replies ({activeDoubt.replies?.length ?? 0})
                    </p>
                    {(activeDoubt.replies ?? []).length === 0 ? (
                      <p className="text-xs text-gray-400">No replies yet.</p>
                    ) : (
                      (activeDoubt.replies ?? []).map((rep) => (
                        <div
                          key={rep.id}
                          className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 text-sm text-gray-800"
                        >
                          <div className="mb-1 flex items-center justify-between text-xs">
                            <span className="font-semibold text-indigo-900">
                              {rep.authorName || "Faculty"}
                            </span>
                            <span className="text-gray-400 tabular-nums">
                              {formatDateIST(rep.createdAt)}
                            </span>
                          </div>
                          <p className="whitespace-pre-wrap">{rep.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {canWriteAcademics && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (replyText.trim()) replyMutation.mutate();
                    }}
                    className="mt-6 space-y-3 border-t border-gray-100 pt-4"
                  >
                    <Textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a clear explanation or solution hint..."
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        disabled={!replyText.trim() || replyMutation.isPending}
                      >
                        <Send className="h-4 w-4" />
                        {replyMutation.isPending ? "Sending..." : "Send Reply"}
                      </Button>
                    </div>
                  </form>
                )}
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center text-center text-gray-400">
                <HelpCircle className="h-10 w-10 mb-2 opacity-50" />
                <p className="text-sm">Select a student doubt to view details and reply.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
