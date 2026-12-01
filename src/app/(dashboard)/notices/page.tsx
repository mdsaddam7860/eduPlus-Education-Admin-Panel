"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { useApp } from "@/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
import type { Batch, Notice } from "@/types/api";

const noticeSchema = z.object({
  title: z.string().min(3, "Title required"),
  body: z.string().min(5, "Announcement body required"),
  category: z.string().min(2, "Category required"),
  priority: z.enum(["NORMAL", "URGENT"]),
  batchId: z.string(),
  sendPush: z.boolean(),
});

export default function NoticesPage() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { canWriteStudentsFees } = useApp();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Notice | null>(null);

  useEffect(() => {
    if (searchParams.get("action") === "add" && canWriteStudentsFees) {
      setEditing(null);
      setDrawerOpen(true);
    }
  }, [searchParams, canWriteStudentsFees]);

  const { data: notices, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["notices"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Notice[] }>("/admin/notices");
      return res.data.items;
    },
  });

  const { data: batches } = useQuery({
    queryKey: ["batches"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Batch[] }>("/admin/batches");
      return res.data.items;
    },
  });

  const form = useForm<z.infer<typeof noticeSchema>>({
    resolver: zodResolver(noticeSchema),
    defaultValues: {
      title: "",
      body: "",
      category: "Academic",
      priority: "NORMAL",
      batchId: "GLOBAL",
      sendPush: true,
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      title: "",
      body: "",
      category: "Academic",
      priority: "NORMAL",
      batchId: "GLOBAL",
      sendPush: true,
    });
    setDrawerOpen(true);
  };

  const openEdit = (n: Notice) => {
    setEditing(n);
    form.reset({
      title: n.title,
      body: n.body,
      category: n.category,
      priority: n.priority,
      batchId: n.batchId || "GLOBAL",
      sendPush: false,
    });
    setDrawerOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async (vals: z.infer<typeof noticeSchema>) => {
      const payload = {
        title: vals.title,
        body: vals.body,
        category: vals.category,
        priority: vals.priority,
        batchId: vals.batchId === "GLOBAL" ? null : vals.batchId,
        sendPush: vals.sendPush,
      };
      if (editing) {
        return apiClient.patch(`/admin/notices/${editing.id}`, payload);
      }
      return apiClient.post("/admin/notices", payload);
    },
    onSuccess: async () => {
      toast.success(editing ? "Notice updated" : "Notice published");
      await queryClient.invalidateQueries({ queryKey: ["notices"] });
      setDrawerOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => apiClient.delete(`/admin/notices/${id}`),
    onSuccess: async () => {
      toast.success("Notice deleted");
      await queryClient.invalidateQueries({ queryKey: ["notices"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const filtered = useMemo(() => {
    const items = notices ?? [];
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
    );
  }, [notices, search]);

  const pageSize = 25;
  const paginatedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
            Notices & Announcements
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            Broadcast institute-wide or batch-specific circulars with push notifications.
          </p>
        </div>

        {canWriteStudentsFees && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Publish Notice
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
            placeholder="Search announcements..."
            className="pl-10"
          />
        </div>
        <span className="text-xs text-gray-500 tabular-nums">{filtered.length} notices</span>
      </div>

      {isError ? (
        <ErrorCard error={error} onRetry={() => void refetch()} />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="divide-y divide-gray-100">
            {isLoading ? (
              <div className="p-6 space-y-3">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : paginatedRows.length === 0 ? (
              <div className="py-14 text-center text-sm text-gray-400">
                No notices published yet.
              </div>
            ) : (
              paginatedRows.map((notice) => {
                const targetBatch = notice.batchName || notice.batch?.name || "All Batches";
                return (
                  <div
                    key={notice.id}
                    className="flex flex-wrap items-start justify-between gap-4 px-6 py-4 hover:bg-gray-50/60"
                  >
                    <div className="max-w-3xl space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={notice.priority === "URGENT" ? "danger" : "neutral"}>
                          {notice.priority}
                        </Badge>
                        <Badge variant="default">{notice.category}</Badge>
                        <span className="text-xs font-medium text-gray-500">
                          Audience: {targetBatch}
                        </span>
                        <span className="text-xs text-gray-400 tabular-nums">
                          · {formatDate(notice.createdAt)}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-gray-900">
                        {notice.title}
                      </h3>
                      <p className="text-sm text-gray-600">{notice.body}</p>
                    </div>

                    {canWriteStudentsFees && (
                      <div className="flex items-center gap-1.5">
                        <Button variant="outline" size="sm" onClick={() => openEdit(notice)}>
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-rose-600 hover:bg-rose-50"
                          onClick={() => deleteMutation.mutate(notice.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
          <TablePagination
            page={page}
            limit={pageSize}
            total={filtered.length}
            onPageChange={setPage}
          />
        </div>
      )}

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{editing ? "Edit Notice" : "Publish Notice"}</SheetTitle>
            <SheetDescription>Deliver announcements to students and guardians.</SheetDescription>
          </SheetHeader>
          <form
            onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))}
            className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Headline *</Label>
                <Input placeholder="Holiday Notice: Diwali Break" {...form.register("title")} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Category *</Label>
                  <Input placeholder="Academic / Exam / Admin" {...form.register("category")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Priority</Label>
                  <Select
                    value={form.watch("priority")}
                    onValueChange={(v) => form.setValue("priority", v as "NORMAL" | "URGENT")}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NORMAL">Normal</SelectItem>
                      <SelectItem value="URGENT">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Target Audience</Label>
                <Select
                  value={form.watch("batchId")}
                  onValueChange={(v) => form.setValue("batchId", v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GLOBAL">All Batches (Institute-wide)</SelectItem>
                    {(batches ?? []).map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Message Body *</Label>
                <Textarea rows={5} {...form.register("body")} />
              </div>
              <div className="flex items-center justify-between rounded-xl bg-gray-50 p-3.5">
                <div>
                  <p className="text-xs font-semibold text-gray-900">Send Mobile Push Alert</p>
                  <p className="text-[11px] text-gray-500">Notify students immediately on their phones.</p>
                </div>
                <Switch
                  checked={form.watch("sendPush")}
                  onCheckedChange={(v) => form.setValue("sendPush", v)}
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2 border-t border-gray-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Saving..." : editing ? "Save Changes" : "Publish"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
