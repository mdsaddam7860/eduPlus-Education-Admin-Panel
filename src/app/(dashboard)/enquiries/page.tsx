"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, LayoutGrid, Table as TableIcon, Search, UserCheck, Phone } from "lucide-react";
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
import { ConvertEnquiryDrawer } from "@/components/enquiries/convert-enquiry-drawer";
import type { Batch, Enquiry, EnquiryStage } from "@/types/api";

const STAGES: Array<{ key: EnquiryStage; label: string; badgeVariant: "default" | "warning" | "success" | "danger" | "neutral" }> = [
  { key: "NEW_LEAD", label: "New Lead", badgeVariant: "default" },
  { key: "CONTACTED", label: "Contacted", badgeVariant: "warning" },
  { key: "DEMO_SCHEDULED", label: "Demo Scheduled", badgeVariant: "warning" },
  { key: "ENROLLED", label: "Enrolled", badgeVariant: "success" },
  { key: "DROPPED", label: "Dropped", badgeVariant: "danger" },
];

const enquirySchema = z.object({
  studentName: z.string().min(2, "Student name is required"),
  mobile: z.string().min(10, "Valid mobile required"),
  email: z.string().email().optional().or(z.literal("")),
  guardianName: z.string().optional(),
  courseInterest: z.string().min(2, "Course interest is required"),
  source: z.string().optional(),
  stage: z.enum(["NEW_LEAD", "CONTACTED", "DEMO_SCHEDULED", "ENROLLED", "DROPPED"]),
  followUpDate: z.string().optional(),
  notes: z.string().optional(),
});

type EnquiryFormValues = z.infer<typeof enquirySchema>;

export default function EnquiriesPage() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { canWriteStudentsFees } = useApp();

  const [view, setView] = useState<"kanban" | "table">("kanban");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Enquiry | null>(null);
  const [convertTarget, setConvertTarget] = useState<Enquiry | null>(null);

  useEffect(() => {
    if (searchParams.get("action") === "add" && canWriteStudentsFees) {
      setEditing(null);
      setDrawerOpen(true);
    }
  }, [searchParams, canWriteStudentsFees]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["enquiries"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Enquiry[] }>("/admin/enquiries");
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

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<EnquiryFormValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      studentName: "",
      mobile: "",
      email: "",
      guardianName: "",
      courseInterest: "",
      source: "Walk-in",
      stage: "NEW_LEAD",
      followUpDate: "",
      notes: "",
    },
  });

  const openCreate = () => {
    setEditing(null);
    reset({
      studentName: "",
      mobile: "",
      email: "",
      guardianName: "",
      courseInterest: "",
      source: "Walk-in",
      stage: "NEW_LEAD",
      followUpDate: "",
      notes: "",
    });
    setDrawerOpen(true);
  };

  const openEdit = (item: Enquiry) => {
    setEditing(item);
    reset({
      studentName: item.studentName,
      mobile: item.mobile,
      email: item.email || "",
      guardianName: item.guardianName || "",
      courseInterest: item.courseInterest,
      source: item.source || "",
      stage: item.stage,
      followUpDate: item.followUpDate ? item.followUpDate.slice(0, 10) : "",
      notes: item.notes || "",
    });
    setDrawerOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async (vals: EnquiryFormValues) => {
      const payload = {
        ...vals,
        email: vals.email || undefined,
        followUpDate: vals.followUpDate || undefined,
      };
      if (editing) {
        return apiClient.patch(`/admin/enquiries/${editing.id}`, payload);
      }
      return apiClient.post("/admin/enquiries", payload);
    },
    onSuccess: async () => {
      toast.success(editing ? "Enquiry updated" : "Enquiry lead logged");
      await queryClient.invalidateQueries({ queryKey: ["enquiries"] });
      setDrawerOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const stageMutation = useMutation({
    mutationFn: async ({ id, stage }: { id: string; stage: EnquiryStage }) => {
      return apiClient.patch(`/admin/enquiries/${id}`, { stage });
    },
    onSuccess: async () => {
      toast.success("Stage updated");
      await queryClient.invalidateQueries({ queryKey: ["enquiries"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const filtered = useMemo(() => {
    const items = data ?? [];
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter(
      (e) =>
        e.studentName.toLowerCase().includes(q) ||
        e.mobile.includes(q) ||
        e.courseInterest.toLowerCase().includes(q)
    );
  }, [data, search]);

  const pageSize = 25;
  const paginatedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
            Admissions & Enquiries
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            Track prospective student leads from first contact to enrollment.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setView("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                view === "kanban" ? "bg-gray-900 text-white" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setView("table")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                view === "table" ? "bg-gray-900 text-white" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" />
              Table
            </button>
          </div>

          {canWriteStudentsFees && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Lead
            </Button>
          )}
        </div>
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
            placeholder="Filter leads by name, mobile, or course..."
            className="pl-10"
          />
        </div>
        <span className="text-xs text-gray-500 tabular-nums">{filtered.length} total leads</span>
      </div>

      {isError ? (
        <ErrorCard error={error} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-[420px] rounded-2xl" />
          ))}
        </div>
      ) : view === "kanban" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-5">
          {STAGES.map((stage) => {
            const stageItems = filtered.filter((e) => e.stage === stage.key);
            return (
              <div key={stage.key} className="flex flex-col rounded-2xl bg-gray-100/75 p-3">
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-gray-800">{stage.label}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-gray-600 tabular-nums shadow-2xs">
                    {stageItems.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {stageItems.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-gray-200 py-8 text-center text-[11px] text-gray-400">
                      No leads
                    </div>
                  ) : (
                    stageItems.map((lead) => (
                      <div key={lead.id} className="card-surface p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => canWriteStudentsFees && openEdit(lead)}
                            className="text-left text-sm font-semibold text-gray-900 hover:text-[var(--color-brand-primary)] cursor-pointer"
                          >
                            {lead.studentName}
                          </button>
                        </div>
                        <p className="text-xs font-medium text-[var(--color-brand-primary)]">
                          {lead.courseInterest}
                        </p>
                        <p className="flex items-center gap-1.5 text-xs text-gray-500 tabular-nums">
                          <Phone className="h-3 w-3" />
                          {lead.mobile}
                        </p>
                        {lead.followUpDate && (
                          <p className="text-[11px] text-gray-400 tabular-nums">
                            Follow-up: {formatDate(lead.followUpDate)}
                          </p>
                        )}

                        {canWriteStudentsFees && lead.stage !== "ENROLLED" && (
                          <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-2">
                            <Select
                              value={lead.stage}
                              onValueChange={(v) =>
                                stageMutation.mutate({ id: lead.id, stage: v as EnquiryStage })
                              }
                            >
                              <SelectTrigger className="h-7 px-2 text-[11px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {STAGES.filter((s) => s.key !== "ENROLLED").map((s) => (
                                  <SelectItem key={s.key} value={s.key}>
                                    {s.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>

                            <Button
                              size="sm"
                              variant="dark"
                              className="h-7 px-2.5 text-[11px]"
                              onClick={() => setConvertTarget(lead)}
                            >
                              Convert
                            </Button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="px-6 py-3">Lead Name</th>
                  <th className="px-6 py-3">Mobile</th>
                  <th className="px-6 py-3">Course Interest</th>
                  <th className="px-6 py-3">Stage</th>
                  <th className="px-6 py-3">Follow-Up</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {paginatedRows.map((lead) => {
                  const stg = STAGES.find((s) => s.key === lead.stage);
                  return (
                    <tr key={lead.id} className="hover:bg-gray-50/70">
                      <td className="px-6 py-3.5 font-medium text-gray-900">{lead.studentName}</td>
                      <td className="px-6 py-3.5 text-gray-600 tabular-nums">{lead.mobile}</td>
                      <td className="px-6 py-3.5 text-gray-700">{lead.courseInterest}</td>
                      <td className="px-6 py-3.5">
                        <Badge variant={stg?.badgeVariant || "neutral"}>{stg?.label}</Badge>
                      </td>
                      <td className="px-6 py-3.5 text-gray-500 tabular-nums">
                        {formatDate(lead.followUpDate)}
                      </td>
                      <td className="px-6 py-3.5 text-right space-x-2">
                        {canWriteStudentsFees && (
                          <>
                            <Button variant="outline" size="sm" onClick={() => openEdit(lead)}>
                              Edit
                            </Button>
                            {lead.stage !== "ENROLLED" && (
                              <Button
                                variant="dark"
                                size="sm"
                                onClick={() => setConvertTarget(lead)}
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                Convert
                              </Button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={page}
            limit={pageSize}
            total={filtered.length}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Add / Edit Enquiry Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{editing ? "Edit Enquiry Lead" : "Log New Enquiry Lead"}</SheetTitle>
            <SheetDescription>Capture prospective student details and follow-up date.</SheetDescription>
          </SheetHeader>
          <form
            onSubmit={handleSubmit((v) => saveMutation.mutate(v))}
            className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Student Name *</Label>
                <Input {...register("studentName")} />
                {errors.studentName && (
                  <p className="text-xs text-rose-600">{errors.studentName.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Mobile Number *</Label>
                  <Input className="tabular-nums" {...register("mobile")} />
                  {errors.mobile && <p className="text-xs text-rose-600">{errors.mobile.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Guardian Name</Label>
                  <Input {...register("guardianName")} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Course / Target Exam *</Label>
                <Input placeholder="JEE Advanced 2027" {...register("courseInterest")} />
                {errors.courseInterest && (
                  <p className="text-xs text-rose-600">{errors.courseInterest.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Pipeline Stage</Label>
                  <Select
                    value={watch("stage")}
                    onValueChange={(v) => setValue("stage", v as EnquiryStage)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STAGES.map((s) => (
                        <SelectItem key={s.key} value={s.key}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Follow-Up Date</Label>
                  <Input type="date" {...register("followUpDate")} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Lead Source</Label>
                <Input placeholder="Walk-in, Referral, Website..." {...register("source")} />
              </div>

              <div className="space-y-1.5">
                <Label>Counsellor Notes</Label>
                <Textarea rows={3} {...register("notes")} />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-gray-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Saving..." : "Save Lead"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      <ConvertEnquiryDrawer
        enquiry={convertTarget}
        batches={batches ?? []}
        open={Boolean(convertTarget)}
        onOpenChange={(o) => !o && setConvertTarget(null)}
      />
    </div>
  );
}
