"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, PlayCircle, ExternalLink, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatDateIST, formatDurationSeconds } from "@/lib/format";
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
import { ErrorCard } from "@/components/shared/error-card";
import { TablePagination } from "@/components/shared/table-pagination";
import { VideoFormDrawer } from "@/components/videos/video-form-drawer";
import { MATERIAL_SUBJECTS } from "@/hooks/use-materials";
import type { Batch, VideoLecture } from "@/types/api";

const PAGE_SIZE = 25;

function VideosPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { canWriteAcademics } = useApp();

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [batchFilter, setBatchFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<VideoLecture | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VideoLecture | null>(null);

  useEffect(() => {
    if (searchParams.get("action") === "add" && canWriteAcademics) {
      setEditing(null);
      setDrawerOpen(true);
      router.replace("/videos", { scroll: false });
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
    queryKey: ["admin", "videos", batchFilter, subjectFilter],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (batchFilter !== "ALL" && batchFilter !== "GLOBAL") params.batchId = batchFilter;
      if (subjectFilter !== "ALL") params.subject = subjectFilter;
      const res = await apiClient.get<{ items: VideoLecture[] }>("/admin/videos", { params });
      return res.data.items;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => apiClient.delete(`/admin/videos/${id}`),
    onSuccess: async () => {
      toast.success("Video lecture deleted");
      await queryClient.invalidateQueries({ queryKey: ["admin", "videos"] });
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const filtered = useMemo(() => {
    let items = data ?? [];
    if (batchFilter === "GLOBAL") items = items.filter((v) => v.batchId === null);
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        (v.topic || "").toLowerCase().includes(q) ||
        v.subject.toLowerCase().includes(q)
    );
  }, [data, batchFilter, search]);

  const paginatedRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
              Recorded Video Lectures
            </h1>
            {!isLoading && !isError && (
              <Badge variant="neutral" className="tabular-nums">
                {filtered.length} Videos
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-sm text-gray-500">
            Organize recorded lectures by subject and batch for on-demand student revision.
          </p>
        </div>

        {canWriteAcademics && (
          <Button
            onClick={() => {
              setEditing(null);
              setDrawerOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Video Lecture
          </Button>
        )}
      </div>

      <div className="card-surface flex flex-wrap items-center gap-3 p-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search lecture title or topic..."
            className="pl-10"
          />
        </div>

        <div className="w-full sm:w-48">
          <Select
            value={subjectFilter}
            onValueChange={(v) => {
              setSubjectFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All Subjects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Subjects</SelectItem>
              {MATERIAL_SUBJECTS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
              <SelectItem value="GLOBAL">Global (All Batches)</SelectItem>
              {(batches ?? []).map((b) => (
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
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="px-6 py-3.5">Lecture</th>
                  <th className="px-6 py-3.5">Subject / Batch</th>
                  <th className="px-6 py-3.5">Provider &amp; Duration</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={5} className="px-6 py-3.5">
                        <Skeleton className="h-12 w-full" />
                      </td>
                    </tr>
                  ))
                ) : paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-16 text-center text-sm text-gray-400">
                      No recorded video lectures found.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((vid) => {
                    const batchLabel =
                      vid.batchId === null
                        ? "All Batches"
                        : vid.batchName || vid.batch?.name || "Assigned Batch";
                    return (
                      <tr key={vid.id} className="hover:bg-gray-50/70">
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-3">
                            {vid.thumbnailUrl ? (
                              <img
                                src={vid.thumbnailUrl}
                                alt={vid.title}
                                className="h-11 w-16 shrink-0 rounded-lg object-cover bg-gray-100"
                              />
                            ) : (
                              <div className="flex h-11 w-16 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-primary-soft)] text-[var(--color-brand-primary)]">
                                <PlayCircle className="h-5 w-5" />
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-gray-900">{vid.title}</p>
                              <p className="text-xs text-gray-500">
                                {vid.topic || "General"} · {formatDateIST(vid.createdAt)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-3.5 space-y-1">
                          <div>
                            <Badge variant="neutral">{vid.subject}</Badge>
                          </div>
                          <div>
                            <Badge variant="default">{batchLabel}</Badge>
                          </div>
                        </td>
                        <td className="px-6 py-3.5">
                          <p className="text-xs font-semibold text-gray-800">{vid.videoProvider}</p>
                          <p className="text-xs text-gray-500 tabular-nums">
                            {formatDurationSeconds(vid.durationSeconds)}
                          </p>
                        </td>
                        <td className="px-6 py-3.5">
                          <Badge variant={vid.isPublished ? "success" : "warning"}>
                            {vid.isPublished ? "Published" : "Draft"}
                          </Badge>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button asChild variant="outline" size="sm">
                              <a href={vid.videoUrl} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-3.5 w-3.5" />
                                Watch
                              </a>
                            </Button>
                            {canWriteAcademics && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => {
                                    setEditing(vid);
                                    setDrawerOpen(true);
                                  }}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-gray-400 hover:bg-rose-50 hover:text-rose-600"
                                  onClick={() => setDeleteTarget(vid)}
                                >
                                  <Trash2 className="h-4 w-4" />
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

      <VideoFormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        batches={batches ?? []}
        video={editing}
      />

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Video Lecture</DialogTitle>
            <DialogDescription>
              Remove <strong className="text-gray-900">{deleteTarget?.title}</strong> from student view?
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            >
              Delete Video
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function VideosPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[460px] rounded-2xl" />}>
      <VideosPageContent />
    </Suspense>
  );
}
