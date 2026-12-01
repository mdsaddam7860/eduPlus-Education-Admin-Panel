"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import type { Batch, StudentListItem } from "@/types/api";

const studentSchema = z.object({
  name: z.string().min(2, "Student name is required"),
  batchId: z.string().min(1, "Select a batch"),
  mobile: z.string().min(10, "Valid mobile number required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  guardianName: z.string().min(2, "Guardian name is required"),
  password: z.string().optional(),
  language: z.string().optional(),
  idCardValidTill: z.string().optional(),
});

type StudentFormValues = z.infer<typeof studentSchema>;

export function StudentFormDrawer({
  open,
  onOpenChange,
  batches,
  student,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batches: Batch[];
  student?: StudentListItem | null;
}) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(student);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      name: "",
      batchId: "",
      mobile: "",
      email: "",
      guardianName: "",
      password: "",
      language: "en",
      idCardValidTill: "",
    },
  });

  useEffect(() => {
    if (student) {
      reset({
        name: student.name,
        batchId: student.batchId || student.batch?.id || "",
        mobile: student.mobile,
        email: student.email || "",
        guardianName: student.guardianName,
        password: "",
        language: student.language || "en",
        idCardValidTill: student.idCardValidTill ? student.idCardValidTill.slice(0, 10) : "",
      });
    } else {
      reset({
        name: "",
        batchId: batches[0]?.id || "",
        mobile: "",
        email: "",
        guardianName: "",
        password: "",
        language: "en",
        idCardValidTill: "",
      });
    }
  }, [student, batches, reset, open]);

  const mutation = useMutation({
    mutationFn: async (values: StudentFormValues) => {
      const payload = {
        name: values.name.trim(),
        batchId: values.batchId,
        mobile: values.mobile.trim(),
        guardianName: values.guardianName.trim(),
        ...(values.email?.trim() ? { email: values.email.trim() } : {}),
        ...(values.language ? { language: values.language } : {}),
        ...(values.idCardValidTill ? { idCardValidTill: values.idCardValidTill } : {}),
        ...(!isEdit && values.password?.trim() ? { password: values.password.trim() } : {}),
      };
      if (isEdit && student) {
        return apiClient.patch(`/admin/students/${student.id}`, payload);
      }
      return apiClient.post("/admin/students", payload);
    },
    onSuccess: async () => {
      toast.success(isEdit ? "Student profile updated" : "Student enrolled & Roll No. generated");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["students"] }),
        queryClient.invalidateQueries({ queryKey: ["student-360"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      onOpenChange(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{isEdit ? "Edit Student" : "Add New Student"}</SheetTitle>
          <SheetDescription>
            {isEdit
              ? `Updating ${student?.rollNo}`
              : "Roll number is auto-generated upon enrollment."}
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={handleSubmit((vals) => mutation.mutate(vals))}
          className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input placeholder="Aarav Sharma" {...register("name")} />
              {errors.name && <p className="text-xs text-rose-600">{errors.name.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label>Assigned Batch *</Label>
              <Select value={watch("batchId")} onValueChange={(v) => setValue("batchId", v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a batch" />
                </SelectTrigger>
                <SelectContent>
                  {batches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.batchId && <p className="text-xs text-rose-600">{errors.batchId.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Student / Parent Mobile *</Label>
                <Input placeholder="+919876543210" className="tabular-nums" {...register("mobile")} />
                {errors.mobile && <p className="text-xs text-rose-600">{errors.mobile.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Guardian Name *</Label>
                <Input placeholder="Rajesh Sharma" {...register("guardianName")} />
                {errors.guardianName && (
                  <p className="text-xs text-rose-600">{errors.guardianName.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Email (Optional)</Label>
              <Input type="email" placeholder="aarav@example.com" {...register("email")} />
              {errors.email && <p className="text-xs text-rose-600">{errors.email.message}</p>}
            </div>

            {!isEdit && (
              <div className="space-y-1.5">
                <Label>Initial Student App Password (Optional)</Label>
                <Input type="password" placeholder="Leave blank for default" {...register("password")} />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>App Language</Label>
                <Select
                  value={watch("language") || "en"}
                  onValueChange={(v) => setValue("language", v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="hi">Hindi</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>ID Card Valid Till</Label>
                <Input type="date" {...register("idCardValidTill")} />
              </div>
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-2 border-t border-gray-100 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving..." : isEdit ? "Save Changes" : "Enroll Student"}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
