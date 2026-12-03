import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { clearAuthStorage, getAccessToken, getRefreshToken, saveTokens } from "./auth-storage";
import type { ApiErrorPayload } from "@/types/api";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

const LANG_KEY = "edupulse_admin_lang";
export type AdminLanguage = "en" | "hi";

export function getAdminLanguage(): AdminLanguage {
  if (typeof window === "undefined") return "en";
  return window.localStorage.getItem(LANG_KEY) === "hi" ? "hi" : "en";
}

export function setAdminLanguage(lang: AdminLanguage) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LANG_KEY, lang);
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let isRefreshing = false;
let refreshSubscribers: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

function onTokenRefreshed(newToken: string) {
  refreshSubscribers.forEach((sub) => sub.resolve(newToken));
  refreshSubscribers = [];
}

function onRefreshFailed(err: unknown) {
  refreshSubscribers.forEach((sub) => sub.reject(err));
  refreshSubscribers = [];
}

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorPayload>) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;
    const url = originalRequest?.url || "";

    const isAuthRoute =
      url.includes("/admin/auth/login") || url.includes("/admin/auth/refresh");

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthRoute) {
      const refreshToken = getRefreshToken();
      if (!refreshToken) {
        clearAuthStorage();
        if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
          window.location.href = "/login";
        }
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          refreshSubscribers.push({
            resolve: (newToken: string) => {
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${newToken}`;
              }
              resolve(apiClient(originalRequest));
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post<{ accessToken: string; refreshToken: string }>(
          `${API_BASE_URL}/admin/auth/refresh`,
          { refreshToken },
          { timeout: 15000 }
        );
        const { accessToken: newAccess, refreshToken: newRefresh } = res.data;
        saveTokens(newAccess, newRefresh);
        onTokenRefreshed(newAccess);
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        }
        return apiClient(originalRequest);
      } catch (refreshErr) {
        onRefreshFailed(refreshErr);
        clearAuthStorage();
        if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
          window.location.href = "/login";
        }
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(err)) {
    const payload = err.response?.data as ApiErrorPayload | undefined;
    if (payload?.error?.message) return payload.error.message;
    if (err.code === "ECONNABORTED") return "Request timed out. Please check your connection.";
    if (!err.response) return "Cannot reach EduPulse backend server. Verify API URL and server status.";
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export async function downloadReceiptPdf(receiptId: string, filename = "receipt.pdf") {
  const response = await apiClient.get<Blob>(`/admin/receipts/${receiptId}/pdf`, {
    responseType: "blob",
  });
  const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = blobUrl;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}
