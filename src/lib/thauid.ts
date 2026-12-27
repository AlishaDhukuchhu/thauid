import { latLngToCell } from "h3-js";
import { getMunicipalityByName } from "@/lib/municipalities";

/**
 * Unambiguous 32-character alphabet (omits 0/O and 1/I/L)
 * so riders and residents can read ThauID codes clearly over phone calls.
 */
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const H3_RESOLUTION = 12; // ~3m precision (~307 m^2 hexagon, ~3.2m edge length)

/**
 * Compute H3 Resolution 12 cell index from latitude & longitude.
 */
export function computeH3Index(lat: number, lng: number): string {
  return latLngToCell(lat, lng, H3_RESOLUTION);
}

/**
 * Deterministic 4-character hash from an H3 Resolution 12 index using FNV-1a 32-bit.
 * Maps to 32^4 = 1,048,576 distinct 4-char codes per ward.
 */
export function hashH3ToFourChars(h3Index: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < h3Index.length; i++) {
    hash ^= h3Index.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  let value = hash >>> 0;
  let result = "";
  for (let i = 0; i < 4; i++) {
    result = CODE_ALPHABET[value & 31] + result;
    value >>>= 5;
  }
  return result;
}

export interface GeneratedThauID {
  code: string;
  h3Index: string;
  cityCode: string;
  wardPadded: string;
  shortHash: string;
}

/**
 * Generate a ThauID in format: [CITY]-[WARD]-[4-CHAR-HASH]
 * Example: BKT-05-4K9A
 */
export function generateThauID(
  municipalityName: string,
  ward: number,
  lat: number,
  lng: number
): GeneratedThauID {
  const muni = getMunicipalityByName(municipalityName);
  const clampedWard = Math.min(32, Math.max(1, Math.round(ward) || 1));
  const wardPadded = String(clampedWard).padStart(2, "0");
  const h3Index = computeH3Index(lat, lng);
  const shortHash = hashH3ToFourChars(h3Index);

  return {
    code: `${muni.code}-${wardPadded}-${shortHash}`,
    h3Index,
    cityCode: muni.code,
    wardPadded,
    shortHash,
  };
}

export function normalizeThauIDCode(raw: string): string {
  return decodeURIComponent(raw).trim().toUpperCase();
}

export function buildGoogleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
}
