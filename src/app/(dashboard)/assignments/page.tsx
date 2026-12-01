"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, ClipboardList, Trash2, CheckSquare } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { useApp } from "@/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ErrorCard } from "@/components/shared/error-card";
import { TablePagination } from "@/components/shared/table-pagination";
import { SubmissionsDrawer } from "@/components/assignments/submissions-drawer";
import { MATERIAL_SUBJECTS } from "@/hooks/use-materials";
import type { Assignment, Batch } from "@/types/api";

const assignmentSchema = z.object({
  title: z.string().min(2, "Title required"),
  subject: z.string().min(2, "Subject required"),
  batchId: z.string().min(1),
  dueDate: z.string().min(1, "Due date required"),
  maxScore: z.coerce.number().min(1, "Max score must be > 0"),
  description: z.string().optional(),
});

const PAGE_SIZE = 25;

function AssignmentsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { canWriteAcademics } = useApp();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [submissionsTarget, setSubmissionsTarget] = useState<Assignment | null>(null);

  useEffect(() => {
    if (searchParams.get("action") === "add" && canWriteAcademics) {
      setCreateOpen(true);
      router.replace("/assignments", { scroll: false });
    }
  }, [searchParams, canWriteAcademics, router]);

  const { data: batches } = useQuery({
    queryKey: ["batches"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Batch[] }>("/admin/batches");
      return res.data.items;
    },
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin", "assignments"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Assignment[] }>("/admin/assignments");
      return res.data.items;
    },
  });

  const form = useForm<z.infer<typeof assignmentSchema>>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: {
      title: "",
      subject: "Physics",
      batchId: "GLOBAL",
      dueDate: new Date().toISOString().slice(0, 10),
      maxScore: 100,
      description: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (vals: z.infer<typeof assignmentSchema>) =>
      apiClient.post("/admin/assignments", {
        title: vals.title,
        subject: vals.subject,
        batchId: vals.batchId === "GLOBAL" ? null : vals.batchId,
        dueDate: vals.dueDate,
        maxScore: vals.maxScore,
        description: vals.description || undefined,
      }),
    onSuccess: async () => {
      toast.success("Assignment created");
      await queryClient.invalidateQueries({ queryKey: ["admin", "assignments"] });
      form.reset();
      setCreateOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => apiClient.delete(`/admin/assignments/${id}`),
    onSuccess: async () => {
      toast.success("Assignment deleted");
      await queryClient.invalidateQueries({ queryKey: ["admin", "assignments"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const filtered = useMemo(() => {
    const items = data ?? [];
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter(
      (a) => a.title.toLowerCase().includes(q) || a.subject.toLowerCase().includes(q)
    );
  }, [data, search]);

  const paginatedRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
            Homework &amp; Assignments
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            Assign homework tasks, review student submissions, and publish scores with feedback.
          </p>
        </div>

        {canWriteAcademics && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Assignment
          </Button>
        )}
      </div>

      <div className="card-surface flex items-center justify-between p-4">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search assignment title or subject..."
            className="pl-10"
          />
        </div>
        <span className="text-xs text-gray-500 tabular-nums">{filtered.length} assignments</span>
      </div>

      {isError ? (
        <ErrorCard error={error} onRetry={() => void refetch()} />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="px-6 py-3.5">Assignment</th>
                  <th className="px-6 py-3.5">Subject / Batch</th>
                  <th className="px-6 py-3.5">Due Date</th>
                  <th className="px-6 py-3.5">Max Score</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="p-6">
                      <Skeleton className="h-40 w-full" />
                    </td>
                  </tr>
                ) : paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-14 text-center text-sm text-gray-400">
                      <ClipboardList className="mx-auto h-8 w-8 mb-2 opacity-40" />
                      No assignments posted yet.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((asg) => {
                    const batchLabel =
                      asg.batchId === null
                        ? "All Batches"
                        : asg.batchName || asg.batch?.name || "Assigned Batch";
                    return (
                      <tr key={asg.id} className="hover:bg-gray-50/70">
                        <td className="px-6 py-3.5">
                          <p className="font-semibold text-gray-900">{asg.title}</p>
                          {asg.description && (
                            <p className="mt-0.5 line-clamp-1 text-xs text-gray-500">
                              {asg.description}
                            </p>
                          )}
                        </td>
                        <td className="px-6 py-3.5 space-x-1.5">
                          <Badge variant="neutral">{asg.subject}</Badge>
                          <Badge variant="default">{batchLabel}</Badge>
                        </td>
                        <td className="px-6 py-3.5 text-gray-600 tabular-nums">
                          {formatDate(asg.dueDate)}
                        </td>
                        <td className="px-6 py-3.5 font-semibold text-gray-900 tabular-nums">
                          {asg.maxScore}
                        </td>
                        <td className="px-6 py-3.5 text-right space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSubmissionsTarget(asg)}
                          >
                            <CheckSquare className="h-3.5 w-3.5" />
                            Submissions{asg.submissionCount != null ? ` (${asg.submissionCount})` : ""}
                          </Button>
                          {canWriteAcademics && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-gray-400 hover:bg-rose-50 hover:text-rose-600"
                              onClick={() => deleteMutation.mutate(asg.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {filtered.length > 0 && (
            <TablePagination
              page={page}
              limit={PAGE_SIZE}
              total={filtered.length}
              onPageChange={setPage}
            />
          )}
        </div>
      )}

      <Sheet open={createOpen} onOpenChange={setCreateOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Create Homework Assignment</SheetTitle>
            <SheetDescription>Students can upload their solutions before the due date.</SheetDescription>
          </SheetHeader>
          <form
            onSubmit={form.handleSubmit((v) => createMutation.mutate(v))}
            className="flex flex-1 flex-col justify-between p-6"
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Title *</Label>
                <Input placeholder="NCERT Chapter 3 Problem Set" {...form.register("title")} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Subject *</Label>
                  <Select
                    value={form.watch("subject")}
                    onValueChange={(v) => form.setValue("subject", v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MATERIAL_SUBJECTS.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Target Batch</Label>
                  <Select
                    value={form.watch("batchId")}
                    onValueChange={(v) => form.setValue("batchId", v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="GLOBAL">All Batches</SelectItem>
                      {(batches ?? []).map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Due Date *</Label>
                  <Input type="date" {...form.register("dueDate")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Max Score *</Label>
                  <Input type="number" className="tabular-nums" {...form.register("maxScore")} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Instructions / Description</Label>
                <Textarea rows={4} {...form.register("description")} />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                Create Assignment
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      <SubmissionsDrawer
        assignment={submissionsTarget}
        open={Boolean(submissionsTarget)}
        onOpenChange={(o) => !o && setSubmissionsTarget(null)}
      />
    </div>
  );
}

export default function AssignmentsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[460px] rounded-2xl" />}>
      <AssignmentsPageContent />
    </Suspense>
  );
}
