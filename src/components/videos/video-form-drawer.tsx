"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { MATERIAL_SUBJECTS } from "@/hooks/use-materials";
import type { Batch, VideoLecture, VideoProvider } from "@/types/api";

const videoSchema = z.object({
  title: z.string().trim().min(2, "Lecture title required"),
  subject: z.string().trim().min(2, "Subject required"),
  topic: z.string().trim().optional(),
  batchId: z.string().min(1),
  videoProvider: z.enum(["YOUTUBE", "VIMEO", "S3", "CUSTOM"]),
  videoUrl: z.string().url("Enter a valid video URL"),
  thumbnailUrl: z.string().url("Enter a valid image URL").optional().or(z.literal("")),
  durationMinutes: z.coerce.number().min(0).optional(),
  isPublished: z.boolean(),
  notifyStudents: z.boolean(),
});

type VideoFormValues = z.infer<typeof videoSchema>;

export function VideoFormDrawer({
  open,
  onOpenChange,
  batches,
  video,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batches: Batch[];
  video?: VideoLecture | null;
}) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(video);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<VideoFormValues>({
    resolver: zodResolver(videoSchema),
    defaultValues: {
      title: "",
      subject: "Physics",
      topic: "",
      batchId: "GLOBAL",
      videoProvider: "YOUTUBE",
      videoUrl: "",
      thumbnailUrl: "",
      durationMinutes: 45,
      isPublished: true,
      notifyStudents: false,
    },
  });

  useEffect(() => {
    if (video) {
      reset({
        title: video.title,
        subject: video.subject,
        topic: video.topic || "",
        batchId: video.batchId || "GLOBAL",
        videoProvider: video.videoProvider,
        videoUrl: video.videoUrl,
        thumbnailUrl: video.thumbnailUrl || "",
        durationMinutes: video.durationSeconds ? Math.round(video.durationSeconds / 60) : 0,
        isPublished: video.isPublished,
        notifyStudents: false,
      });
    } else {
      reset({
        title: "",
        subject: "Physics",
        topic: "",
        batchId: "GLOBAL",
        videoProvider: "YOUTUBE",
        videoUrl: "",
        thumbnailUrl: "",
        durationMinutes: 45,
        isPublished: true,
        notifyStudents: false,
      });
    }
  }, [video, open, reset]);

  const mutation = useMutation({
    mutationFn: async (vals: VideoFormValues) => {
      const payload = {
        batchId: vals.batchId === "GLOBAL" ? null : vals.batchId,
        subject: vals.subject,
        topic: vals.topic || null,
        title: vals.title,
        videoProvider: vals.videoProvider,
        videoUrl: vals.videoUrl.trim(),
        thumbnailUrl: vals.thumbnailUrl?.trim() || null,
        durationSeconds: vals.durationMinutes ? Math.round(vals.durationMinutes * 60) : null,
        isPublished: vals.isPublished,
        notifyStudents: vals.notifyStudents,
      };
      if (isEdit && video) {
        return apiClient.patch(`/admin/videos/${video.id}`, payload);
      }
      return apiClient.post("/admin/videos", payload);
    },
    onSuccess: async () => {
      toast.success(isEdit ? "Video lecture updated" : "Video lecture published");
      await queryClient.invalidateQueries({ queryKey: ["admin", "videos"] });
      onOpenChange(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{isEdit ? "Edit Video Lecture" : "Add Recorded Video Lecture"}</SheetTitle>
          <SheetDescription>
            Embed YouTube, Vimeo, S3, or custom HLS/MP4 lectures for student revision.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={handleSubmit((v) => mutation.mutate(v))}
          className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Lecture Title *</Label>
              <Input placeholder="Rotational Motion — Lecture 03" {...register("title")} />
              {errors.title && <p className="text-xs text-rose-600">{errors.title.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Subject *</Label>
                <Select
                  value={watch("subject")}
                  onValueChange={(v) => setValue("subject", v, { shouldValidate: true })}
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
                <Label>Topic</Label>
                <Input placeholder="Moment of Inertia" {...register("topic")} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Target Batch</Label>
                <Select value={watch("batchId")} onValueChange={(v) => setValue("batchId", v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GLOBAL">All Batches (Global)</SelectItem>
                    {batches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Video Provider</Label>
                <Select
                  value={watch("videoProvider")}
                  onValueChange={(v) => setValue("videoProvider", v as VideoProvider)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="YOUTUBE">YouTube</SelectItem>
                    <SelectItem value="VIMEO">Vimeo</SelectItem>
                    <SelectItem value="S3">AWS S3 / CloudFront</SelectItem>
                    <SelectItem value="CUSTOM">Custom Video URL</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Video URL *</Label>
              <Input type="url" placeholder="https://www.youtube.com/watch?v=..." {...register("videoUrl")} />
              {errors.videoUrl && <p className="text-xs text-rose-600">{errors.videoUrl.message}</p>}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5 col-span-2">
                <Label>Thumbnail URL (Optional)</Label>
                <Input type="url" placeholder="https://..." {...register("thumbnailUrl")} />
              </div>
              <div className="space-y-1.5">
                <Label>Duration (min)</Label>
                <Input type="number" min={0} className="tabular-nums" {...register("durationMinutes")} />
              </div>
            </div>

            <div className="space-y-2.5 rounded-2xl bg-[#F9FAFB] p-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-gray-900">Published to Student App</p>
                  <p className="text-[11px] text-gray-500">Unpublished lectures stay hidden as drafts.</p>
                </div>
                <Switch
                  checked={watch("isPublished")}
                  onCheckedChange={(v) => setValue("isPublished", v)}
                />
              </div>

              {!isEdit && (
                <div className="flex items-center justify-between border-t border-gray-200/60 pt-2.5">
                  <div>
                    <p className="text-xs font-semibold text-gray-900">Notify students via push</p>
                    <p className="text-[11px] text-gray-500">Alert enrolled students immediately.</p>
                  </div>
                  <Switch
                    checked={watch("notifyStudents")}
                    onCheckedChange={(v) => setValue("notifyStudents", v)}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-2 border-t border-gray-100 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              <CheckCircle2 className="h-4 w-4" />
              {mutation.isPending ? "Saving..." : isEdit ? "Save Changes" : "Publish Lecture"}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
