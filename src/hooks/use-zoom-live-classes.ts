"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { ZoomIntegrationStatus, ZoomMeetingDetails } from "@/types/api";

export function useCreateZoomMeeting() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (sessionId: string) => {
            const res = await apiClient.post<ZoomMeetingDetails>(
                `/admin/live-classes/${sessionId}/zoom`
            );
            return res.data;
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["sessions"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            ]);
        },
    });
}

export function useAttachZoomLink() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ sessionId, joinUrl }: { sessionId: string; joinUrl: string }) => {
            const res = await apiClient.post<ZoomMeetingDetails>(
                `/admin/live-classes/${sessionId}/zoom/link`,
                { joinUrl }
            );
            return res.data;
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["sessions"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            ]);
        },
    });
}

export function useUpdateZoomMeeting() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (sessionId: string) => {
            const res = await apiClient.patch<ZoomMeetingDetails>(
                `/admin/live-classes/${sessionId}/zoom`
            );
            return res.data;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["sessions"] });
        },
    });
}

export function useDeleteZoomMeeting() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (sessionId: string) => {
            await apiClient.delete(`/admin/live-classes/${sessionId}/zoom`);
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["sessions"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            ]);
        },
    });
}

export function useZoomIntegrationStatus(enabled = true) {
    return useQuery({
        queryKey: ["admin", "integrations", "zoom", "status"],
        queryFn: async () => {
            const res = await apiClient.get<ZoomIntegrationStatus>("/admin/integrations/zoom/status");
            return res.data;
        },
        enabled,
        retry: false,
    });
}