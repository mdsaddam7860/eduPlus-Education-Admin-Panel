"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { apiClient } from "@/lib/api-client";
import type { StudyMaterial } from "@/types/api";

export const MATERIAL_SUBJECTS = [
  "Physics",
  "Chemistry",
  "Maths",
  "Biology",
  "Science",
  "English",
  "General",
] as const;

export const MAX_MATERIAL_SIZE_BYTES = 15 * 1024 * 1024;

export const uploadMaterialSchema = z
  .object({
    title: z.string().trim().min(2, "Title must be at least 2 characters"),
    subjectPreset: z.string().min(1, "Select a subject"),
    customSubject: z.string().trim().optional(),
    topic: z.string().trim().optional(),
    batchId: z.string().min(1),
    notifyStudents: z.boolean(),
  })
  .refine(
    (data) =>
      data.subjectPreset !== "CUSTOM" ||
      Boolean(data.customSubject && data.customSubject.length >= 2),
    {
      message: "Enter a custom subject name (min 2 characters)",
      path: ["customSubject"],
    }
  );

export type UploadMaterialFormValues = z.infer<typeof uploadMaterialSchema>;

export interface MaterialFilters {
  batchId?: string;
  subject?: string;
  q?: string;
}

export interface UploadMaterialPayload {
  file: File;
  title: string;
  subject: string;
  topic?: string;
  batchId: string | null;
  notifyStudents: boolean;
}

export function validatePdfFile(file: File): string | null {
  const isPdfMime = file.type === "application/pdf";
  const isPdfExt = file.name.toLowerCase().endsWith(".pdf");
  if (!isPdfMime && !isPdfExt) return "Only PDF files (.pdf) are supported.";
  if (file.size > MAX_MATERIAL_SIZE_BYTES) return "File exceeds the 15 MB maximum upload limit.";
  if (file.size === 0) return "Selected PDF file is empty.";
  return null;
}

export function useAdminMaterials(filters: MaterialFilters) {
  return useQuery({
    queryKey: ["admin", "materials", filters],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (filters.batchId) params.batchId = filters.batchId;
      if (filters.subject) params.subject = filters.subject;
      if (filters.q) params.q = filters.q;
      const res = await apiClient.get<{ items: StudyMaterial[] }>("/admin/materials", { params });
      return res.data.items;
    },
  });
}

export function useUploadMaterial() {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState(0);

  const mutation = useMutation({
    mutationFn: async (payload: UploadMaterialPayload) => {
      setProgress(0);
      const fd = new FormData();
      fd.append("file", payload.file);
      fd.append("title", payload.title);
      fd.append("subject", payload.subject);
      if (payload.topic) fd.append("topic", payload.topic);
      if (payload.batchId) fd.append("batchId", payload.batchId);
      fd.append("notifyStudents", String(payload.notifyStudents));

      const res = await apiClient.post<StudyMaterial>("/admin/materials", fd, {
        timeout: 60000,
        onUploadProgress: (evt) => {
          if (evt.total && evt.total > 0) {
            setProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
          }
        },
      });
      setProgress(100);
      return res.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "materials"] });
    },
    onError: () => setProgress(0),
  });

  return { ...mutation, progress, resetProgress: () => setProgress(0) };
}

export async function downloadAdminMaterial(id: string, fileName: string) {
  const response = await apiClient.get<Blob>(`/admin/materials/${id}/download`, {
    responseType: "blob",
    timeout: 60000,
  });
  const pdfBlob = new Blob([response.data], { type: "application/pdf" });
  const blobUrl = window.URL.createObjectURL(pdfBlob);
  const opened = window.open(blobUrl, "_blank", "noopener,noreferrer");
  if (!opened) {
    const link = document.createElement("a");
    link.href = blobUrl;
    link.setAttribute("download", fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
  window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60_000);
}

export function useDeleteMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/admin/materials/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "materials"] });
    },
  });
}
