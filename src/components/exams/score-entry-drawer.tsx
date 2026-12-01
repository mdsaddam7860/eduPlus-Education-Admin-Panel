"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import type { Exam, ExamSectionResult, PaginatedResponse, StudentListItem } from "@/types/api";

interface StudentScoreDraft {
  score: string;
  sections: ExamSectionResult[];
}

export function ScoreEntryDrawer({
  exam,
  open,
  onOpenChange,
}: {
  exam: Exam | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [publishNow, setPublishNow] = useState(true);
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, StudentScoreDraft>>({});

  const { data: students, isLoading } = useQuery({
    queryKey: ["students-for-exam", exam?.batchId],
    queryFn: async () => {
      const res = await apiClient.get<PaginatedResponse<StudentListItem>>("/admin/students", {
        params: { batchId: exam?.batchId, limit: 200 },
      });
      return res.data.items;
    },
    enabled: open && Boolean(exam?.batchId),
  });

  useEffect(() => {
    if (exam) {
      setPublishNow(true);
      setExpandedStudentId(null);
      setDrafts({});
    }
  }, [exam, open]);

  const updateScore = (studentId: string, val: string) => {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: {
        score: val,
        sections: prev[studentId]?.sections ?? [],
      },
    }));
  };

  const addSection = (studentId: string) => {
    setDrafts((prev) => {
      const existing = prev[studentId] ?? { score: "", sections: [] };
      return {
        ...prev,
        [studentId]: {
          ...existing,
          sections: [
            ...existing.sections,
            { subject: "Physics", score: 0, maxScore: 100, correct: 0, incorrect: 0, unattempted: 0 },
          ],
        },
      };
    });
  };

  const updateSectionField = (
    studentId: string,
    idx: number,
    field: keyof ExamSectionResult,
    value: string | number
  ) => {
    setDrafts((prev) => {
      const existing = prev[studentId];
      if (!existing) return prev;
      const updated = existing.sections.map((sec, i) =>
        i === idx ? { ...sec, [field]: value } : sec
      );
      const summed = updated.reduce((acc, s) => acc + (Number(s.score) || 0), 0);
      return {
        ...prev,
        [studentId]: {
          score: String(summed),
          sections: updated,
        },
      };
    });
  };

  const removeSection = (studentId: string, idx: number) => {
    setDrafts((prev) => {
      const existing = prev[studentId];
      if (!existing) return prev;
      return {
        ...prev,
        [studentId]: {
          ...existing,
          sections: existing.sections.filter((_, i) => i !== idx),
        },
      };
    });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!exam) throw new Error("No exam selected");
      const entries = (students ?? [])
        .map((st) => {
          const d = drafts[st.id];
          if (!d || d.score === "") return null;
          return {
            studentId: st.id,
            score: Number(d.score),
            ...(d.sections.length > 0 ? { sections: d.sections } : {}),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (entries.length === 0) {
        throw new Error("Enter at least one student score before submitting.");
      }

      const res = await apiClient.post<{ processed: number; published: boolean }>(
        `/admin/exams/${exam.id}/scores`,
        {
          publish: publishNow,
          scores: entries,
        }
      );
      return res.data;
    },
    onSuccess: async (res) => {
      toast.success(
        `Processed ${res.processed} scores${res.published ? " & published ranks" : " (saved draft)"}`
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["exams"] }),
        queryClient.invalidateQueries({ queryKey: ["student-360"] }),
      ]);
      onOpenChange(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-[600px]">
        <SheetHeader>
          <SheetTitle>Bulk Exam Score Entry</SheetTitle>
          <SheetDescription>
            {exam ? `${exam.title} · Max Score: ${exam.maxScore}` : ""}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col justify-between overflow-y-auto p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-2xl bg-[#F9FAFB] p-3.5">
              <div>
                <p className="text-xs font-semibold text-gray-900">Publish Results Immediately</p>
                <p className="text-[11px] text-gray-500">
                  Computes batch ranks, percentages, and auto-badges in the Student App.
                </p>
              </div>
              <Switch checked={publishNow} onCheckedChange={setPublishNow} />
            </div>

            {isLoading ? (
              <p className="py-10 text-center text-xs text-gray-400">Loading batch roster...</p>
            ) : (
              <div className="space-y-2.5">
                {(students ?? []).map((st) => {
                  const d = drafts[st.id] ?? { score: "", sections: [] };
                  const isExpanded = expandedStudentId === st.id;
                  return (
                    <div key={st.id} className="rounded-2xl border border-gray-100 bg-white p-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{st.name}</p>
                          <p className="font-mono-code text-xs text-gray-500 tabular-nums">
                            {st.rollNo}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setExpandedStudentId(isExpanded ? null : st.id)
                            }
                          >
                            Sections ({d.sections.length})
                          </Button>
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number"
                              min={0}
                              max={exam?.maxScore}
                              placeholder="Score"
                              value={d.score}
                              onChange={(e) => updateScore(st.id, e.target.value)}
                              className="h-9 w-24 text-right tabular-nums"
                            />
                            <span className="text-xs text-gray-400 tabular-nums">
                              / {exam?.maxScore}
                            </span>
                          </div>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 space-y-2 border-t border-gray-100 pt-3">
                          {d.sections.map((sec, idx) => (
                            <div
                              key={idx}
                              className="grid grid-cols-12 items-center gap-2 rounded-xl bg-gray-50 p-2 text-xs"
                            >
                              <Input
                                value={sec.subject}
                                onChange={(e) =>
                                  updateSectionField(st.id, idx, "subject", e.target.value)
                                }
                                placeholder="Subject"
                                className="col-span-4 h-8 text-xs"
                              />
                              <Input
                                type="number"
                                value={sec.score}
                                onChange={(e) =>
                                  updateSectionField(st.id, idx, "score", Number(e.target.value))
                                }
                                placeholder="Score"
                                className="col-span-2 h-8 text-xs tabular-nums"
                              />
                              <Input
                                type="number"
                                value={sec.maxScore}
                                onChange={(e) =>
                                  updateSectionField(st.id, idx, "maxScore", Number(e.target.value))
                                }
                                placeholder="Max"
                                className="col-span-2 h-8 text-xs tabular-nums"
                              />
                              <Input
                                type="number"
                                value={sec.correct}
                                onChange={(e) =>
                                  updateSectionField(st.id, idx, "correct", Number(e.target.value))
                                }
                                placeholder="Right"
                                className="col-span-2 h-8 text-xs tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() => removeSection(st.id, idx)}
                                className="col-span-2 flex justify-center text-rose-500 hover:text-rose-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => addSection(st.id)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add Subject Section
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-6 flex justify-end gap-2 border-t border-gray-100 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              <CheckCircle2 className="h-4 w-4" />
              {saveMutation.isPending ? "Submitting..." : "Save Scores"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
