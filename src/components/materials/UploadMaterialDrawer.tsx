"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, UploadCloud, X, CheckCircle2 } from "lucide-react";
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
import { getApiErrorMessage } from "@/lib/api-client";
import { formatFileSize } from "@/lib/format";
import {
  MATERIAL_SUBJECTS,
  uploadMaterialSchema,
  useUploadMaterial,
  validatePdfFile,
  type UploadMaterialFormValues,
} from "@/hooks/use-materials";
import type { Batch } from "@/types/api";

export function UploadMaterialDrawer({
  open,
  onOpenChange,
  batches,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batches: Batch[];
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const uploadMutation = useUploadMaterial();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<UploadMaterialFormValues>({
    resolver: zodResolver(uploadMaterialSchema),
    defaultValues: {
      title: "",
      subjectPreset: "Physics",
      customSubject: "",
      topic: "",
      batchId: "GLOBAL",
      notifyStudents: false,
    },
  });

  const subjectPreset = watch("subjectPreset");
  const batchId = watch("batchId");
  const notifyStudents = watch("notifyStudents");

  useEffect(() => {
    if (!open) {
      reset({
        title: "",
        subjectPreset: "Physics",
        customSubject: "",
        topic: "",
        batchId: "GLOBAL",
        notifyStudents: false,
      });
      setSelectedFile(null);
      setFileError(null);
      setIsDragging(false);
      uploadMutation.resetProgress();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reset]);

  const handleFileSelect = (file: File | undefined) => {
    if (!file) return;
    const err = validatePdfFile(file);
    if (err) {
      setFileError(err);
      setSelectedFile(null);
      return;
    }
    setFileError(null);
    setSelectedFile(file);
    if (!watch("title").trim()) {
      const inferred = file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim();
      if (inferred) setValue("title", inferred, { shouldValidate: true });
    }
  };

  const onSubmit = async (values: UploadMaterialFormValues) => {
    if (!selectedFile) {
      setFileError("Please attach a PDF document (max 15 MB).");
      return;
    }
    const resolvedSubject =
      values.subjectPreset === "CUSTOM"
        ? (values.customSubject ?? "").trim()
        : values.subjectPreset;

    try {
      await uploadMutation.mutateAsync({
        file: selectedFile,
        title: values.title,
        subject: resolvedSubject,
        topic: values.topic || undefined,
        batchId: values.batchId === "GLOBAL" ? null : values.batchId,
        notifyStudents: values.notifyStudents,
      });
      toast.success("Study material uploaded successfully");
      onOpenChange(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to upload study material"));
    }
  };

  return (
    <Sheet open={open} onOpenChange={(next) => !uploadMutation.isPending && onOpenChange(next)}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Upload Study Material</SheetTitle>
          <SheetDescription>
            Publish PDF notes, DPP sheets, or formula booklets directly to the Student App.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>PDF Document (Max 15 MB) *</Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                disabled={uploadMutation.isPending}
                onChange={(e) => {
                  handleFileSelect(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />

              {selectedFile ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-[#F9FAFB] p-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-900">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-gray-500 tabular-nums">
                        {formatFileSize(selectedFile.size)} · PDF
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={uploadMutation.isPending}
                    onClick={() => {
                      setSelectedFile(null);
                      setFileError(null);
                    }}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-200/70 hover:text-gray-700 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handleFileSelect(e.dataTransfer.files?.[0]);
                  }}
                  className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition-colors cursor-pointer ${
                    isDragging
                      ? "border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-soft)]"
                      : "border-gray-200 bg-[#F9FAFB] hover:border-gray-300"
                  }`}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[var(--color-brand-primary)] shadow-2xs">
                    <UploadCloud className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-sm font-medium text-gray-800">
                    Click to upload or drag &amp; drop PDF
                  </p>
                  <p className="mt-1 text-xs text-gray-400">PDF only · up to 15 MB</p>
                </div>
              )}

              {fileError && <p className="text-xs text-rose-600">{fileError}</p>}
            </div>

            <div className="space-y-1.5">
              <Label>Document Title *</Label>
              <Input
                placeholder="Electrostatics DPP #04 — Solved Sheet"
                disabled={uploadMutation.isPending}
                {...register("title")}
              />
              {errors.title && <p className="text-xs text-rose-600">{errors.title.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label>Subject *</Label>
              <Select
                disabled={uploadMutation.isPending}
                value={subjectPreset}
                onValueChange={(v) => setValue("subjectPreset", v, { shouldValidate: true })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MATERIAL_SUBJECTS.map((subj) => (
                    <SelectItem key={subj} value={subj}>
                      {subj}
                    </SelectItem>
                  ))}
                  <SelectItem value="CUSTOM">Custom Subject...</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {subjectPreset === "CUSTOM" && (
              <div className="space-y-1.5">
                <Label>Custom Subject Name *</Label>
                <Input
                  placeholder="e.g. Computer Science"
                  disabled={uploadMutation.isPending}
                  {...register("customSubject")}
                />
                {errors.customSubject && (
                  <p className="text-xs text-rose-600">{errors.customSubject.message}</p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Topic / Chapter (Optional)</Label>
              <Input
                placeholder="Gauss Law & Electric Flux"
                disabled={uploadMutation.isPending}
                {...register("topic")}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Target Batch</Label>
              <Select
                disabled={uploadMutation.isPending}
                value={batchId}
                onValueChange={(v) => setValue("batchId", v)}
              >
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

            <div className="flex items-center justify-between rounded-2xl bg-[#F9FAFB] p-3.5">
              <div>
                <p className="text-xs font-semibold text-gray-900">
                  Notify students immediately via push
                </p>
                <p className="text-[11px] text-gray-500">
                  Sends a mobile notification when the PDF is published.
                </p>
              </div>
              <Switch
                disabled={uploadMutation.isPending}
                checked={notifyStudents}
                onCheckedChange={(v) => setValue("notifyStudents", v)}
              />
            </div>

            {uploadMutation.isPending && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs text-gray-600">
                  <span>Uploading PDF...</span>
                  <span className="font-mono-code font-semibold tabular-nums">
                    {uploadMutation.progress}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full rounded-full bg-[var(--color-brand-primary)] transition-all duration-150"
                    style={{ width: `${uploadMutation.progress}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex justify-end gap-2 border-t border-gray-100 pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={uploadMutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={uploadMutation.isPending}>
              <CheckCircle2 className="h-4 w-4" />
              {uploadMutation.isPending ? "Uploading..." : "Upload PDF"}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
