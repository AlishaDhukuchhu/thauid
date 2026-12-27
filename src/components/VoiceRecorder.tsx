"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Trash2, Volume2 } from "lucide-react";

const MAX_DURATION_MS = 5000;

export interface RecordedAudioResult {
  blob: Blob;
  previewUrl: string;
  mimeType: string;
  durationSec: number;
}

interface VoiceRecorderProps {
  value: RecordedAudioResult | null;
  onChange: (audio: RecordedAudioResult | null) => void;
}

function getSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return "";
}

export default function VoiceRecorder({ value, onChange }: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [remainingMs, setRemainingMs] = useState(MAX_DURATION_MS);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  // Clean up object URL when replaced or unmounted
  useEffect(() => {
    const currentUrl = value?.previewUrl;
    return () => {
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
  }, [value?.previewUrl]);

  // Clean up active recording on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const startRecording = async () => {
    setError(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError("Audio recording is not supported on this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = getSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorderRef.current = recorder;
      startTimeRef.current = Date.now();
      setRemainingMs(MAX_DURATION_MS);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const elapsedSec = Math.min(
          5,
          Math.max(0.5, Number(((Date.now() - startTimeRef.current) / 1000).toFixed(1)))
        );
        const resolvedMime =
          recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: resolvedMime });

        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;

        if (blob.size > 0) {
          onChange({
            blob,
            previewUrl: URL.createObjectURL(blob),
            mimeType: resolvedMime,
            durationSec: elapsedSec,
          });
        }
      };

      recorder.start();
      setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startTimeRef.current;
        const left = Math.max(0, MAX_DURATION_MS - elapsed);
        setRemainingMs(left);
        if (left <= 0) {
          stopRecording();
        }
      }, 80);
    } catch {
      setError("Microphone access denied. You can still save without a voice note.");
    }
  };

  const progressPct = ((MAX_DURATION_MS - remainingMs) / MAX_DURATION_MS) * 100;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          5-Second Voice Note
        </label>
        <span className="text-[11px] font-medium text-slate-400">
          Optional Nepali/English directions
        </span>
      </div>

      {isRecording ? (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-rose-600" />
              </span>
              <span className="text-sm font-semibold text-slate-800">
                Recording… {(remainingMs / 1000).toFixed(1)}s left
              </span>
            </div>

            <button
              type="button"
              onClick={stopRecording}
              className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 active:scale-95"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop
            </button>
          </div>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-indigo-200/70">
            <div
              className="h-full rounded-full bg-indigo-600 transition-[width] duration-75"
              style={{ width: `${Math.min(100, progressPct)}%` }}
            />
          </div>
        </div>
      ) : value ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
              <Volume2 className="h-3.5 w-3.5" />
              <span>Voice note ready ({value.durationSec}s)</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  void startRecording();
                }}
                className="font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Re-record
              </button>
              <button
                type="button"
                onClick={() => onChange(null)}
                aria-label="Remove voice note"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <audio
            src={value.previewUrl}
            controls
            preload="metadata"
            className="h-9 w-full"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={startRecording}
          className="flex w-full items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-left transition hover:border-indigo-400 hover:bg-indigo-50/40 active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Mic className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">
                Record 5s Gate Directions
              </p>
              <p className="text-xs text-slate-500">
                e.g. &ldquo;Take left after blue grocery store&rdquo;
              </p>
            </div>
          </div>
          <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200">
            5s Max
          </span>
        </button>
      )}

      {error ? (
        <p className="text-xs font-medium text-rose-600">{error}</p>
      ) : null}
    </div>
  );
}
