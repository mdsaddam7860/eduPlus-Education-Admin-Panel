"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserCheck } from "lucide-react";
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
import { formatINR, rupeesToPaise } from "@/lib/format";
import type { Batch, Enquiry } from "@/types/api";

const convertSchema = z.object({
  batchId: z.string().min(1, "Select target batch"),
  totalFeeRupees: z.coerce.number().min(0, "Total fee must be 0 or more"),
  installmentCount: z.coerce.number().int().min(1).max(24),
  firstDueDate: z.string().min(1, "Select first installment due date"),
  interval: z.enum(["MONTHLY", "QUARTERLY"]),
  password: z.string().optional(),
});

type ConvertValues = z.infer<typeof convertSchema>;

export function ConvertEnquiryDrawer({
  enquiry,
  batches,
  open,
  onOpenChange,
}: {
  enquiry: Enquiry | null;
  batches: Batch[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<ConvertValues>({
    resolver: zodResolver(convertSchema),
    defaultValues: {
      batchId: batches[0]?.id || "",
      totalFeeRupees: 60000,
      installmentCount: 4,
      firstDueDate: new Date().toISOString().slice(0, 10),
      interval: "MONTHLY",
      password: "",
    },
  });

  useEffect(() => {
    if (enquiry) {
      reset({
        batchId: enquiry.batchId || batches[0]?.id || "",
        totalFeeRupees: 60000,
        installmentCount: 4,
        firstDueDate: new Date().toISOString().slice(0, 10),
        interval: "MONTHLY",
        password: "",
      });
    }
  }, [enquiry, batches, reset, open]);

  const totalPaise = rupeesToPaise(watch("totalFeeRupees") || 0);
  const count = Math.max(1, Number(watch("installmentCount") || 1));
  const perInstallmentPaise = Math.round(totalPaise / count);

  const mutation = useMutation({
    mutationFn: async (vals: ConvertValues) => {
      if (!enquiry) throw new Error("No enquiry selected");
      const res = await apiClient.post<{ student: { rollNo: string; name: string } }>(
        `/admin/enquiries/${enquiry.id}/convert`,
        {
          batchId: vals.batchId,
          totalFeePaise: rupeesToPaise(vals.totalFeeRupees),
          installmentCount: vals.installmentCount,
          firstDueDate: vals.firstDueDate,
          interval: vals.interval,
          ...(vals.password?.trim() ? { password: vals.password.trim() } : {}),
        }
      );
      return res.data;
    },
    onSuccess: async (res) => {
      toast.success(`Converted to Student (${res.student.rollNo})`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["enquiries"] }),
        queryClient.invalidateQueries({ queryKey: ["students"] }),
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
          <SheetTitle>Convert Lead to Enrolled Student</SheetTitle>
          <SheetDescription>
            Creates student profile, assigns roll number, and generates fee installments.
          </SheetDescription>
        </SheetHeader>

        {enquiry && (
          <form
            onSubmit={handleSubmit((v) => mutation.mutate(v))}
            className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
          >
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#F9FAFB] p-4">
                <p className="text-sm font-semibold text-gray-900">{enquiry.studentName}</p>
                <p className="mt-0.5 text-xs text-gray-500 tabular-nums">
                  {enquiry.mobile} · {enquiry.courseInterest}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label>Enroll into Batch *</Label>
                <Select value={watch("batchId")} onValueChange={(v) => setValue("batchId", v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select batch" />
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
                  <Label>Total Course Fee (₹) *</Label>
                  <Input
                    type="number"
                    min={0}
                    className="tabular-nums"
                    {...register("totalFeeRupees")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Installment Count *</Label>
                  <Input
                    type="number"
                    min={1}
                    max={24}
                    className="tabular-nums"
                    {...register("installmentCount")}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>First Due Date *</Label>
                  <Input type="date" {...register("firstDueDate")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Billing Interval</Label>
                  <Select
                    value={watch("interval")}
                    onValueChange={(v) => setValue("interval", v as "MONTHLY" | "QUARTERLY")}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MONTHLY">Monthly</SelectItem>
                      <SelectItem value="QUARTERLY">Quarterly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 text-xs text-indigo-900">
                Installment Split Preview:{" "}
                <strong className="tabular-nums">
                  {count} × {formatINR(perInstallmentPaise)}
                </strong>{" "}
                ({watch("interval").toLowerCase()})
              </div>

              <div className="space-y-1.5">
                <Label>Student App Initial Password (Optional)</Label>
                <Input type="password" placeholder="Optional" {...register("password")} />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-gray-100 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                <UserCheck className="h-4 w-4" />
                {mutation.isPending ? "Converting..." : "Confirm Enrollment"}
              </Button>
            </div>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
