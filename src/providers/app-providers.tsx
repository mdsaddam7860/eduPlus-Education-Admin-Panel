"use client";
import { ThemeProvider } from "@/providers/theme-provider";
import React, { createContext, useContext, useEffect, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { Toaster } from "sonner";
import { apiClient } from "@/lib/api-client";
import {
  clearAuthStorage,
  getAccessToken,
  getCachedUser,
  getRefreshToken,
  saveCachedUser,
  saveTokens,
  setAuthCookie,
} from "@/lib/auth-storage";
import type {
  AdminRole,
  AdminUser,
  AuthResponse,
  PublicConfig,
} from "@/types/api";

const DEFAULT_CONFIG: PublicConfig = {
  branding: {
    instituteName: "EduPulse Academy",
    institutePhone: "+91 612 250 1234",
    instituteEmail: "support@edupulse.in",
    lightLogoUrl: null,
    darkLogoUrl: null,
    primaryBrandColor: "#4F46E5",
    customDomain: null,
  },
  auth: {
    googleLoginEnabled: false,
    appleLoginEnabled: false,
    phoneOtpEnabled: true,
  },
  modules: {
    onlineExamsEnabled: true,
    liveClassesZoomEnabled: false,
    transportModuleEnabled: false,
    focusModeEnabled: true,
    gamifiedBadgesEnabled: true,
    whatsappRemindersEnabled: false,
  },
};

interface AppContextValue {
  config: PublicConfig;
  setBrandColorPreview: (hex: string | null) => void;
  user: AdminUser | null;
  isLoadingUser: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  canWriteStudentsFees: boolean;
  canWriteAcademics: boolean;
  isSuperAdmin: boolean;
  hasRole: (...roles: AdminRole[]) => boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);

  useEffect(() => {
    const cached = getCachedUser<AdminUser>();
    if (cached) {
      setUser(cached);
    }
    void refreshProfile();
  }, []);

  const [isLoadingUser, setIsLoadingUser] = useState<boolean>(true);
  const [brandPreview, setBrandPreview] = useState<string | null>(null);

  const { data: remoteConfig } = useQuery({
    queryKey: ["public-config"],
    queryFn: async () => {
      const res = await apiClient.get<PublicConfig>("/public/config");
      return res.data;
    },
    staleTime: 60_000,
    retry: 1,
  });

  const config = remoteConfig ?? DEFAULT_CONFIG;
  const activeColor =
    brandPreview || config.branding.primaryBrandColor || "#4F46E5";

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--color-brand-primary",
      activeColor
    );
  }, [activeColor]);

  const refreshProfile = async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setAuthCookie(false);
      setIsLoadingUser(false);
      return;
    }
    try {
      setAuthCookie(true);
      const res = await apiClient.get<AdminUser>("/admin/auth/me");
      setUser(res.data);
      saveCachedUser(res.data);
    } catch {
      // handled by interceptor if 401
    } finally {
      setIsLoadingUser(false);
    }
  };

  useEffect(() => {
    void refreshProfile();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiClient.post<AuthResponse>("/admin/auth/login", {
      email,
      password,
    });
    saveTokens(res.data.accessToken, res.data.refreshToken);
    saveCachedUser(res.data.admin);
    setUser(res.data.admin);
  };

  const logout = async () => {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) {
        await apiClient.post("/admin/auth/logout", { refreshToken });
      }
    } catch {
      // ignore network error on logout
    } finally {
      clearAuthStorage();
      setUser(null);
      window.location.href = "/login";
    }
  };

  const role = user?.role;
  const isSuperAdmin = role === "SUPER_ADMIN";
  const canWriteStudentsFees = role === "SUPER_ADMIN" || role === "STAFF";
  const canWriteAcademics = role === "SUPER_ADMIN" || role === "FACULTY";
  const hasRole = (...roles: AdminRole[]) =>
    role ? roles.includes(role) : false;

  return (
    <AppContext.Provider
      value={{
        config,
        setBrandColorPreview: setBrandPreview,
        user,
        isLoadingUser,
        login,
        logout,
        refreshProfile,
        canWriteStudentsFees,
        canWriteAcademics,
        isSuperAdmin,
        hasRole,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProviders");
  return ctx;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AppStateProvider>
          {children}
          <Toaster position="top-right" richColors closeButton />
        </AppStateProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
