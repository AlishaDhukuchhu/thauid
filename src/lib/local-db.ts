import { promises as fs } from "node:fs";
import path from "node:path";
import type { AddressRecord } from "@/types/address";
import { BUILTIN_DEMO_ADDRESSES } from "@/lib/demo-store";

const DB_FILE = process.env.VERCEL
  ? path.join("/tmp", ".thauid-local-db.json")
  : path.join(process.cwd(), ".thauid-local-db.json");

async function readUserRecords(): Promise<AddressRecord[]> {
  try {
    const raw = await fs.readFile(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AddressRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeUserRecords(records: AddressRecord[]): Promise<void> {
  await fs.writeFile(DB_FILE, JSON.stringify(records, null, 2), "utf8");
}

export async function listLocalAddresses(): Promise<AddressRecord[]> {
  const userRecords = await readUserRecords();
  const seen = new Set(userRecords.map((r) => r.code.toUpperCase()));
  const merged = [...userRecords];
  for (const demo of BUILTIN_DEMO_ADDRESSES) {
    if (!seen.has(demo.code.toUpperCase())) {
      merged.push(demo);
    }
  }
  return merged;
}

export async function findLocalAddressByCode(
  code: string
): Promise<AddressRecord | null> {
  const normalized = code.trim().toUpperCase();
  const all = await listLocalAddresses();
  return all.find((item) => item.code.toUpperCase() === normalized) ?? null;
}

export async function searchLocalAddresses(
  query: string
): Promise<AddressRecord[]> {
  const all = await listLocalAddresses();
  const q = query.trim().toLowerCase();
  if (!q) return all.slice(0, 12);

  return all
    .filter((item) => {
      return (
        item.code.toLowerCase().includes(q) ||
        item.landmark.toLowerCase().includes(q) ||
        item.municipality.toLowerCase().includes(q) ||
        (item.note && item.note.toLowerCase().includes(q))
      );
    })
    .slice(0, 12);
}

export async function saveLocalAddress(
  record: AddressRecord
): Promise<AddressRecord> {
  const existing = await readUserRecords();
  const filtered = existing.filter(
    (item) => item.code.toUpperCase() !== record.code.toUpperCase()
  );
  const next = [record, ...filtered];
  await writeUserRecords(next);
  return record;
}
