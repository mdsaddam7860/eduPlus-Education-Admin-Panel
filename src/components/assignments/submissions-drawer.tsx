"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, CheckCircle2 } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatDateIST } from "@/lib/format";
import { useApp } from "@/providers/app-providers";
import type { Assignment, AssignmentSubmission } from "@/types/api";

export function SubmissionsDrawer({
  assignment,
  open,
  onOpenChange,
}: {
  assignment: Assignment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const { canWriteAcademics } = useApp();
  const [grades, setGrades] = useState<Record<string, { score: string; feedback: string }>>({});

  const { data: submissions, isLoading } = useQuery({
    queryKey: ["admin", "assignment-submissions", assignment?.id],
    queryFn: async () => {
      const res = await apiClient.get<{ items: AssignmentSubmission[] }>(
        `/admin/assignments/${assignment?.id}/submissions`
      );
      return res.data.items;
    },
    enabled: open && Boolean(assignment?.id),
  });

  const gradeMutation = useMutation({
    mutationFn: async ({
      submissionId,
      score,
      feedback,
    }: {
      submissionId: string;
      score: number;
      feedback: string;
    }) =>
      apiClient.patch(`/admin/assignments/submissions/${submissionId}`, {
        score,
        feedback: feedback.trim() || undefined,
      }),
    onSuccess: async () => {
      toast.success("Grade & feedback saved");
      await queryClient.invalidateQueries({
        queryKey: ["admin", "assignment-submissions", assignment?.id],
      });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-[580px]">
        <SheetHeader>
          <SheetTitle>Student Submissions</SheetTitle>
          <SheetDescription>
            {assignment ? `${assignment.title} · Max Score: ${assignment.maxScore}` : ""}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {isLoading ? (
            [1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)
          ) : (submissions ?? []).length === 0 ? (
            <div className="py-16 text-center text-sm text-gray-400">
              No student submissions received yet.
            </div>
          ) : (
            (submissions ?? []).map((sub) => {
              const stName = sub.studentName || sub.student?.name || "Student";
              const stRoll = sub.rollNo || sub.student?.rollNo || "";
              const fileLink = sub.submissionUrl || sub.attachmentUrl;
              const draft = grades[sub.id] ?? {
                score: sub.score != null ? String(sub.score) : "",
                feedback: sub.feedback || "",
              };

              return (
                <div key={sub.id} className="rounded-2xl border border-gray-100 bg-[#F9FAFB] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{stName}</p>
                      <p className="font-mono-code text-xs text-gray-500 tabular-nums">
                        {stRoll} · Submitted {formatDateIST(sub.submittedAt)}
                      </p>
                    </div>
                    <Badge variant={sub.score != null ? "success" : "warning"}>
                      {sub.score != null ? `Graded: ${sub.score}/${assignment?.maxScore}` : "Pending"}
                    </Badge>
                  </div>

                  {sub.notes && <p className="text-xs text-gray-600">{sub.notes}</p>}

                  {fileLink && (
                    <Button asChild variant="outline" size="sm">
                      <a href={fileLink} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3.5 w-3.5" />
                        View Attached Submission
                      </a>
                    </Button>
                  )}

                  {canWriteAcademics && (
                    <div className="grid grid-cols-12 items-center gap-2 border-t border-gray-200/70 pt-3">
                      <Input
                        type="number"
                        min={0}
                        max={assignment?.maxScore}
                        placeholder="Score"
                        value={draft.score}
                        onChange={(e) =>
                          setGrades((prev) => ({
                            ...prev,
                            [sub.id]: { ...draft, score: e.target.value },
                          }))
                        }
                        className="col-span-3 h-9 text-xs tabular-nums"
                      />
                      <Input
                        placeholder="Faculty feedback..."
                        value={draft.feedback}
                        onChange={(e) =>
                          setGrades((prev) => ({
                            ...prev,
                            [sub.id]: { ...draft, feedback: e.target.value },
                          }))
                        }
                        className="col-span-6 h-9 text-xs"
                      />
                      <Button
                        size="sm"
                        className="col-span-3 h-9"
                        disabled={draft.score === "" || gradeMutation.isPending}
                        onClick={() =>
                          gradeMutation.mutate({
                            submissionId: sub.id,
                            score: Number(draft.score),
                            feedback: draft.feedback,
                          })
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Grade
                      </Button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
