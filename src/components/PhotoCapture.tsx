"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import {
  compressGatePhoto,
  formatBytes,
  type CompressedImageResult,
} from "@/lib/image-compress";

interface PhotoCaptureProps {
  value: CompressedImageResult | null;
  onChange: (photo: CompressedImageResult | null) => void;
}

export default function PhotoCapture({ value, onChange }: PhotoCaptureProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Revoke object URL when replaced or unmounted
  useEffect(() => {
    const currentUrl = value?.previewUrl;
    return () => {
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
  }, [value?.previewUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setCompressing(true);
    try {
      const compressed = await compressGatePhoto(file);
      onChange(compressed);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not process gate photo."
      );
    } finally {
      setCompressing(false);
      // Reset input so re-selecting the same file still fires onChange
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  const handleClear = () => {
    setError(null);
    onChange(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Gate / Entrance Photo
        </label>
        <span className="text-[11px] font-medium text-slate-400">
          Auto-compressed WebP (~100KB)
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="sr-only"
        id="gate-photo-input"
      />

      {value ? (
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value.previewUrl}
            alt="Compressed gate preview"
            className="h-36 w-full object-cover"
          />
          <div className="flex items-center justify-between bg-white/95 px-3 py-2 text-xs">
            <div className="flex items-center gap-1.5 font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>
                {formatBytes(value.sizeBytes)} • {value.width}×{value.height}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Retake
              </button>
              <button
                type="button"
                onClick={handleClear}
                aria-label="Remove gate photo"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <label
          htmlFor="gate-photo-input"
          className="flex cursor-pointer items-center justify-between rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 px-4 py-3.5 transition hover:border-indigo-400 hover:bg-indigo-50/40"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              {compressing ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Camera className="h-5 w-5" />
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">
                {compressing ? "Compressing to WebP…" : "Capture or Upload Gate Photo"}
              </p>
              <p className="text-xs text-slate-500">
                Helps riders spot your exact door or gully
              </p>
            </div>
          </div>
          <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200">
            Camera
          </span>
        </label>
      )}

      {error ? (
        <p className="text-xs font-medium text-rose-600">{error}</p>
      ) : null}
    </div>
  );
}
