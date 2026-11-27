"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Download, Loader2, Mail, RotateCcw, Share2, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import { IMAGE_TYPES } from "@/lib/validation";
import { NotConfigured } from "./States";
import { CameraCapture } from "./CameraCapture";

type Result = { image: string; mimeType: string; token: string };

type Photo = { base64: string; dataUrl: string };

/** Resizes to ≤1024px and re-encodes as JPEG (also strips EXIF/GPS metadata). */
function encodePhoto(source: CanvasImageSource, width: number, height: number): Photo {
  const scale = Math.min(1, 1024 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
  return { dataUrl, base64: dataUrl.split(",")[1] };
}

async function prepareFile(file: File): Promise<Photo> {
  const bitmap = await createImageBitmap(file);
  try {
    return encodePhoto(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

async function invokeError(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response })?.context;
  if (ctx && typeof ctx.json === "function") {
    try {
      const body = await ctx.json();
      if (body?.error) return body.error as string;
    } catch {
      /* fall through */
    }
  }
  const msg = (error as Error)?.message ?? "";
  if (/Failed to send a request|Failed to fetch/i.test(msg)) return "Couldn't reach the AI service. Check your connection, or the feature may not be deployed yet.";
  return msg || "Something went wrong. Please try again.";
}

export function DailyFoodEffect() {
  const [original, setOriginal] = useState<Photo | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [email, setEmail] = useState("");
  const [emailState, setEmailState] = useState<{ busy?: boolean; ok?: boolean; error?: string }>({});
  const [canShare, setCanShare] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // navigator.share is only known in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  if (!isSupabaseConfigured) return <NotConfigured />;

  const resultUrl = result ? `data:${result.mimeType};base64,${result.image}` : null;

  async function onFile(file: File | undefined) {
    setError(null);
    setResult(null);
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type) && !/heic|heif/i.test(file.type)) return setError("Please choose a JPEG, PNG or WebP photo.");
    if (file.size > 15 * 1024 * 1024) return setError("That photo is over 15 MB. Please choose a smaller one.");
    try {
      setOriginal(await prepareFile(file));
      setCameraOpen(false);
    } catch {
      setError("We couldn't read that image. Try a JPEG or PNG photo.");
    }
  }

  async function transform() {
    if (!original) return;
    if (!consent) return setError("Please tick the box to confirm this is your photo.");
    setBusy(true);
    setError(null);
    setEmailState({});
    const { data, error } = await getSupabase().functions.invoke("daily-food-effect", {
      body: { image: original.base64, mimeType: "image/jpeg", consent: true },
    });
    setBusy(false);
    if (error) return setError(await invokeError(error));
    if (!data?.image) return setError("The AI didn't return an image. Please try again.");
    setResult(data as Result);
  }

  async function sendEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!result) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setEmailState({ error: "Enter a valid email address." });
    setEmailState({ busy: true });
    const { error } = await getSupabase().functions.invoke("share-daily-food-effect", {
      body: { email: email.trim(), image: result.image, mimeType: result.mimeType, token: result.token },
    });
    setEmailState(error ? { error: await invokeError(error) } : { ok: true });
  }

  async function share() {
    if (!resultUrl || !result) return;
    try {
      const blob = await (await fetch(resultUrl)).blob();
      const file = new File([blob], `daily-food-effect.${result.mimeType.split("/")[1]}`, { type: result.mimeType });
      const payload: ShareData = { title: "What happens if you eat our daily food?", text: "This is me after the campus mess 😅 #LeftoverLoop" };
      if (navigator.canShare?.({ files: [file] })) payload.files = [file];
      await navigator.share(payload);
    } catch {
      /* user cancelled */
    }
  }

  const reset = () => {
    setOriginal(null);
    setResult(null);
    setError(null);
    setEmailState({});
    setEmail("");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Upload */}
      <div className="card space-y-5 p-6">
        <h2 className="flex items-center gap-2 font-sans text-base font-semibold text-forest-900">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest-700 text-xs text-white">1</span> Take or upload your photo
        </h2>
        {cameraOpen ? (
          <CameraCapture
            onCapture={(canvas) => {
              setOriginal(encodePhoto(canvas, canvas.width, canvas.height));
              setCameraOpen(false);
              setResult(null);
              setError(null);
            }}
            onClose={() => setCameraOpen(false)}
          />
        ) : (
          <>
            <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-forest-200 bg-cream-50">
              {original ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={original.dataUrl} alt="Your photo" className="h-full w-full object-cover" />
              ) : (
                <span className="flex flex-col items-center gap-2 p-6 text-center text-muted">
                  <Camera className="h-10 w-10 text-forest-400" aria-hidden />
                  <span className="font-semibold text-forest-800">Take a live selfie or upload a photo</span>
                  <span className="text-xs">A clear, front-facing, well-lit photo works best</span>
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-secondary" onClick={() => setCameraOpen(true)} disabled={busy}>
                <Camera className="h-4 w-4" aria-hidden /> {original ? "Retake" : "Take a live photo"}
              </button>
              <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
                <Upload className="h-4 w-4" aria-hidden /> {original ? "Upload another" : "Upload a photo"}
              </button>
            </div>
          </>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} aria-label="Upload a photo" />

        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-forest-700" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span className="text-muted">
            This is a photo of <strong className="text-ink">me</strong> (or I have the person&apos;s permission), and I&apos;m happy for it to be sent to Google Gemini to make
            the meme.
          </span>
        </label>

        {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <button type="button" className="btn-primary w-full !py-3" onClick={transform} disabled={!original || busy || cameraOpen}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
          {busy ? "Digesting the mess food…" : "Show me my future face"}
        </button>

        <p className="flex items-start gap-2 text-xs text-muted">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest-500" aria-hidden />
          Your photo is resized in your browser (location data removed), processed once by the AI, and never stored by LeftoverLoop.
        </p>
      </div>

      {/* Result */}
      <div className="card space-y-5 p-6">
        <h2 className="flex items-center gap-2 font-sans text-base font-semibold text-forest-900">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest-700 text-xs text-white">2</span> Your daily-food face
        </h2>
        <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl bg-forest-50">
          {resultUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resultUrl} alt="Your photo transformed into a Gigachad meme portrait" className="h-full w-full object-cover" />
          ) : busy ? (
            <span className="flex flex-col items-center gap-3 text-forest-700" role="status">
              <Loader2 className="h-10 w-10 animate-spin" aria-hidden />
              <span className="text-sm font-medium">Eating dal and lifting for 30 days straight…</span>
            </span>
          ) : (
            <span className="p-6 text-center text-sm text-muted">Your transformed photo will appear here.</span>
          )}
        </div>

        {result && resultUrl && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <a href={resultUrl} download={`leftoverloop-daily-food-effect.${result.mimeType.split("/")[1]}`} className="btn-secondary flex-1">
                <Download className="h-4 w-4" aria-hidden /> Download
              </a>
              {canShare && (
                <button type="button" className="btn-secondary flex-1" onClick={share}>
                  <Share2 className="h-4 w-4" aria-hidden /> Share
                </button>
              )}
              <button type="button" className="btn-ghost" onClick={reset}>
                <RotateCcw className="h-4 w-4" aria-hidden /> Start over
              </button>
            </div>

            <form onSubmit={sendEmail} className="space-y-2 rounded-2xl bg-cream-50 p-4" noValidate>
              <label htmlFor="share-email" className="label flex items-center gap-1.5">
                <Mail className="h-4 w-4 text-forest-600" aria-hidden /> Email it to yourself
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="share-email"
                  type="email"
                  autoComplete="email"
                  className="input flex-1"
                  placeholder="you@ashoka.edu.in"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailState({});
                  }}
                  aria-invalid={!!emailState.error}
                />
                <button type="submit" className="btn-primary" disabled={emailState.busy}>
                  {emailState.busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Mail className="h-4 w-4" aria-hidden />} Send
                </button>
              </div>
              {emailState.error && <p role="alert" className="text-sm text-red-700">{emailState.error}</p>}
              {emailState.ok && <p role="status" className="text-sm font-medium text-forest-700">Sent! Check your inbox (and spam folder).</p>}
              <p className="text-xs text-muted">We only use your email to send this one message. It isn&apos;t stored.</p>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
