"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  Hexagon,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  DEFAULT_CENTER,
  MUNICIPALITIES,
  getMunicipalityByName,
} from "@/lib/municipalities";
import { generateThauID } from "@/lib/thauid";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  uploadMediaFile,
} from "@/lib/supabase";
import { readLocalDemoAddresses, saveDemoAddress } from "@/lib/demo-store";
import { blobToDataUrl, type CompressedImageResult } from "@/lib/image-compress";
import PhotoCapture from "@/components/PhotoCapture";
import VoiceRecorder, { type RecordedAudioResult } from "@/components/VoiceRecorder";
import type { FlyToTarget } from "@/components/MapPicker";
import type { AddressRecord } from "@/types/address";

const MapPicker = dynamic(() => import("@/components/MapPicker"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-900 text-slate-300">
      <div className="flex items-center gap-2.5 rounded-full bg-slate-800/80 px-4 py-2 text-xs font-semibold">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
        Initializing Nepal Vector Map…
      </div>
    </div>
  ),
});

const WARD_OPTIONS = Array.from({ length: 32 }, (_, i) => i + 1);

export default function CreatePinWorkspace() {
  const router = useRouter();
  const supabaseReady = isSupabaseConfigured();

  // Map coordinates (default: Bhaktapur / Kathmandu Valley)
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: DEFAULT_CENTER[1],
    lng: DEFAULT_CENTER[0],
  });
  const [flyToTarget, setFlyToTarget] = useState<FlyToTarget | null>(null);

  // Sheet & setup banner UI state
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [showSetupBanner, setShowSetupBanner] = useState(!supabaseReady);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupCode, setLookupCode] = useState("");
  const [searchResults, setSearchResults] = useState<AddressRecord[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!lookupOpen) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/addresses?q=${encodeURIComponent(lookupCode.trim())}`
        );
        const data = res.ok
          ? ((await res.json()) as { addresses?: AddressRecord[] })
          : { addresses: [] };
        const serverList = Array.isArray(data.addresses) ? data.addresses : [];

        // Merge browser localStorage demo items so previously created local IDs also appear
        const q = lookupCode.trim().toLowerCase();
        const localItems = readLocalDemoAddresses().filter((item) => {
          if (!q) return true;
          return (
            item.code.toLowerCase().includes(q) ||
            item.landmark.toLowerCase().includes(q) ||
            item.municipality.toLowerCase().includes(q) ||
            (item.note && item.note.toLowerCase().includes(q))
          );
        });

        const seen = new Set<string>();
        const merged: AddressRecord[] = [];
        for (const item of [...serverList, ...localItems]) {
          const key = item.code.toUpperCase();
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(item);
          }
        }

        if (!cancelled) {
          setSearchResults(merged.slice(0, 8));
        }
      } catch {
        if (!cancelled) {
          setSearchResults(readLocalDemoAddresses().slice(0, 8));
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [lookupOpen, lookupCode]);

  // Form fields
  const [municipality, setMunicipality] = useState<string>("Bhaktapur");
  const [ward, setWard] = useState<number>(5);
  const [landmark, setLandmark] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [photo, setPhoto] = useState<CompressedImageResult | null>(null);
  const [audio, setAudio] = useState<RecordedAudioResult | null>(null);

  // Action states
  const [copiedPreview, setCopiedPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Live ThauID derived from municipality + ward + H3 Resolution 12 index
  const generated = useMemo(
    () => generateThauID(municipality, ward, coords.lat, coords.lng),
    [municipality, ward, coords.lat, coords.lng]
  );

  const handleCenterChange = useCallback(
    (next: { lat: number; lng: number }) => {
      setCoords(next);
    },
    []
  );

  const handleMunicipalityChange = (nextName: string) => {
    setMunicipality(nextName);
    const muni = getMunicipalityByName(nextName);
    if (ward > muni.maxWard) {
      setWard(1);
    }
    setFlyToTarget({
      lng: muni.center[0],
      lat: muni.center[1],
      zoom: 14.5,
      nonce: Date.now(),
    });
  };

  const handleCopyPreview = async () => {
    try {
      await navigator.clipboard.writeText(generated.code);
      setCopiedPreview(true);
      window.setTimeout(() => setCopiedPreview(false), 1800);
    } catch {
      // Ignore clipboard failures on insecure contexts
    }
  };

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupCode.trim();
    if (!cleaned) return;

    // Prefer exact code match or top matching search result (e.g. searching by landmark like "Home")
    const exact = searchResults.find(
      (item) => item.code.toUpperCase() === cleaned.toUpperCase()
    );
    const targetCode = exact?.code ?? searchResults[0]?.code ?? cleaned.toUpperCase();
    router.push(`/id/${encodeURIComponent(targetCode)}`);
  };

  const handleGenerateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const trimmedLandmark = landmark.trim();
    if (trimmedLandmark.length < 2) {
      setSubmitError("Please enter the nearest Chowk or Landmark.");
      return;
    }

    setSubmitting(true);

    try {
      const supabase = getSupabaseClient();
      const timestamp = Date.now();
      const safeCode = generated.code.toLowerCase();

      if (supabase) {
        // Upload photo and voice note in parallel for minimal latency
        const [photoUrl, audioUrl] = await Promise.all([
          photo
            ? uploadMediaFile(
                supabase,
                `photos/${safeCode}-${timestamp}.${photo.mimeType.includes("webp") ? "webp" : "jpg"}`,
                photo.blob,
                photo.mimeType
              )
            : Promise.resolve(null),
          audio
            ? uploadMediaFile(
                supabase,
                `audio/${safeCode}-${timestamp}.${audio.mimeType.includes("mp4") ? "m4a" : "webm"}`,
                audio.blob,
                audio.mimeType
              )
            : Promise.resolve(null),
        ]);

        const payload = {
          code: generated.code,
          h3_index: generated.h3Index,
          lat: Number(coords.lat.toFixed(6)),
          lng: Number(coords.lng.toFixed(6)),
          municipality,
          ward,
          landmark: trimmedLandmark,
          note: note.trim() || null,
          photo_url: photoUrl,
          audio_url: audioUrl,
        };

        const { data, error } = await supabase
          .from("addresses")
          .insert(payload)
          .select("code")
          .single();

        if (error) {
          // 23505 = unique violation: this exact 3m gate ThauID already exists
          if (error.code === "23505") {
            router.push(`/id/${encodeURIComponent(generated.code)}`);
            return;
          }
          throw new Error(error.message);
        }

        router.push(`/id/${encodeURIComponent(data?.code ?? generated.code)}`);
        return;
      }

      // Graceful Demo Mode when Supabase env vars are not configured yet
      const [photoDataUrl, audioDataUrl] = await Promise.all([
        photo ? blobToDataUrl(photo.blob) : Promise.resolve(null),
        audio ? blobToDataUrl(audio.blob) : Promise.resolve(null),
      ]);

      const demoRecord: AddressRecord = {
        id: `demo-${timestamp}`,
        code: generated.code,
        h3_index: generated.h3Index,
        lat: Number(coords.lat.toFixed(6)),
        lng: Number(coords.lng.toFixed(6)),
        municipality,
        ward,
        landmark: trimmedLandmark,
        note: note.trim() || null,
        photo_url: photoDataUrl,
        audio_url: audioDataUrl,
        created_at: new Date().toISOString(),
      };

      saveDemoAddress(demoRecord);
      // Persist to local server JSON store so /id/[code], Search, and /api/resolve/[code] work everywhere
      await fetch("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(demoRecord),
      }).catch(() => {});
      router.push(`/id/${encodeURIComponent(demoRecord.code)}`);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Something went wrong while generating your ThauID."
      );
      setSubmitting(false);
    }
  };

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-slate-950">
      {/* Full-bleed Interactive MapLibre Canvas */}
      <MapPicker
        onCenterChange={handleCenterChange}
        flyToTarget={flyToTarget}
        sheetExpanded={sheetExpanded}
      />

      {/* Top Floating Glassmorphic Header */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:pt-4">
        <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-2 lg:max-w-none">
          {/* Brand Pill */}
          <div className="glass-pill pointer-events-auto flex items-center gap-2.5 rounded-2xl px-3.5 py-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <MapPin className="h-4 w-4" strokeWidth={2.5} />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold tracking-tight text-slate-900">
                  ThauID
                </span>
                <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-200/80">
                  Nepal
                </span>
              </div>
              <p className="hidden text-[11px] font-medium text-slate-500 min-[375px]:block">
                H3 Res-12 • ~3m Gate Pin
              </p>
            </div>
          </div>

          {/* Right Action Pills: Lookup + Demo Mode badge */}
          <div className="pointer-events-auto flex items-center gap-2">
            {!supabaseReady ? (
              <button
                type="button"
                onClick={() => setShowSetupBanner((prev) => !prev)}
                className="glass-pill flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-white"
              >
                <Database className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Demo Mode</span><span className="sm:hidden">Demo</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setLookupOpen((prev) => !prev)}
              aria-label="Lookup existing ThauID"
              className="glass-pill flex h-10 w-10 items-center justify-center rounded-2xl text-slate-700 transition hover:bg-white hover:text-indigo-600"
            >
              {lookupOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Smart Lookup Bar (Search by ThauID Code OR Landmark / Note) */}
        {lookupOpen ? (
          <div className="glass-panel pointer-events-auto mx-auto w-full max-w-xl overflow-hidden rounded-2xl lg:ml-auto lg:mr-0 lg:w-[420px]">
            <form
              onSubmit={handleLookupSubmit}
              className="flex items-center gap-2 p-2"
            >
              <Search className="ml-2 h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="text"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="Search ThauID code or landmark (e.g. BKT-05-4K9A, Home)"
                className="w-full bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                autoFocus
              />
              <button
                type="submit"
                className="flex shrink-0 items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                Open
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </form>

            {/* Saved & Matching ThauIDs List */}
            <div className="max-h-60 overflow-y-auto border-t border-slate-200/70 bg-white/75 p-1.5">
              <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <span>
                  {lookupCode.trim() ? "Matching ThauIDs" : "Saved & Demo ThauIDs"}
                </span>
                {searching ? (
                  <Loader2 className="h-3 w-3 animate-spin text-indigo-500" />
                ) : null}
              </div>

              {searchResults.length === 0 ? (
                <p className="px-2.5 py-3 text-center text-xs text-slate-500">
                  No saved ThauID matches &ldquo;{lookupCode}&rdquo;.
                </p>
              ) : (
                <ul className="space-y-1">
                  {searchResults.map((item) => (
                    <li key={item.code}>
                      <button
                        type="button"
                        onClick={() =>
                          router.push(`/id/${encodeURIComponent(item.code)}`)
                        }
                        className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-indigo-50/80"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-extrabold text-indigo-700">
                              {item.code}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">
                              {item.municipality} W-{String(item.ward).padStart(2, "0")}
                            </span>
                          </div>
                          <p className="truncate text-xs text-slate-700">
                            {item.landmark}
                          </p>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}

        {/* Graceful Setup Banner if Supabase env vars are missing */}
        {!supabaseReady && showSetupBanner ? (
          <div className="glass-dark pointer-events-auto mx-auto flex w-full max-w-xl items-start justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-xs lg:ml-auto lg:mr-0 lg:w-[420px]">
            <div className="space-y-0.5 leading-relaxed text-slate-200">
              <p className="font-semibold text-white">
                Running in local Demo Mode (Supabase not configured)
              </p>
              <p className="text-[11px] text-slate-300">
                Map pinning, H3 code generation, WebP compression, and shareable cards work locally. Add{" "}
                <code className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[10px] text-indigo-300">
                  NEXT_PUBLIC_SUPABASE_URL
                </code>{" "}
                &amp;{" "}
                <code className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[10px] text-indigo-300">
                  NEXT_PUBLIC_SUPABASE_ANON_KEY
                </code>{" "}
                in <code className="font-mono text-[10px]">.env.local</code> and run{" "}
                <code className="font-mono text-[10px]">supabase/schema.sql</code> for cloud persistence.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSetupBanner(false)}
              aria-label="Dismiss setup notice"
              className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </header>

      {/* Collapsible Bottom Glassmorphic Sheet */}
      <section
        aria-label="Create ThauID Panel"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-4 lg:inset-x-auto lg:left-4 lg:bottom-4 lg:justify-start lg:p-0"
      >
        <div className="glass-panel pointer-events-auto flex w-full max-w-xl flex-col overflow-hidden rounded-3xl transition-all duration-300 lg:w-[400px] xl:w-[420px]">
          {/* Drag / Toggle Handle + Live ThauID Preview Header */}
          <div className="shrink-0 px-4 pt-2 pb-2.5">
            <button
              type="button"
              onClick={() => setSheetExpanded((prev) => !prev)}
              aria-expanded={sheetExpanded}
              aria-label={sheetExpanded ? "Minimize panel to view map" : "Expand panel to save ThauID"}
              className="mx-auto mb-1.5 flex w-full flex-col items-center py-0.5 focus:outline-none"
            >
              <span className="h-1 w-10 rounded-full bg-slate-300 transition hover:bg-slate-400" />
            </button>

            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <Hexagon className="h-3 w-3 text-indigo-600" />
                  <span>Live ThauID</span>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="font-mono text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                    {generated.code}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPreview}
                    title="Copy ThauID preview"
                    className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600 active:scale-95"
                  >
                    {copiedPreview ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
                <p className="truncate font-mono text-[10px] text-slate-500">
                  {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)} • H3 {generated.h3Index}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSheetExpanded((prev) => !prev)}
                className={`flex shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs font-bold transition active:scale-95 ${
                  sheetExpanded
                    ? "bg-slate-900/10 text-slate-800 hover:bg-slate-900/15"
                    : "bg-indigo-600 text-white shadow-md shadow-indigo-600/25 hover:bg-indigo-700"
                }`}
              >
                <span>{sheetExpanded ? "Minimize" : "Pin & Save"}</span>
                {sheetExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronUp className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Collapsible Form Body */}
          {sheetExpanded ? (
            <form
              onSubmit={handleGenerateSubmit}
              className="sheet-scroll max-h-[min(55dvh,calc(100dvh-10.5rem))] space-y-4 overflow-y-auto border-t border-slate-200/70 px-4 pt-3.5 pb-4 sm:max-h-[min(60dvh,calc(100dvh-11rem))] lg:max-h-[calc(100dvh-13rem)]"
            >
              {/* Municipality + Ward Row */}
              <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-3">
                <div className="min-[360px]:col-span-2 space-y-1.5">
                  <label
                    htmlFor="municipality-select"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Municipality
                  </label>
                  <select
                    id="municipality-select"
                    value={municipality}
                    onChange={(e) => handleMunicipalityChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-2.5 text-sm font-semibold text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {MUNICIPALITIES.map((m) => (
                      <option key={m.code} value={m.name}>
                        {m.name} ({m.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-[360px]:col-span-1 space-y-1.5">
                  <label
                    htmlFor="ward-select"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Ward
                  </label>
                  <select
                    id="ward-select"
                    value={ward}
                    onChange={(e) => setWard(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-2.5 text-sm font-semibold text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {WARD_OPTIONS.map((w) => (
                      <option key={w} value={w}>
                        Ward {String(w).padStart(2, "0")}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Nearest Chowk / Landmark */}
              <div className="space-y-1.5">
                <label
                  htmlFor="landmark-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  Nearest Chowk / Landmark <span className="text-indigo-600">*</span>
                </label>
                <input
                  id="landmark-input"
                  type="text"
                  required
                  maxLength={140}
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="e.g. Taumadhi Square, 30m south of Nyatapola"
                  className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {/* Gate / Entrance Note */}
              <div className="space-y-1.5">
                <label
                  htmlFor="note-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  Gate / Entrance Note{" "}
                  <span className="font-normal normal-case text-slate-400">(optional)</span>
                </label>
                <input
                  id="note-input"
                  type="text"
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Green metal gate next to tailor shop, 2nd floor"
                  className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {/* Gate Photo Upload/Capture */}
              <PhotoCapture value={photo} onChange={setPhoto} />

              {/* 5-Second Voice Note */}
              <VoiceRecorder value={audio} onChange={setAudio} />

              {submitError ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {submitError}
                </div>
              ) : null}

              {/* Primary CTA */}
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving ThauID…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Generate ThauID</span>
                  </>
                )}
              </button>
            </form>
          ) : null}
        </div>
      </section>
    </main>
  );
}
