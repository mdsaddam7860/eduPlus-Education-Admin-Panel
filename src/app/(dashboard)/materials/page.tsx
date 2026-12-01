"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, FileText, ExternalLink, Trash2, BookOpen } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatDateIST, formatFileSize } from "@/lib/format";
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
import { UploadMaterialDrawer } from "@/components/materials/UploadMaterialDrawer";
import {
  MATERIAL_SUBJECTS,
  downloadAdminMaterial,
  useAdminMaterials,
  useDeleteMaterial,
} from "@/hooks/use-materials";
import MaterialsLoading from "./loading";
import type { Batch, StudyMaterial } from "@/types/api";

const PAGE_SIZE = 25;

function getSubjectVariant(subject: string): "default" | "success" | "warning" | "danger" | "neutral" {
  switch (subject.toLowerCase()) {
    case "physics":
      return "default";
    case "chemistry":
      return "warning";
    case "maths":
    case "mathematics":
      return "danger";
    case "biology":
    case "science":
      return "success";
    default:
      return "neutral";
  }
}

function MaterialsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { canWriteAcademics } = useApp();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [batchFilter, setBatchFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudyMaterial | null>(null);

  useEffect(() => {
    if (searchParams.get("upload") === "1" && canWriteAcademics) {
      setUploadOpen(true);
      router.replace("/materials", { scroll: false });
    }
  }, [searchParams, canWriteAcademics, router]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data: batches } = useQuery({
    queryKey: ["batches"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Batch[] }>("/admin/batches");
      return res.data.items;
    },
  });

  const apiFilters = useMemo(
    () => ({
      ...(batchFilter !== "ALL" && batchFilter !== "GLOBAL" ? { batchId: batchFilter } : {}),
      ...(subjectFilter !== "ALL" ? { subject: subjectFilter } : {}),
      ...(debouncedQ ? { q: debouncedQ } : {}),
    }),
    [batchFilter, subjectFilter, debouncedQ]
  );

  const { data, isLoading, isError, error, refetch } = useAdminMaterials(apiFilters);
  const deleteMutation = useDeleteMaterial();

  const filteredItems = useMemo(() => {
    const items = data ?? [];
    if (batchFilter === "GLOBAL") return items.filter((item) => item.batchId === null);
    return items;
  }, [data, batchFilter]);

  const paginatedRows = filteredItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleDownload = async (item: StudyMaterial) => {
    setDownloadingId(item.id);
    try {
      await downloadAdminMaterial(item.id, item.fileName);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Unable to open PDF material"));
    } finally {
      setDownloadingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.title}"`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to delete material"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
              Study Materials
            </h1>
            {!isLoading && !isError && (
              <Badge variant="neutral" className="tabular-nums">
                {filteredItems.length} PDF{filteredItems.length === 1 ? "" : "s"}
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-sm text-gray-500">
            Manage lecture notes, DPP sheets, and chapter booklets distributed to students.
          </p>
        </div>

        {canWriteAcademics && (
          <Button onClick={() => setUploadOpen(true)}>
            <Plus className="h-4 w-4" />
            Upload PDF
          </Button>
        )}
      </div>

      <div className="card-surface flex flex-wrap items-center gap-3 p-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by title or topic..."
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
              {MATERIAL_SUBJECTS.map((subj) => (
                <SelectItem key={subj} value={subj}>
                  {subj}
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
              <SelectItem value="GLOBAL">Global (All Students)</SelectItem>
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
        <ErrorCard error={error} title="Unable to load study materials" onRetry={() => void refetch()} />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="px-6 py-3.5">Document</th>
                  <th className="px-6 py-3.5">Subject</th>
                  <th className="px-6 py-3.5">Target Batch</th>
                  <th className="px-6 py-3.5">File Size</th>
                  <th className="px-6 py-3.5">Uploaded</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, idx) => (
                    <tr key={idx}>
                      <td colSpan={6} className="px-6 py-3.5">
                        <Skeleton className="h-10 w-full" />
                      </td>
                    </tr>
                  ))
                ) : paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-brand-primary-soft)] text-[var(--color-brand-primary)]">
                          <BookOpen className="h-6 w-6" />
                        </div>
                        <h3 className="mt-4 font-display text-base font-semibold text-gray-900">
                          No study materials found
                        </h3>
                        <p className="mt-1 text-xs text-gray-500">
                          Upload your first PDF note or assignment sheet for students.
                        </p>
                        {canWriteAcademics && (
                          <Button size="sm" className="mt-4" onClick={() => setUploadOpen(true)}>
                            <Plus className="h-4 w-4" />
                            Upload First PDF
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((item) => {
                    const targetBatchLabel =
                      item.batchId === null
                        ? "All Batches"
                        : item.batchName || item.batch?.name || "Assigned Batch";
                    const uploader = item.uploadedByName || item.uploadedBy?.name || "Admin";
                    const isOpening = downloadingId === item.id;

                    return (
                      <tr key={item.id} className="transition-colors hover:bg-gray-50/70">
                        <td className="px-6 py-3.5">
                          <div className="flex items-start gap-3">
                            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                              <FileText className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-gray-900">{item.title}</p>
                              <p className="mt-0.5 truncate text-xs text-gray-500">
                                {item.topic ? `${item.topic} · ` : ""}
                                <span className="font-mono-code text-[11px] text-gray-400">
                                  {item.fileName}
                                </span>
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-3.5">
                          <Badge variant={getSubjectVariant(item.subject)}>{item.subject}</Badge>
                        </td>
                        <td className="px-6 py-3.5">
                          <Badge variant="default">{targetBatchLabel}</Badge>
                        </td>
                        <td className="px-6 py-3.5 text-xs font-medium text-gray-700 tabular-nums">
                          {formatFileSize(item.fileSizeBytes)}
                        </td>
                        <td className="px-6 py-3.5">
                          <p className="text-xs font-medium text-gray-800">{uploader}</p>
                          <p className="text-xs text-gray-400 tabular-nums">
                            {formatDateIST(item.createdAt)}
                          </p>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isOpening}
                              onClick={() => void handleDownload(item)}
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              {isOpening ? "Opening..." : "Preview / Download"}
                            </Button>

                            {canWriteAcademics && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-gray-400 hover:bg-rose-50 hover:text-rose-600"
                                title="Delete Material"
                                onClick={() => setDeleteTarget(item)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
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

          {filteredItems.length > 0 && (
            <TablePagination
              page={page}
              limit={PAGE_SIZE}
              total={filteredItems.length}
              onPageChange={setPage}
            />
          )}
        </div>
      )}

      <UploadMaterialDrawer open={uploadOpen} onOpenChange={setUploadOpen} batches={batches ?? []} />

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Study Material</DialogTitle>
            <DialogDescription>
              Permanently remove <strong className="text-gray-900">{deleteTarget?.title}</strong>?
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => void handleConfirmDelete()}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete PDF"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function MaterialsPage() {
  return (
    <Suspense fallback={<MaterialsLoading />}>
      <MaterialsPageContent />
    </Suspense>
  );
}
