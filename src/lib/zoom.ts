import axios from "axios";
import type { ApiErrorPayload, BatchSession, ZoomMeetingDetails } from "@/types/api";

export interface ParsedZoomLink {
    meetingNumber: string;
    passcode: string | null;
    joinUrl: string;
}

const ZOOM_URL_REGEX = /^https:\/\/([a-z0-9-]+\.)?zoom\.us\/j\/(\d{9,11})(?:\?.*)?$/i;

export function parseZoomJoinUrl(raw: string): ParsedZoomLink | null {
    const trimmed = raw.trim();
    const match = ZOOM_URL_REGEX.exec(trimmed);
    if (!match || !match[2]) return null;

    try {
        const parsed = new URL(trimmed);
        const pwd = parsed.searchParams.get("pwd")?.trim() || null;
        return {
            meetingNumber: match[2],
            passcode: pwd,
            joinUrl: trimmed,
        };
    } catch {
        return null;
    }
}

export function formatMeetingNumber(num: string | null | undefined): string {
    if (!num) return "";
    const digits = num.replace(/\D/g, "");
    if (digits.length === 11) {
        return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}`;
    }
    if (digits.length === 10) {
        return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
    }
    return digits || num;
}

export function getSessionZoomMeeting(session: BatchSession | null | undefined): ZoomMeetingDetails | null {
    if (!session) return null;
    if (session.zoomMeeting?.joinUrl || session.zoomMeeting?.meetingNumber) {
        return session.zoomMeeting;
    }
    if (session.meetingNumber || (session.meetingProvider === "ZOOM" && session.meetingUrl)) {
        const parsed = session.meetingUrl ? parseZoomJoinUrl(session.meetingUrl) : null;
        return {
            meetingNumber: session.meetingNumber || parsed?.meetingNumber || "",
            passcode: session.meetingPasscode ?? parsed?.passcode ?? null,
            joinUrl: session.meetingUrl || "",
        };
    }
    return null;
}

export function formatZoomError(err: unknown, fallback = "Zoom request failed"): string {
    let code = "";
    let message = "";
    let status: number | undefined;

    if (axios.isAxiosError(err)) {
        status = err.response?.status;
        const payload = err.response?.data as ApiErrorPayload | undefined;
        code = (payload?.error?.code || "").toUpperCase();
        message = payload?.error?.message || "";
    } else if (err instanceof Error) {
        message = err.message;
    }

    const combined = `${code} ${message}`.toLowerCase();

    if (status === 429 || combined.includes("rate limit") || combined.includes("too many requests")) {
        return "Zoom is rate-limiting requests right now. Please try again in a minute.";
    }
    if (
        combined.includes("invalid_client") ||
        combined.includes("invalid credentials") ||
        combined.includes("expired") ||
        combined.includes("unauthorized") ||
        status === 401
    ) {
        return "Zoom credentials are invalid or expired. Check your Server-to-Server OAuth environment variables.";
    }
    if (combined.includes("scope") || combined.includes("permission") || combined.includes("4700")) {
        return "Zoom app is missing required scopes (e.g., meeting:write:meeting:admin). Update scopes in Zoom Marketplace.";
    }
    if (combined.includes("host") && (combined.includes("not found") || combined.includes("does not exist"))) {
        return "Configured Zoom host user was not found in the Zoom account.";
    }

    return message || fallback;
}