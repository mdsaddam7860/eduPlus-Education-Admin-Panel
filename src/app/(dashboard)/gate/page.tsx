"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import {
  QrCode,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  SearchCheck,
} from "lucide-react";
import { toast } from "sonner";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { formatDate, formatINR, resolveAssetUrl } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { GateVerifyResponse } from "@/types/api";

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
  }
}

export default function GateQrScannerPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedRef = useRef<string>("");

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraSupported, setCameraSupported] = useState(true);
  const [qrInput, setQrInput] = useState("");
  const [result, setResult] = useState<GateVerifyResponse | null>(null);
  const [history, setHistory] = useState<GateVerifyResponse[]>([]);

  const verifyMutation = useMutation({
    mutationFn: async (qrPayload: string) => {
      const res = await apiClient.post<GateVerifyResponse>("/admin/gate/verify-qr", {
        qrPayload: qrPayload.trim(),
      });
      return res.data;
    },
    onSuccess: (data) => {
      setResult(data);
      setHistory((prev) => [data, ...prev].slice(0, 8));
      if (data.hasOverdueFee) {
        toast.warning(`${data.student.name} verified — Overdue Fee Alert`);
      } else {
        toast.success(`${data.student.name} (${data.student.rollNo}) verified`);
      }
      setQrInput("");
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Invalid or expired QR ID card"));
    },
  });

  const stopCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraSupported(false);
      toast.error("Camera API unavailable in this browser. Use a USB QR scanner or paste payload.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);

      if (window.BarcodeDetector) {
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        const scanLoop = async () => {
          if (!videoRef.current || !streamRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const raw = codes[0]?.rawValue;
            if (raw && raw !== lastScannedRef.current && !verifyMutation.isPending) {
              lastScannedRef.current = raw;
              verifyMutation.mutate(raw);
              setTimeout(() => {
                lastScannedRef.current = "";
              }, 3000);
            }
          } catch {
            // frame not ready
          }
          rafRef.current = requestAnimationFrame(() => void scanLoop());
        };
        rafRef.current = requestAnimationFrame(() => void scanLoop());
      } else {
        setCameraSupported(false);
        toast.info("Browser lacks native BarcodeDetector. Use a USB scanner gun or paste payload.");
      }
    } catch {
      toast.error("Camera permission denied or no webcam found.");
    }
  };

  const photoUrl = resolveAssetUrl(result?.student.photoUrl || result?.student.avatarUrl);
  const validTill = result?.student.validTill || result?.student.idCardValidTill;
  const batchName = result?.student.batchName || result?.student.batch?.name || "Unassigned";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-gray-900">
          Gate Check-In &amp; ID Verification
        </h1>
        <p className="mt-0.5 text-sm text-gray-500">
          Scan student Digital ID QR codes via webcam or handheld scanner to verify entry and fee status.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Scanner + Manual / Hardware Input */}
        <div className="card-surface p-6 space-y-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-gray-900">QR Scanner</h2>
            {cameraActive ? (
              <Button variant="outline" size="sm" onClick={stopCamera}>
                <CameraOff className="h-3.5 w-3.5" />
                Stop Camera
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => void startCamera()}>
                <Camera className="h-3.5 w-3.5" />
                Start Webcam
              </Button>
            )}
          </div>

          <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl bg-slate-950">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`h-full w-full object-cover ${cameraActive ? "block" : "hidden"}`}
            />
            {!cameraActive && (
              <div className="flex flex-col items-center text-center text-slate-400 px-4">
                <QrCode className="h-10 w-10 mb-2 opacity-70" />
                <p className="text-xs">
                  {cameraSupported
                    ? "Click Start Webcam or scan directly into the box below"
                    : "Use a USB/Bluetooth QR scanner or paste QR payload below"}
                </p>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (qrInput.trim()) verifyMutation.mutate(qrInput);
            }}
            className="space-y-2.5"
          >
            <Input
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="Focus here for USB QR scanner or paste qrPayload..."
              className="font-mono-code text-xs"
              autoFocus
            />
            <Button
              type="submit"
              className="w-full"
              disabled={!qrInput.trim() || verifyMutation.isPending}
            >
              <SearchCheck className="h-4 w-4" />
              {verifyMutation.isPending ? "Verifying ID..." : "Verify Student QR"}
            </Button>
          </form>
        </div>

        {/* Right: Verification Result Card */}
        <div className="space-y-6 lg:col-span-7">
          {result ? (
            <div className="card-surface p-6 space-y-5">
              {result.hasOverdueFee ? (
                <div className="flex items-start gap-3 rounded-2xl bg-[#FEF2F2] p-4 text-[#BE123C]">
                  <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold">Overdue Fee Alert</p>
                    <p className="text-xs mt-0.5 tabular-nums">
                      This student has pending overdue installments
                      {result.overdueAmountPaise
                        ? ` totaling ${formatINR(result.overdueAmountPaise)}`
                        : ""}
                      . Please direct to the Accounts Desk.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 rounded-2xl bg-[#ECFDF5] px-4 py-3 text-sm font-semibold text-[#047857]">
                  <CheckCircle2 className="h-5 w-5" />
                  ID Verified — Cleared for Campus Entry
                </div>
              )}

              <div className="flex flex-wrap items-center gap-5">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={result.student.name}
                    className="h-24 w-24 rounded-2xl object-cover border border-gray-100"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-[var(--color-brand-primary-soft)] font-display text-3xl font-bold text-[var(--color-brand-primary)]">
                    {result.student.name.charAt(0).toUpperCase()}
                  </div>
                )}

                <div className="space-y-1.5">
                  <h3 className="font-display text-2xl font-bold text-gray-900">
                    {result.student.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-gray-100 px-3 py-0.5 font-mono-code text-xs font-medium text-gray-700 tabular-nums">
                      {result.student.rollNo}
                    </span>
                    <Badge variant="default">{batchName}</Badge>
                  </div>
                  <p className="text-xs text-gray-500 tabular-nums">
                    ID Card Valid Till: <strong className="text-gray-800">{formatDate(validTill)}</strong>
                  </p>
                </div>
              </div>

              <div className="flex justify-end border-t border-gray-100 pt-4">
                <Button asChild variant="outline" size="sm">
                  <Link href={`/students/${result.student.id}`}>
                    Open Student 360° Profile
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="card-surface flex h-64 flex-col items-center justify-center p-8 text-center">
              <QrCode className="h-10 w-10 text-gray-300" />
              <p className="mt-3 font-display text-sm font-semibold text-gray-700">
                Ready for Check-In Scan
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Student photo, batch, ID validity, and fee status will appear here instantly.
              </p>
            </div>
          )}

          {history.length > 0 && (
            <div className="card-surface overflow-hidden">
              <div className="border-b border-gray-100 px-5 py-3.5">
                <h3 className="font-display text-sm font-semibold text-gray-900">Recent Scans</h3>
              </div>
              <div className="divide-y divide-gray-100">
                {history.map((item, idx) => (
                  <div key={`${item.student.id}-${idx}`} className="flex items-center justify-between px-5 py-3 text-xs">
                    <div>
                      <span className="font-semibold text-gray-900">{item.student.name}</span>
                      <span className="ml-2 font-mono-code text-gray-500 tabular-nums">
                        {item.student.rollNo}
                      </span>
                    </div>
                    <Badge variant={item.hasOverdueFee ? "danger" : "success"}>
                      {item.hasOverdueFee ? "Overdue Fee" : "Cleared"}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
