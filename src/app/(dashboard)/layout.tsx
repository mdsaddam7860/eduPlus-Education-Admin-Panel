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
  UserPlus,
  ClipboardCheck,
  IndianRupee,
  Megaphone,
  FileUp,
  KeyRound,
  LogOut,
  UserCog,
  GraduationCap,
} from "lucide-react";
import { useApp } from "@/providers/app-providers";
import { resolveAssetUrl } from "@/lib/format";
import { cn } from "@/lib/utils";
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
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutGrid },
  { label: "Students", href: "/students", icon: Users },
  { label: "Enquiries", href: "/enquiries", icon: MessageSquare },
  { label: "Batches", href: "/batches", icon: CalendarDays },
  { label: "Attendance & Leaves", href: "/attendance", icon: CalendarCheck2 },
  { label: "Exams", href: "/exams", icon: FileText },
  { label: "Study Materials", href: "/materials", icon: BookOpen },
  { label: "Video Lectures", href: "/videos", icon: PlayCircle },
  { label: "Assignments", href: "/assignments", icon: ClipboardList },
  { label: "Doubts Q&A", href: "/doubts", icon: HelpCircle },
  { label: "Gate Check-In", href: "/gate", icon: QrCode },
  { label: "Fees", href: "/fees", icon: Wallet },
  { label: "Notices", href: "/notices", icon: Bell },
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

  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  useEffect(() => {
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

  // Auto-close mobile drawer on navigation
  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.superAdminOnly || isSuperAdmin
  );
  const logoUrl = resolveAssetUrl(config.branding.lightLogoUrl);

  const renderNavLinks = (isCollapsed: boolean) => (
    <nav className="no-scrollbar flex-1 space-y-1 overflow-y-auto px-3 py-3">
      {visibleNav.map((item) => {
        const Icon = item.icon;
        const active =
          pathname === item.href ||
          (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            title={isCollapsed ? item.label : undefined}
            className={cn(
              "flex items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-medium transition-all",
              isCollapsed && "justify-center px-0",
              active
                ? "bg-[var(--color-brand-primary-soft)] text-[var(--color-brand-primary)] font-semibold"
                : "text-gray-600 hover:bg-gray-100/80 hover:text-gray-900"
            )}
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            {!isCollapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-gray-900 overflow-x-hidden">
      {/* Desktop Sidebar (lg and up) */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden lg:flex flex-col border-r border-gray-200/70 bg-white transition-all duration-200",
          collapsed ? "w-[72px]" : "w-[240px]"
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center",
            collapsed ? "justify-center px-2" : "justify-between px-4"
          )}
        >
          {!collapsed && (
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 overflow-hidden"
            >
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={config.branding.instituteName}
                  className="h-8 w-8 shrink-0 rounded-lg object-contain"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-primary)] text-white shadow-xs">
                  <GraduationCap className="h-5 w-5" />
                </div>
              )}
              <span className="truncate font-display text-[17px] font-bold tracking-tight text-gray-900">
                {config.branding.instituteName}
              </span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {renderNavLinks(collapsed)}

        {!collapsed && user && (
          <div className="border-t border-gray-100 p-4">
            <div className="rounded-xl bg-gray-50/90 px-3 py-2.5">
              <p className="truncate text-xs font-semibold text-gray-800">
                {user.name}
              </p>
              <div className="mt-1 flex items-center justify-between">
                <Badge variant="default" className="text-[10px] px-2 py-0">
                  {user.role.replace("_", " ")}
                </Badge>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile & Tablet Slide-Over Sidebar (< lg) */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-gray-950/40 backdrop-blur-[2px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 flex w-[272px] max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-gray-100 px-4">
              <Link
                href="/dashboard"
                className="flex items-center gap-2.5 overflow-hidden"
              >
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={config.branding.instituteName}
                    className="h-8 w-8 shrink-0 rounded-lg object-contain"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-primary)] text-white shadow-xs">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                )}
                <span className="truncate font-display text-[17px] font-bold tracking-tight text-gray-900">
                  {config.branding.instituteName}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {renderNavLinks(false)}

            {user && (
              <div className="border-t border-gray-100 p-4">
                <div className="rounded-xl bg-gray-50/90 px-3 py-2.5">
                  <p className="truncate text-xs font-semibold text-gray-800">
                    {user.name}
                  </p>
                  <div className="mt-1">
                    <Badge variant="default" className="text-[10px] px-2 py-0">
                      {user.role.replace("_", " ")}
                    </Badge>
                  </div>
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
          collapsed ? "lg:pl-[72px]" : "lg:pl-[240px]"
        )}
      >
        {/* Sticky 64px Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-gray-200/60 bg-white/95 px-4 sm:px-6 backdrop-blur-xs">
          <div className="flex flex-1 items-center gap-2.5 min-w-0">
            {/* Hamburger Button (Mobile & Tablet only) */}
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-10 w-full max-w-[440px] items-center justify-between rounded-xl border border-gray-200/90 bg-[#F9FAFB] px-3 sm:px-3.5 text-sm text-gray-400 transition-colors hover:border-gray-300 hover:bg-white cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-4 w-4 shrink-0 text-gray-400" />
                <span className="truncate text-xs sm:text-sm">
                  Search students, batches...
                </span>
              </span>
              <kbd className="hidden sm:inline-block rounded-md border border-gray-200 bg-white px-2 py-0.5 font-mono-code text-[11px] font-medium text-gray-500">
                {isMac ? "⌘K" : "Ctrl+K"}
              </kbd>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white px-2.5 sm:px-3.5 text-sm font-medium text-gray-800 shadow-2xs transition-colors hover:bg-gray-50 cursor-pointer"
                >
                  <Plus className="h-4 w-4 text-gray-600" />
                  <span className="hidden sm:inline">Quick Action</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => router.push("/gate")}>
                  <QrCode className="h-4 w-4 text-gray-500" />
                  Gate QR Check-In
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {canWriteStudentsFees && (
                  <>
                    <DropdownMenuItem
                      onClick={() => router.push("/students?action=add")}
                    >
                      <UserPlus className="h-4 w-4 text-gray-500" />
                      Add New Student
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/enquiries?action=add")}
                    >
                      <MessageSquare className="h-4 w-4 text-gray-500" />
                      Log Enquiry Lead
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/fees?status=OVERDUE")}
                    >
                      <IndianRupee className="h-4 w-4 text-gray-500" />
                      Collect Fee
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/notices?action=add")}
                    >
                      <Megaphone className="h-4 w-4 text-gray-500" />
                      Publish Notice
                    </DropdownMenuItem>
                  </>
                )}
                {canWriteAcademics && (
                  <>
                    <DropdownMenuItem
                      onClick={() => router.push("/attendance")}
                    >
                      <ClipboardCheck className="h-4 w-4 text-gray-500" />
                      Mark Attendance
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/exams?action=add")}
                    >
                      <FileText className="h-4 w-4 text-gray-500" />
                      Create Exam
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/materials?upload=1")}
                    >
                      <FileUp className="h-4 w-4 text-gray-500" />
                      Upload Study Material
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/videos?action=add")}
                    >
                      <PlayCircle className="h-4 w-4 text-gray-500" />
                      Add Video Lecture
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/assignments?action=add")}
                    >
                      <ClipboardList className="h-4 w-4 text-gray-500" />
                      Create Assignment
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <button
              type="button"
              onClick={() => router.push("/notices")}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 cursor-pointer"
              title="Notices & Announcements"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[var(--color-brand-primary)]" />
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex h-10 items-center gap-1.5 rounded-xl px-1.5 sm:px-2 hover:bg-gray-100/80 cursor-pointer"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-brand-primary-soft)] font-display text-xs font-bold text-[var(--color-brand-primary)]">
                    {(user?.name || "A").charAt(0).toUpperCase()}
                  </div>
                  <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-gray-400" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-3 py-2">
                  <p className="text-sm font-semibold text-gray-900">
                    {user?.name || "Admin"}
                  </p>
                  <p className="truncate text-xs text-gray-500">
                    {user?.email}
                  </p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setProfileOpen(true)}>
                  <UserCog className="h-4 w-4 text-gray-500" />
                  Edit Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setPasswordOpen(true)}>
                  <KeyRound className="h-4 w-4 text-gray-500" />
                  Change Password
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => void logout()}
                  className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 lg:py-7">
          <Suspense
            fallback={
              <div className="py-12 text-center text-sm text-gray-400">
                Loading...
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
