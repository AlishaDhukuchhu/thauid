"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Hexagon,
  Loader2,
  MapPin,
  Navigation,
  Share2,
  StickyNote,
  Volume2,
  X,
} from "lucide-react";
import type { AddressRecord } from "@/types/address";
import { buildGoogleMapsUrl } from "@/lib/thauid";
import { findDemoAddressClient } from "@/lib/demo-store";

const MiniMap = dynamic(() => import("@/components/MiniMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-200 text-xs font-medium text-slate-500">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
      Loading map…
    </div>
  ),
});

interface AddressCardClientProps {
  code: string;
  initialAddress: AddressRecord | null;
  isDemoMode: boolean;
}

export default function AddressCardClient({
  code,
  initialAddress,
  isDemoMode,
}: AddressCardClientProps) {
  const [address, setAddress] = useState<AddressRecord | null>(initialAddress);
  const [checkingLocal, setCheckingLocal] = useState<boolean>(
    !initialAddress && isDemoMode
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [sharedLink, setSharedLink] = useState(false);
  const [photoZoomed, setPhotoZoomed] = useState(false);

  // In Demo Mode, check browser localStorage for addresses generated on this device
  useEffect(() => {
    if (initialAddress || !isDemoMode) return;
    const found = findDemoAddressClient(code);
    setAddress(found);
    setCheckingLocal(false);
  }, [code, initialAddress, isDemoMode]);

  if (checkingLocal) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-slate-950 px-4 text-slate-300">
        <div className="flex items-center gap-2.5 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-medium ring-1 ring-slate-800">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
          Resolving {code}…
        </div>
      </main>
    );
  }

  if (!address) {
    return (
      <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-slate-950 px-4 py-12 text-center">
        <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400">
            <MapPin className="h-6 w-6" />
          </div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-indigo-400">
            404 • Not Found
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">
            ThauID &ldquo;{code}&rdquo; not found
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Double-check the code or pin a new landmark-anchored address on the map.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-indigo-500"
          >
            <ArrowLeft className="h-4 w-4" />
            Create a ThauID
          </Link>
        </div>
      </main>
    );
  }

  const googleMapsUrl = buildGoogleMapsUrl(address.lat, address.lng);
  const wardLabel = `Ward ${String(address.ward).padStart(2, "0")}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(address.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleShareLink = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    const shareText = `ThauID ${address.code} — ${address.municipality} ${wardLabel}, near ${address.landmark}`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `ThauID ${address.code}`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // Fall through to clipboard copy if user cancels or share fails
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setSharedLink(true);
      window.setTimeout(() => setSharedLink(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <main className="min-h-[100dvh] bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 px-3 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-8">
      <div className="mx-auto max-w-lg space-y-4 lg:max-w-5xl">
        {/* Top Utility Navigation */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-700/70 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-200 backdrop-blur-md transition hover:border-slate-600 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Pin New ThauID
          </Link>

          <div className="flex items-center gap-2">
            {isDemoMode ? (
              <span className="rounded-xl border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-semibold text-indigo-300">
                Demo Record
              </span>
            ) : null}
            <a
              href={`/api/resolve/${encodeURIComponent(address.code)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700/70 bg-slate-900/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-indigo-500/50 hover:text-white"
              title="View Developer JSON API"
            >
              <Code2 className="h-3.5 w-3.5 text-indigo-400" />
              JSON
            </a>
          </div>
        </div>

        {/* Main Glassmorphic Address Card */}
        <article className="overflow-hidden rounded-3xl border border-white/15 bg-white/95 shadow-2xl backdrop-blur-md lg:grid lg:grid-cols-12">
          {/* Mini Interactive MapLibre Map */}
          <div className="relative h-56 w-full bg-slate-200 sm:h-72 lg:col-span-7 lg:h-full lg:min-h-[540px]">
            <MiniMap
              lat={address.lat}
              lng={address.lng}
              h3Index={address.h3_index}
            />
            <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-slate-900/80 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>
                {address.municipality} • {wardLabel}
              </span>
            </div>
          </div>

          <div className="space-y-5 p-5 sm:p-6 lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
            {/* Large ThauID Header + Quick Copy & Share */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-600">
                    Verified ThauID Gate Code
                  </p>
                  <h1 className="mt-0.5 font-mono text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                    {address.code}
                  </h1>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                  <Hexagon className="h-5 w-5" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50/50 active:scale-[0.98]"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      <span className="text-emerald-700">Code Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-slate-500" />
                      <span>Copy Code</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleShareLink}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50/50 active:scale-[0.98]"
                >
                  {sharedLink ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      <span className="text-emerald-700">Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="h-4 w-4 text-slate-500" />
                      <span>Share Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Prominent Primary CTA: Open in Google Maps */}
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-5 py-4 text-base font-bold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-700 active:scale-[0.99]"
            >
              <Navigation className="h-5 w-5" />
              <span>Open in Google Maps</span>
              <ExternalLink className="h-4 w-4 opacity-80" />
            </a>

            {/* Landmark & Entrance Details */}
            <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-100/80 text-indigo-700">
                  <MapPin className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Nearest Chowk / Landmark
                  </p>
                  <p className="mt-0.5 text-sm font-semibold leading-snug text-slate-900">
                    {address.landmark}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {address.municipality}, {wardLabel}, Nepal
                  </p>
                </div>
              </div>

              {address.note ? (
                <div className="flex items-start gap-3 border-t border-slate-200/70 pt-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200/70 text-slate-700">
                    <StickyNote className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Gate / Entrance Note
                    </p>
                    <p className="mt-0.5 text-sm leading-snug text-slate-800">
                      {address.note}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Inline Audio Player for 5-Second Voice Note */}
            {address.audio_url ? (
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
                <div className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-700">
                  <Volume2 className="h-4 w-4" />
                  <span>Voice Gate Directions</span>
                </div>
                <audio
                  src={address.audio_url}
                  controls
                  preload="metadata"
                  className="h-10 w-full"
                />
              </div>
            ) : null}

            {/* Compressed Gate Photo */}
            {address.photo_url ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Gate / Entrance Photo
                </p>
                <button
                  type="button"
                  onClick={() => setPhotoZoomed(true)}
                  className="group relative block w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 text-left"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={address.photo_url}
                    alt={`Gate entrance for ${address.code}`}
                    className="h-56 w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                    Tap to zoom
                  </span>
                </button>
              </div>
            ) : null}

            {/* Precision Spatial Metadata Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 font-mono text-[11px] text-slate-500">
              <span>
                GPS: {address.lat.toFixed(6)}, {address.lng.toFixed(6)}
              </span>
              <span>H3-12: {address.h3_index}</span>
            </div>
          </div>
        </article>
      </div>

      {/* Fullscreen Photo Lightbox */}
      {photoZoomed && address.photo_url ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Gate photo enlarged"
          onClick={() => setPhotoZoomed(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setPhotoZoomed(false)}
            aria-label="Close enlarged photo"
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={address.photo_url}
            alt={`Gate entrance for ${address.code}`}
            className="max-h-[85dvh] max-w-full rounded-2xl object-contain shadow-2xl"
          />
        </div>
      ) : null}
    </main>
  );
}
