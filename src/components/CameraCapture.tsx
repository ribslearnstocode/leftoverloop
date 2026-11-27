"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Loader2, RefreshCw, SwitchCamera, X } from "lucide-react";

type Facing = "user" | "environment";

/**
 * Live camera capture using getUserMedia. Shows a mirrored selfie preview,
 * a 3-second countdown, and returns the captured frame as a canvas.
 * Requires HTTPS (or localhost) — GitHub Pages and Cloudflare both qualify.
 */
export function CameraCapture({ onCapture, onClose }: { onCapture: (canvas: HTMLCanvasElement) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<Facing>("user");
  const [status, setStatus] = useState<"starting" | "ready" | "error">("starting");
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [canSwitch, setCanSwitch] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus("error");
        setError("Your browser doesn't support live camera capture. Please upload a photo instead.");
        return;
      }
      stop();
      setStatus("starting");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!cancelled) {
          setCanSwitch(devices.filter((d) => d.kind === "videoinput").length > 1);
          setStatus("ready");
          setError(null);
        }
      } catch (e) {
        if (cancelled) return;
        const name = (e as DOMException)?.name;
        setStatus("error");
        setError(
          name === "NotAllowedError"
            ? "Camera access was blocked. Allow camera access in your browser's address bar, or upload a photo instead."
            : name === "NotFoundError" || name === "OverconstrainedError"
              ? "No camera was found on this device. Please upload a photo instead."
              : name === "NotReadableError"
                ? "Your camera is being used by another app. Close it and try again."
                : "Couldn't start the camera. Please upload a photo instead.",
        );
      }
    }
    void start();
    return () => {
      cancelled = true;
      stop();
    };
  }, [facing, attempt, stop]);

  const capture = useCallback(() => {
    const video = videoRef.current;
    // Ignore placeholder frames some cameras emit before the stream is ready.
    if (!video || video.videoWidth < 64 || video.videoHeight < 64) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d")!;
    // Save the selfie the way the user saw it in the mirrored preview.
    if (facing === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    stop();
    onCapture(canvas);
  }, [facing, onCapture, stop]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      capture();
      return;
    }
    const t = window.setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [countdown, capture]);

  return (
    <div className="space-y-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-forest-950">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          aria-label="Live camera preview"
          className={`h-full w-full object-cover ${facing === "user" ? "-scale-x-100" : ""} ${status === "ready" ? "" : "opacity-0"}`}
        />
        {status === "starting" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-cream-100" role="status">
            <Loader2 className="h-8 w-8 animate-spin" aria-hidden />
            <span className="text-sm">Starting camera… allow access if your browser asks.</span>
          </div>
        )}
        {status === "error" && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-cream-100" role="alert">
            {error}
          </div>
        )}
        {countdown !== null && countdown > 0 && (
          <div className="absolute inset-0 flex items-center justify-center" aria-live="assertive">
            <span className="font-display text-8xl font-semibold text-white drop-shadow-lg">{countdown}</span>
          </div>
        )}
        {status === "ready" && countdown === null && (
          <div className="pointer-events-none absolute inset-[12%] rounded-[45%] border-2 border-dashed border-white/50" aria-hidden />
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {status === "ready" && (
          <>
            <button type="button" className="btn-primary flex-1 !py-3" onClick={capture} disabled={countdown !== null}>
              <Camera className="h-4 w-4" aria-hidden /> Take photo
            </button>
            <button type="button" className="btn-secondary" onClick={() => setCountdown(3)} disabled={countdown !== null} title="Take the photo after a 3-second countdown">
              3s timer
            </button>
            {canSwitch && (
              <button type="button" className="btn-secondary !px-3" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} aria-label="Switch camera" disabled={countdown !== null}>
                <SwitchCamera className="h-4 w-4" aria-hidden />
              </button>
            )}
          </>
        )}
        {status === "error" && (
          <button type="button" className="btn-secondary flex-1" onClick={() => setAttempt((a) => a + 1)}>
            <RefreshCw className="h-4 w-4" aria-hidden /> Try again
          </button>
        )}
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            stop();
            onClose();
          }}
        >
          <X className="h-4 w-4" aria-hidden /> Cancel
        </button>
      </div>
    </div>
  );
}
