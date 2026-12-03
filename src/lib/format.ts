

export function formatINRFromPaise(paise: number | null | undefined): string {
  const rupees = Math.round((paise ?? 0) / 100);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(rupees);
}
export function formatINR(paise: number | null | undefined, compact = false): string {
  const value = (paise ?? 0) / 100;
  if (compact) {
    if (value >= 10000000) {
      return `₹${(value / 10000000).toFixed(2).replace(/\.00$/, "")}Cr`;
    }
    if (value >= 100000) {
      return `₹${(value / 100000).toFixed(2).replace(/\.00$/, "")}L`;
    }
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function rupeesToPaise(rupees: number | string): number {
  const num = typeof rupees === "string" ? parseFloat(rupees) : rupees;
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function paiseToRupees(paise: number | null | undefined): number {
  return Math.round((paise ?? 0) / 100);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatTimeRange(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return "";
  const opts: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hour12: true };
  return `${s.toLocaleTimeString("en-US", opts)} - ${e.toLocaleTimeString("en-US", opts)}`;
}

export function formatMonthShort(ym: string): string {
  const parts = ym.split("-");
  if (parts.length < 2) return ym;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const d = new Date(year, month, 1);
  return d.toLocaleDateString("en-US", { month: "short" });
}

export function resolveAssetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
    return url;
  }
  const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";
  const origin = apiBase.replace(/\/api\/v1\/?$/, "");
  return `${origin}${url.startsWith("/") ? "" : "/"}${url}`;
}

export function formatFileSize(bytes: number | null | undefined): string {
  const size = bytes ?? 0;
  if (size <= 0) return "0 KB";
  if (size < 1024) return `${size} B`;
  const kb = size / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 10 ? 1 : 2).replace(/\.0$/, "")} MB`;
}

export function formatDateIST(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDurationSeconds(seconds: number | null | undefined): string {
  const total = Math.max(0, Math.floor(seconds ?? 0));
  if (!total) return "—";
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}
