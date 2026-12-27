import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  listLocalAddresses,
  saveLocalAddress,
  searchLocalAddresses,
} from "@/lib/local-db";
import type { AddressRecord } from "@/types/address";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";

  const supabase = getSupabaseClient();
  if (!supabase) {
    const results = q
      ? await searchLocalAddresses(q)
      : (await listLocalAddresses()).slice(0, 12);
    return NextResponse.json({ addresses: results, mode: "local" });
  }

  let query = supabase
    .from("addresses")
    .select(
      "id, code, h3_index, lat, lng, municipality, ward, landmark, note, photo_url, audio_url, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(12);

  if (q) {
    const safe = q.replace(/[%_,]/g, "");
    query = query.or(
      `code.ilike.%${safe}%,landmark.ilike.%${safe}%,municipality.ilike.%${safe}%,note.ilike.%${safe}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to search addresses.", details: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ addresses: data ?? [], mode: "supabase" });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<AddressRecord>;

    if (
      !body.code ||
      !body.h3_index ||
      typeof body.lat !== "number" ||
      typeof body.lng !== "number" ||
      !body.municipality ||
      typeof body.ward !== "number" ||
      !body.landmark
    ) {
      return NextResponse.json(
        { error: "Missing required address fields." },
        { status: 400 }
      );
    }

    const record: AddressRecord = {
      id: body.id || `local-${Date.now()}`,
      code: body.code.trim().toUpperCase(),
      h3_index: body.h3_index,
      lat: body.lat,
      lng: body.lng,
      municipality: body.municipality,
      ward: body.ward,
      landmark: body.landmark.trim(),
      note: body.note?.trim() || null,
      photo_url: body.photo_url ?? null,
      audio_url: body.audio_url ?? null,
      created_at: body.created_at || new Date().toISOString(),
    };

    const saved = await saveLocalAddress(record);
    return NextResponse.json({ address: saved, mode: "local" }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Failed to save local address.",
        details: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
