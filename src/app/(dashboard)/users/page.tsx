"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ShieldAlert, Search, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { useApp } from "@/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorCard } from "@/components/shared/error-card";
import { TablePagination } from "@/components/shared/table-pagination";
import type { AdminRole, AdminUser } from "@/types/api";

const createAdminSchema = z.object({
  name: z.string().min(2, "Full name required"),
  email: z.string().email("Valid email required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["SUPER_ADMIN", "STAFF", "FACULTY"]),
});

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const { isSuperAdmin, isLoadingUser, user: currentUser } = useApp();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const res = await apiClient.get<{ items: AdminUser[] }>("/admin/users");
      return res.data.items;
    },
    enabled: isSuperAdmin,
  });

  const form = useForm<z.infer<typeof createAdminSchema>>({
    resolver: zodResolver(createAdminSchema),
    defaultValues: { name: "", email: "", password: "", role: "STAFF" },
  });

  const createMutation = useMutation({
    mutationFn: async (vals: z.infer<typeof createAdminSchema>) =>
      apiClient.post("/admin/users", vals),
    onSuccess: async () => {
      toast.success("Admin team account created");
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      form.reset();
      setCreateOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const patchUserMutation = useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: { role?: AdminRole; isActive?: boolean; password?: string };
    }) => apiClient.patch(`/admin/users/${id}`, payload),
    onSuccess: async (_data, vars) => {
      toast.success(vars.payload.password ? "Admin password reset" : "Permissions updated");
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      if (vars.payload.password) {
        setResetTarget(null);
        setNewPassword("");
      }
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const filtered = useMemo(() => {
    const items = data ?? [];
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [data, search]);

  if (!isLoadingUser && !isSuperAdmin) {
    return (
      <div className="card-surface flex flex-col items-center justify-center p-12 text-center">
        <ShieldAlert className="h-10 w-10 text-rose-500" />
        <h2 className="mt-3 font-display text-lg font-semibold text-gray-900">
          Super Admin Access Required
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Only Super Admins can manage institute team accounts and role assignments.
        </p>
      </div>
    );
  }

  const pageSize = 25;
  const paginatedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
            Staff &amp; Faculty Users
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            Manage Super Admin, Staff, and Faculty accounts, roles, active status, and password resets.
          </p>
        </div>

        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Invite Team Member
        </Button>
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
            placeholder="Search name or email..."
            className="pl-10"
          />
        </div>
        <span className="text-xs text-gray-500 tabular-nums">{filtered.length} team members</span>
      </div>

      {isError ? (
        <ErrorCard error={error} onRetry={() => void refetch()} />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="px-6 py-3">Member</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Last Login</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="p-6">
                      <Skeleton className="h-36 w-full" />
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((member) => {
                    const isSelf = member.id === currentUser?.id;
                    return (
                      <tr key={member.id} className="hover:bg-gray-50/70">
                        <td className="px-6 py-3.5">
                          <p className="font-semibold text-gray-900">{member.name}</p>
                          <p className="text-xs text-gray-500">{member.email}</p>
                        </td>
                        <td className="px-6 py-3.5">
                          <Select
                            disabled={isSelf}
                            value={member.role}
                            onValueChange={(v) =>
                              patchUserMutation.mutate({
                                id: member.id,
                                payload: { role: v as AdminRole },
                              })
                            }
                          >
                            <SelectTrigger className="h-8 w-40 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="SUPER_ADMIN">SUPER_ADMIN</SelectItem>
                              <SelectItem value="STAFF">STAFF</SelectItem>
                              <SelectItem value="FACULTY">FACULTY</SelectItem>
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="px-6 py-3.5 text-gray-500 tabular-nums">
                          {formatDate(member.lastLoginAt)}
                        </td>
                        <td className="px-6 py-3.5">
                          <Badge variant={member.isActive !== false ? "success" : "danger"}>
                            {member.isActive !== false ? "Active" : "Suspended"}
                          </Badge>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <div className="inline-flex items-center gap-3">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setResetTarget(member);
                                setNewPassword("");
                              }}
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Reset Password
                            </Button>
                            <Switch
                              disabled={isSelf}
                              checked={member.isActive !== false}
                              onCheckedChange={(checked) =>
                                patchUserMutation.mutate({
                                  id: member.id,
                                  payload: { isActive: checked },
                                })
                              }
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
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

      <Sheet open={createOpen} onOpenChange={setCreateOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Create Admin Team Account</SheetTitle>
            <SheetDescription>Assign role-based access for staff or faculty.</SheetDescription>
          </SheetHeader>
          <form
            onSubmit={form.handleSubmit((v) => createMutation.mutate(v))}
            className="flex flex-1 flex-col justify-between p-6"
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Full Name *</Label>
                <Input placeholder="Dr. R. K. Verma" {...form.register("name")} />
              </div>
              <div className="space-y-1.5">
                <Label>Email Address *</Label>
                <Input type="email" placeholder="verma@edupulse.in" {...form.register("email")} />
              </div>
              <div className="space-y-1.5">
                <Label>Initial Password *</Label>
                <Input type="password" placeholder="Minimum 8 characters" {...form.register("password")} />
              </div>
              <div className="space-y-1.5">
                <Label>Role *</Label>
                <Select
                  value={form.watch("role")}
                  onValueChange={(v) => form.setValue("role", v as AdminRole)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SUPER_ADMIN">SUPER_ADMIN (Full Access + Settings)</SelectItem>
                    <SelectItem value="STAFF">STAFF (Students, Enquiries, Fees, Notices)</SelectItem>
                    <SelectItem value="FACULTY">FACULTY (Batches, Attendance, Exams, Content)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                Create Account
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      <Dialog open={Boolean(resetTarget)} onOpenChange={(o) => !o && setResetTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Admin Password</DialogTitle>
            <DialogDescription>
              Set a new password for {resetTarget?.name} ({resetTarget?.email}).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label>New Password (min 8 characters)</Label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password"
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setResetTarget(null)}>
                Cancel
              </Button>
              <Button
                disabled={patchUserMutation.isPending || newPassword.length < 8}
                onClick={() =>
                  resetTarget &&
                  patchUserMutation.mutate({
                    id: resetTarget.id,
                    payload: { password: newPassword },
                  })
                }
              >
                {patchUserMutation.isPending ? "Resetting..." : "Confirm Reset"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
