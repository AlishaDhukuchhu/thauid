import type { AddressRecord } from "@/types/address";
import { computeH3Index } from "@/lib/thauid";

const STORAGE_KEY = "thauid:demo:v1";

/**
 * Built-in sample addresses so `/id/[code]` and `/api/resolve/[code]`
 * can be previewed immediately before Supabase is configured.
 */
export const BUILTIN_DEMO_ADDRESSES: readonly AddressRecord[] = [
  {
    id: "demo-bkt-05",
    code: "BKT-05-4K9A",
    h3_index: computeH3Index(27.67102, 85.42981),
    lat: 27.67102,
    lng: 85.42981,
    municipality: "Bhaktapur",
    ward: 5,
    landmark: "Taumadhi Square, south of Nyatapola Temple",
    note: "Carved wooden door beside the pottery courtyard, ring bell twice.",
    photo_url: null,
    audio_url: null,
    created_at: "2026-01-15T09:30:00.000Z",
  },
  {
    id: "demo-ktm-16",
    code: "KTM-16-8M2P",
    h3_index: computeH3Index(27.71724, 85.31215),
    lat: 27.71724,
    lng: 85.31215,
    municipality: "Kathmandu",
    ward: 16,
    landmark: "Sorhakhutte Chowk, 40m east toward Paknajol",
    note: "Dark slate sliding gate opposite the bakery.",
    photo_url: null,
    audio_url: null,
    created_at: "2026-01-16T11:15:00.000Z",
  },
];

export function findBuiltinDemoAddress(code: string): AddressRecord | null {
  const normalized = code.trim().toUpperCase();
  return BUILTIN_DEMO_ADDRESSES.find((item) => item.code.toUpperCase() === normalized) ?? null;
}

export function saveDemoAddress(record: AddressRecord): void {
  if (typeof window === "undefined") return;
  try {
    const existing = readLocalDemoAddresses();
    const filtered = existing.filter(
      (item) => item.code.toUpperCase() !== record.code.toUpperCase()
    );
    // Keep at most 15 demo items to stay comfortably within localStorage limits
    const next = [record, ...filtered].slice(0, 15);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

export function readLocalDemoAddresses(): AddressRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AddressRecord[]) : [];
  } catch {
    return [];
  }
}

export function findDemoAddressClient(code: string): AddressRecord | null {
  const normalized = code.trim().toUpperCase();
  const local = readLocalDemoAddresses().find(
    (item) => item.code.toUpperCase() === normalized
  );
  if (local) return local;
  return findBuiltinDemoAddress(normalized);
}
