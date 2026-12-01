"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Award, CheckCircle2, ClipboardEdit, Search } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { useApp } from "@/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { ModuleDisabledBanner } from "@/components/shared/module-disabled-banner";
import { TablePagination } from "@/components/shared/table-pagination";
import { ScoreEntryDrawer } from "@/components/exams/score-entry-drawer";
import type { Badge as BadgeModel, BadgeIcon, Batch, Exam, PaginatedResponse, StudentListItem } from "@/types/api";

const examSchema = z.object({
  batchId: z.string().min(1, "Select batch"),
  title: z.string().min(2, "Exam title required"),
  subject: z.string().min(2, "Subject required"),
  date: z.string().min(1, "Date required"),
  maxScore: z.coerce.number().min(1, "Max score must be > 0"),
});

const badgeSchema = z.object({
  code: z.string().min(2, "Unique badge code required"),
  title: z.string().min(2, "Title required"),
  description: z.string().min(4, "Description required"),
  icon: z.enum(["sun", "flame", "trophy", "rocket", "medal"]),
});

export default function ExamsPage() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { canWriteAcademics, config } = useApp();

  const [batchFilter, setBatchFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [createExamOpen, setCreateExamOpen] = useState(false);
  const [scoreTarget, setScoreTarget] = useState<Exam | null>(null);

  const [createBadgeOpen, setCreateBadgeOpen] = useState(false);
  const [awardDrawerOpen, setAwardDrawerOpen] = useState(false);
  const [awardBadgeId, setAwardBadgeId] = useState("");
  const [awardStudentId, setAwardStudentId] = useState("");

  useEffect(() => {
    if (searchParams.get("action") === "add" && canWriteAcademics) {
      setCreateExamOpen(true);
    }
  }, [searchParams, canWriteAcademics]);

  const { data: batches } = useQuery({
    queryKey: ["batches"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Batch[] }>("/admin/batches");
      return res.data.items;
    },
  });

  const { data: exams, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["exams", batchFilter],
    queryFn: async () => {
      const res = await apiClient.get<{ items: Exam[] }>("/admin/exams", {
        params: batchFilter !== "ALL" ? { batchId: batchFilter } : undefined,
      });
      return res.data.items;
    },
  });

  const { data: badges } = useQuery({
    queryKey: ["badges"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: BadgeModel[] }>("/admin/badges");
      return res.data.items;
    },
  });

  const { data: studentsList } = useQuery({
    queryKey: ["students-all-for-award"],
    queryFn: async () => {
      const res = await apiClient.get<PaginatedResponse<StudentListItem>>("/admin/students", {
        params: { limit: 200 },
      });
      return res.data.items;
    },
    enabled: awardDrawerOpen,
  });

  const examForm = useForm<z.infer<typeof examSchema>>({
    resolver: zodResolver(examSchema),
    defaultValues: {
      batchId: "",
      title: "",
      subject: "Full Syllabus",
      date: new Date().toISOString().slice(0, 10),
      maxScore: 300,
    },
  });

  const badgeForm = useForm<z.infer<typeof badgeSchema>>({
    resolver: zodResolver(badgeSchema),
    defaultValues: { code: "", title: "", description: "", icon: "trophy" },
  });

  const createExamMutation = useMutation({
    mutationFn: async (vals: z.infer<typeof examSchema>) =>
      apiClient.post("/admin/exams", { ...vals, isPublished: false }),
    onSuccess: async () => {
      toast.success("Exam created as Draft");
      await queryClient.invalidateQueries({ queryKey: ["exams"] });
      examForm.reset();
      setCreateExamOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const publishExamMutation = useMutation({
    mutationFn: async (examId: string) =>
      apiClient.patch(`/admin/exams/${examId}`, { isPublished: true }),
    onSuccess: async () => {
      toast.success("Exam published to Student App");
      await queryClient.invalidateQueries({ queryKey: ["exams"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const createBadgeMutation = useMutation({
    mutationFn: async (vals: z.infer<typeof badgeSchema>) =>
      apiClient.post("/admin/badges", vals),
    onSuccess: async () => {
      toast.success("Badge created");
      await queryClient.invalidateQueries({ queryKey: ["badges"] });
      badgeForm.reset();
      setCreateBadgeOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const awardBadgeMutation = useMutation({
    mutationFn: async () => {
      if (!awardBadgeId || !awardStudentId) throw new Error("Select both student and badge");
      return apiClient.post("/admin/badges/award", {
        studentId: awardStudentId,
        badgeId: awardBadgeId,
      });
    },
    onSuccess: async () => {
      toast.success("Badge awarded to student");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["badges"] }),
        queryClient.invalidateQueries({ queryKey: ["student-360"] }),
      ]);
      setAwardDrawerOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const filteredExams = useMemo(() => {
    const items = exams ?? [];
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter(
      (ex) => ex.title.toLowerCase().includes(q) || ex.subject.toLowerCase().includes(q)
    );
  }, [exams, search]);

  const pageSize = 25;
  const paginatedExams = filteredExams.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
            Exams & Gamified Badges
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            Create assessments, enter section-wise marks, publish ranks, and award student milestones.
          </p>
        </div>

        {canWriteAcademics && (
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              onClick={() => {
                setAwardBadgeId(badges?.[0]?.id || "");
                setAwardDrawerOpen(true);
              }}
            >
              <Award className="h-4 w-4" />
              Award Badge
            </Button>
            <Button
              onClick={() => {
                examForm.setValue("batchId", batches?.[0]?.id || "");
                setCreateExamOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Exam
            </Button>
          </div>
        )}
      </div>

      <Tabs defaultValue="exams">
        <TabsList>
          <TabsTrigger value="exams">Exams & Results ({filteredExams.length})</TabsTrigger>
          <TabsTrigger value="badges">Badges ({(badges ?? []).length})</TabsTrigger>
        </TabsList>

        <TabsContent value="exams" className="space-y-4">
          <ModuleDisabledBanner
            moduleName="Online Exams"
            enabled={config.modules.onlineExamsEnabled}
          />

          <div className="card-surface flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search exam title or subject..."
                className="pl-10"
              />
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
                      <th className="px-6 py-3">Exam Title</th>
                      <th className="px-6 py-3">Batch</th>
                      <th className="px-6 py-3">Date</th>
                      <th className="px-6 py-3">Max Score</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm">
                    {isLoading ? (
                      <tr>
                        <td colSpan={6} className="p-6">
                          <Skeleton className="h-36 w-full" />
                        </td>
                      </tr>
                    ) : paginatedExams.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-xs text-gray-400">
                          No exams created yet.
                        </td>
                      </tr>
                    ) : (
                      paginatedExams.map((ex) => (
                        <tr key={ex.id} className="hover:bg-gray-50/70">
                          <td className="px-6 py-3.5">
                            <p className="font-semibold text-gray-900">{ex.title}</p>
                            <p className="text-xs text-gray-500">{ex.subject}</p>
                          </td>
                          <td className="px-6 py-3.5 text-gray-700">
                            {ex.batchName || ex.batch?.name || "—"}
                          </td>
                          <td className="px-6 py-3.5 text-gray-600 tabular-nums">
                            {formatDate(ex.date)}
                          </td>
                          <td className="px-6 py-3.5 font-semibold text-gray-900 tabular-nums">
                            {ex.maxScore}
                          </td>
                          <td className="px-6 py-3.5">
                            <Badge variant={ex.isPublished ? "success" : "warning"}>
                              {ex.isPublished ? "Published" : "Draft"}
                            </Badge>
                          </td>
                          <td className="px-6 py-3.5 text-right space-x-2">
                            {canWriteAcademics && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setScoreTarget(ex)}
                                >
                                  <ClipboardEdit className="h-3.5 w-3.5" />
                                  Enter Scores
                                </Button>
                                {!ex.isPublished && (
                                  <Button
                                    variant="dark"
                                    size="sm"
                                    onClick={() => publishExamMutation.mutate(ex.id)}
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Publish
                                  </Button>
                                )}
                              </>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <TablePagination
                page={page}
                limit={pageSize}
                total={filteredExams.length}
                onPageChange={setPage}
              />
            </div>
          )}
        </TabsContent>

        <TabsContent value="badges" className="space-y-4">
          <ModuleDisabledBanner
            moduleName="Gamified Progress & Badges"
            enabled={config.modules.gamifiedBadgesEnabled}
          />

          <div className="flex justify-end">
            {canWriteAcademics && (
              <Button variant="outline" size="sm" onClick={() => setCreateBadgeOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                New Badge Definition
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(badges ?? []).map((b) => (
              <div key={b.id} className="card-surface flex items-start justify-between p-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code rounded-md bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600">
                      {b.code}
                    </span>
                    <Badge variant="default">{b.icon}</Badge>
                  </div>
                  <h3 className="pt-1 font-display text-base font-semibold text-gray-900">
                    {b.title}
                  </h3>
                  <p className="text-xs text-gray-500">{b.description}</p>
                </div>
                {canWriteAcademics && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setAwardBadgeId(b.id);
                      setAwardDrawerOpen(true);
                    }}
                  >
                    Award
                  </Button>
                )}
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Create Exam Drawer */}
      <Sheet open={createExamOpen} onOpenChange={setCreateExamOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Create Exam</SheetTitle>
            <SheetDescription>Exams start in Draft mode until scores are published.</SheetDescription>
          </SheetHeader>
          <form
            onSubmit={examForm.handleSubmit((v) => createExamMutation.mutate(v))}
            className="flex flex-1 flex-col justify-between p-6"
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Batch *</Label>
                <Select
                  value={examForm.watch("batchId")}
                  onValueChange={(v) => examForm.setValue("batchId", v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose batch" />
                  </SelectTrigger>
                  <SelectContent>
                    {(batches ?? []).map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Exam Title *</Label>
                <Input placeholder="All-India Mock Test #04" {...examForm.register("title")} />
              </div>
              <div className="space-y-1.5">
                <Label>Subject *</Label>
                <Input placeholder="Physics / Full Syllabus" {...examForm.register("subject")} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Exam Date *</Label>
                  <Input type="date" {...examForm.register("date")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Maximum Score *</Label>
                  <Input type="number" className="tabular-nums" {...examForm.register("maxScore")} />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setCreateExamOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createExamMutation.isPending}>
                Create Exam
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Create Badge Drawer */}
      <Sheet open={createBadgeOpen} onOpenChange={setCreateBadgeOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Create Achievement Badge</SheetTitle>
            <SheetDescription>Define a new milestone badge for students.</SheetDescription>
          </SheetHeader>
          <form
            onSubmit={badgeForm.handleSubmit((v) => createBadgeMutation.mutate(v))}
            className="flex flex-1 flex-col justify-between p-6"
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Code *</Label>
                <Input placeholder="TOP_SCORER" className="font-mono-code" {...badgeForm.register("code")} />
              </div>
              <div className="space-y-1.5">
                <Label>Badge Title *</Label>
                <Input placeholder="Top 1% Ranker" {...badgeForm.register("title")} />
              </div>
              <div className="space-y-1.5">
                <Label>Description *</Label>
                <Input placeholder="Ranked #1 in a batch mock test" {...badgeForm.register("description")} />
              </div>
              <div className="space-y-1.5">
                <Label>Icon</Label>
                <Select
                  value={badgeForm.watch("icon")}
                  onValueChange={(v) => badgeForm.setValue("icon", v as BadgeIcon)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="trophy">Trophy</SelectItem>
                    <SelectItem value="medal">Medal</SelectItem>
                    <SelectItem value="flame">Flame</SelectItem>
                    <SelectItem value="rocket">Rocket</SelectItem>
                    <SelectItem value="sun">Sun</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setCreateBadgeOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createBadgeMutation.isPending}>
                Save Badge
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Award Badge Drawer */}
      <Sheet open={awardDrawerOpen} onOpenChange={setAwardDrawerOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Award Badge to Student</SheetTitle>
            <SheetDescription>Manually grant an achievement badge to a student profile.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col justify-between p-6">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Select Badge</Label>
                <Select value={awardBadgeId} onValueChange={setAwardBadgeId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose badge" />
                  </SelectTrigger>
                  <SelectContent>
                    {(badges ?? []).map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.title} ({b.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Select Student</Label>
                <Select value={awardStudentId} onValueChange={setAwardStudentId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose student" />
                  </SelectTrigger>
                  <SelectContent>
                    {(studentsList ?? []).map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} ({s.rollNo})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
              <Button variant="outline" onClick={() => setAwardDrawerOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={awardBadgeMutation.isPending || !awardBadgeId || !awardStudentId}
                onClick={() => awardBadgeMutation.mutate()}
              >
                <Award className="h-4 w-4" />
                Award Badge
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <ScoreEntryDrawer
        exam={scoreTarget}
        open={Boolean(scoreTarget)}
        onOpenChange={(o) => !o && setScoreTarget(null)}
      />
    </div>
  );
}
