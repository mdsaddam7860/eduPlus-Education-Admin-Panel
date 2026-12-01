"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, IndianRupee } from "lucide-react";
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
import { apiClient, downloadReceiptPdf, getApiErrorMessage } from "@/lib/api-client";
import { formatDate, formatINR } from "@/lib/format";
import type { PaymentMethod, Receipt } from "@/types/api";

export interface CollectibleInstallment {
  installmentId: string;
  studentName: string;
  rollNo?: string;
  batchName?: string;
  title: string;
  amountPaise: number;
  dueDate: string;
}

const collectSchema = z.object({
  method: z.enum(["UPI", "CASH", "CARD", "BANK_TRANSFER"]),
  paymentId: z.string().optional(),
});

type CollectValues = z.infer<typeof collectSchema>;

export function CollectFeeDrawer({
  item,
  open,
  onOpenChange,
}: {
  item: CollectibleInstallment | null;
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
    formState: { isSubmitting },
  } = useForm<CollectValues>({
    resolver: zodResolver(collectSchema),
    defaultValues: { method: "UPI", paymentId: "" },
  });

  const method = watch("method");

  const mutation = useMutation({
    mutationFn: async (values: CollectValues) => {
      if (!item) throw new Error("No installment selected");
      const res = await apiClient.post<Receipt>("/admin/fees/collect", {
        installmentId: item.installmentId,
        method: values.method,
        ...(values.paymentId?.trim() ? { paymentId: values.paymentId.trim() } : {}),
      });
      return res.data;
    },
    onSuccess: async (receipt) => {
      toast.success(`Fee collected · Receipt ${receipt.receiptNumber}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["installments"] }),
        queryClient.invalidateQueries({ queryKey: ["student-360"] }),
      ]);
      reset({ method: "UPI", paymentId: "" });
      onOpenChange(false);
      if (receipt?.id) {
        try {
          await downloadReceiptPdf(receipt.id, `${receipt.receiptNumber || "receipt"}.pdf`);
        } catch {
          // receipt can still be downloaded from the table
        }
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
    },
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Collect Installment Fee</SheetTitle>
          <SheetDescription>
            Record payment and generate an instant sequential receipt.
          </SheetDescription>
        </SheetHeader>

        {item && (
          <form
            onSubmit={handleSubmit((vals) => mutation.mutate(vals))}
            className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
          >
            <div className="space-y-5">
              <div className="rounded-2xl bg-[#F9FAFB] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500">Student</span>
                  <span className="text-sm font-semibold text-gray-900">{item.studentName}</span>
                </div>
                {item.rollNo && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Roll No.</span>
                    <span className="font-mono-code text-xs text-gray-700 tabular-nums">
                      {item.rollNo}
                    </span>
                  </div>
                )}
                {item.batchName && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Batch</span>
                    <span className="text-xs font-medium text-gray-700">{item.batchName}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500">Installment</span>
                  <span className="text-xs font-medium text-gray-700">
                    {item.title} (Due {formatDate(item.dueDate)})
                  </span>
                </div>
                <div className="border-t border-gray-200/70 pt-2.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-600">Amount Payable</span>
                  <span className="font-display text-xl font-bold text-gray-900 tabular-nums">
                    {formatINR(item.amountPaise)}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select
                  value={method}
                  onValueChange={(v) => setValue("method", v as PaymentMethod)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UPI">UPI / QR Transfer</SelectItem>
                    <SelectItem value="CASH">Cash Counter</SelectItem>
                    <SelectItem value="CARD">Debit / Credit Card</SelectItem>
                    <SelectItem value="BANK_TRANSFER">NEFT / IMPS Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="paymentId">Transaction / Reference ID (Optional)</Label>
                <Input
                  id="paymentId"
                  placeholder="e.g. UTR4298120934"
                  className="font-mono-code"
                  {...register("paymentId")}
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-gray-100 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="dark"
                disabled={isSubmitting || mutation.isPending}
              >
                <CheckCircle2 className="h-4 w-4" />
                {mutation.isPending ? "Recording..." : `Confirm ${formatINR(item.amountPaise)}`}
              </Button>
            </div>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
