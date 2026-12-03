"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutGrid,
  Users,
  MessageSquare,
  CalendarDays,
  CalendarCheck2,
  FileText,
  BookOpen,
  PlayCircle,
  ClipboardList,
  HelpCircle,
  QrCode,
  Wallet,
  Bell,
  ShieldCheck,
  Settings,
  Search,
  Plus,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Moon,
  Sun,
  UserPlus,
  ClipboardCheck,
  IndianRupee,
  Megaphone,
  FileUp,
  KeyRound,
  LogOut,
  UserCog,
} from "lucide-react";
import { useApp } from "@/providers/app-providers";
import { applyBrandCssVars, useTheme } from "@/providers/theme-provider";
import {
  getAdminLanguage,
  setAdminLanguage,
  type AdminLanguage,
} from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CommandSearchDialog } from "@/components/layout/command-search-dialog";
import {
  ChangePasswordDialog,
  EditProfileDialog,
} from "@/components/layout/account-dialogs";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  superAdminOnly?: boolean;
  moduleKey?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutGrid },
      { label: "Notices", href: "/notices", icon: Bell, moduleKey: "notices" },
    ],
  },
  {
    title: "Academics",
    items: [
      { label: "Batches & Live", href: "/batches", icon: CalendarDays },
      {
        label: "Exams & Results",
        href: "/exams",
        icon: FileText,
        moduleKey: "exams",
      },
      {
        label: "Study Materials",
        href: "/materials",
        icon: BookOpen,
        moduleKey: "studyMaterials",
      },
      {
        label: "Video Lectures",
        href: "/videos",
        icon: PlayCircle,
        moduleKey: "videoLectures",
      },
      {
        label: "Assignments",
        href: "/assignments",
        icon: ClipboardList,
        moduleKey: "assignments",
      },
      {
        label: "Doubts Q&A",
        href: "/doubts",
        icon: HelpCircle,
        moduleKey: "doubts",
      },
    ],
  },
  {
    title: "Operations",
    items: [
      { label: "Students", href: "/students", icon: Users },
      { label: "Enquiries", href: "/enquiries", icon: MessageSquare },
      {
        label: "Attendance & Leaves",
        href: "/attendance",
        icon: CalendarCheck2,
        moduleKey: "attendance",
      },
      {
        label: "Gate QR Check-In",
        href: "/gate",
        icon: QrCode,
        moduleKey: "gateCheckIn",
      },
    ],
  },
  {
    title: "Finance",
    items: [
      {
        label: "Fees & Receipts",
        href: "/fees",
        icon: Wallet,
        moduleKey: "fees",
      },
    ],
  },
  {
    title: "System",
    items: [
      {
        label: "Admin Users",
        href: "/users",
        icon: ShieldCheck,
        superAdminOnly: true,
      },
      {
        label: "Settings",
        href: "/settings",
        icon: Settings,
        superAdminOnly: true,
      },
    ],
  },
];

export default function DashboardShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    config,
    user,
    logout,
    isSuperAdmin,
    canWriteStudentsFees,
    canWriteAcademics,
  } = useApp();
  const { theme, mounted, toggleTheme } = useTheme();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);
  const [lang, setLang] = useState<AdminLanguage>("en");
  const [profileOpen, setProfileOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  useEffect(() => {
    setLang(getAdminLanguage());
    setIsMac(
      typeof navigator !== "undefined" &&
        /Mac|iPhone|iPad/.test(navigator.platform)
    );
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    applyBrandCssVars(
      config?.branding?.primaryBrandColor,
      config?.branding?.secondaryAccentColor
    );
  }, [
    config?.branding?.primaryBrandColor,
    config?.branding?.secondaryAccentColor,
  ]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  const toggleLanguage = () => {
    const next: AdminLanguage = lang === "en" ? "hi" : "en";
    setAdminLanguage(next);
    setLang(next);
  };

  const modulesMap = (config?.modules ?? {}) as unknown as Record<
    string,
    boolean | undefined
  >;

  const isModuleDisabledForStudents = (moduleKey?: string): boolean => {
    if (!moduleKey) return false;
    return modulesMap[moduleKey] === false;
  };

  const renderNavGroups = (isCollapsed: boolean) => (
    <nav
      className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-3 py-4"
      aria-label="Main navigation"
    >
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter(
          (item) => !item.superAdminOnly || isSuperAdmin
        );
        if (visibleItems.length === 0) return null;

        return (
          <div key={group.title} className="space-y-1">
            {!isCollapsed && (
              <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                {group.title}
              </p>
            )}
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== "/dashboard" &&
                  pathname.startsWith(`${item.href}/`));
              const disabledForStudents = isModuleDisabledForStudents(
                item.moduleKey
              );

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={
                    isCollapsed
                      ? `${item.label}${
                          disabledForStudents ? " (Disabled for Students)" : ""
                        }`
                      : undefined
                  }
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                    isCollapsed && "justify-center px-0",
                    active
                      ? "bg-[var(--color-brand-primary-soft)] text-[var(--color-brand-primary)] font-semibold dark:text-blue-300"
                      : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#0F172A] dark:hover:text-[#F8FAFC]"
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-[17px] w-[17px] shrink-0" />
                    {!isCollapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </span>

                  {!isCollapsed && disabledForStudents && (
                    <Badge variant="warning" className="px-1.5 py-0 text-[9px]">
                      Off
                    </Badge>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0F172A] dark:text-[#F8FAFC]">
      {/* Desktop Fixed Sidebar (lg+) */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden lg:flex flex-col border-r border-[#E2E8F0] bg-white transition-all duration-200 dark:border-[#334155] dark:bg-[#1E293B]",
          collapsed ? "w-[68px]" : "w-[248px]"
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-[#E2E8F0] dark:border-[#334155]",
            collapsed ? "justify-center px-2" : "justify-between px-4"
          )}
        >
          {!collapsed && (
            <Link href="/dashboard" className="min-w-0">
              <BrandLogo
                instituteName={config?.branding?.instituteName}
                lightLogoUrl={config?.branding?.lightLogoUrl}
                darkLogoUrl={config?.branding?.darkLogoUrl}
                primaryColor={config?.branding?.primaryBrandColor}
                secondaryColor={config?.branding?.secondaryAccentColor}
                size="sm"
              />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#0F172A] dark:hover:text-[#F8FAFC] cursor-pointer"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {renderNavGroups(collapsed)}

        {!collapsed && user && (
          <div className="border-t border-[#E2E8F0] p-3.5 dark:border-[#334155]">
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 dark:border-[#334155] dark:bg-[#0F172A]">
              <p className="truncate text-xs font-semibold">{user.name}</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <Badge variant="default" className="text-[10px]">
                  {user.role}
                </Badge>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile & Tablet Slide-Over Drawer (< lg) */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 flex w-[272px] max-w-[85vw] flex-col border-r border-[#E2E8F0] bg-white dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] px-4 dark:border-[#334155]">
              <Link href="/dashboard" className="min-w-0">
                <BrandLogo
                  instituteName={config?.branding?.instituteName}
                  lightLogoUrl={config?.branding?.lightLogoUrl}
                  darkLogoUrl={config?.branding?.darkLogoUrl}
                  primaryColor={config?.branding?.primaryBrandColor}
                  secondaryColor={config?.branding?.secondaryAccentColor}
                  size="sm"
                />
              </Link>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#0F172A]"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {renderNavGroups(false)}

            {user && (
              <div className="border-t border-[#E2E8F0] p-3.5 dark:border-[#334155]">
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 dark:border-[#334155] dark:bg-[#0F172A]">
                  <p className="truncate text-xs font-semibold">{user.name}</p>
                  <Badge variant="default" className="mt-1 text-[10px]">
                    {user.role}
                  </Badge>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div
        className={cn(
          "flex min-h-screen flex-col transition-all duration-200 pl-0",
          collapsed ? "lg:pl-[68px]" : "lg:pl-[248px]"
        )}
      >
        {/* Flat Sticky Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-4 sm:px-6 dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="flex flex-1 items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-9 w-full max-w-[380px] items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs sm:text-sm text-[#64748B] hover:border-[#CBD5E1] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#94A3B8] cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  Search students, batches, receipts...
                </span>
              </span>
              <kbd className="hidden sm:inline-block rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
                {isMac ? "⌘K" : "Ctrl+K"}
              </kbd>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* API Language Toggle (EN / हिं) */}
            <button
              type="button"
              onClick={toggleLanguage}
              className="flex h-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-2.5 font-mono text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] cursor-pointer"
              title="Switch API error & response language"
            >
              {lang === "en" ? "EN" : "हिं"}
            </button>

            {/* Theme Toggle */}
            {mounted && (
              <button
                type="button"
                onClick={toggleTheme}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] cursor-pointer"
                aria-label="Toggle Light/Dark theme"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
            )}

            {/* Quick Actions */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 sm:px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                >
                  <Plus className="h-4 w-4 text-[var(--color-brand-primary)]" />
                  <span className="hidden md:inline">Quick Action</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => router.push("/gate")}>
                  <QrCode className="h-4 w-4 text-[#64748B]" />
                  Verify Gate QR
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {canWriteStudentsFees && (
                  <>
                    <DropdownMenuItem
                      onClick={() => router.push("/students?action=add")}
                    >
                      <UserPlus className="h-4 w-4 text-[#64748B]" />
                      Add Student
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/enquiries?action=add")}
                    >
                      <MessageSquare className="h-4 w-4 text-[#64748B]" />
                      Log Enquiry
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/fees?status=OVERDUE")}
                    >
                      <IndianRupee className="h-4 w-4 text-[#64748B]" />
                      Collect Fee / Reminders
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/notices?action=add")}
                    >
                      <Megaphone className="h-4 w-4 text-[#64748B]" />
                      Publish Notice
                    </DropdownMenuItem>
                  </>
                )}
                {canWriteAcademics && (
                  <>
                    <DropdownMenuItem onClick={() => router.push("/batches")}>
                      <CalendarDays className="h-4 w-4 text-[#64748B]" />
                      Create Session / Zoom
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/attendance")}
                    >
                      <ClipboardCheck className="h-4 w-4 text-[#64748B]" />
                      Mark Attendance
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/materials?upload=1")}
                    >
                      <FileUp className="h-4 w-4 text-[#64748B]" />
                      Upload Study Material
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Notifications */}
            <button
              type="button"
              onClick={() => router.push("/notices")}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] cursor-pointer"
              title="Notices"
              aria-label="Notices"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[var(--color-brand-secondary)]" />
            </button>

            {/* Role Badge (desktop) */}
            {user?.role && (
              <Badge variant="neutral" className="hidden xl:inline-flex">
                {user.role}
              </Badge>
            )}

            {/* Account Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2 hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#0F172A] cursor-pointer"
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--color-brand-primary)] text-[11px] font-bold text-white">
                    {(user?.name || "A").charAt(0).toUpperCase()}
                  </div>
                  <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-[#64748B]" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-3 py-2">
                  <p className="text-sm font-semibold">
                    {user?.name || "Admin"}
                  </p>
                  <p className="truncate text-xs text-[#64748B]">
                    {user?.email}
                  </p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setProfileOpen(true)}>
                  <UserCog className="h-4 w-4 text-[#64748B]" />
                  Edit Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setPasswordOpen(true)}>
                  <KeyRound className="h-4 w-4 text-[#64748B]" />
                  Change Password
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => void logout()}
                  className="text-[#DC2626] focus:bg-[#FEF2F2] focus:text-[#DC2626]"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 lg:py-6">
          <Suspense
            fallback={
              <div className="py-12 text-center text-sm text-[#64748B]">
                Loading workspace...
              </div>
            }
          >
            {children}
          </Suspense>
        </main>
      </div>

      <CommandSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <EditProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
      <ChangePasswordDialog
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
      />
    </div>
  );
}
