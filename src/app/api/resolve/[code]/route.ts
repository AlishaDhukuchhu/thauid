import { NextResponse } from "next/server";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { buildGoogleMapsUrl, normalizeThauIDCode } from "@/lib/thauid";
import { findLocalAddressByCode } from "@/lib/local-db";
import type { AddressRecord, ResolveAddressResponse } from "@/types/address";

interface RouteContext {
  params: Promise<{ code: string }>;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function toResolvePayload(record: AddressRecord): ResolveAddressResponse {
  return {
    code: record.code,
    h3_index: record.h3_index,
    lat: record.lat,
    lng: record.lng,
    municipality: record.municipality,
    ward: record.ward,
    landmark: record.landmark,
    note: record.note ?? null,
    photo_url: record.photo_url ?? null,
    audio_url: record.audio_url ?? null,
    google_maps_url: buildGoogleMapsUrl(record.lat, record.lng),
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(_request: Request, context: RouteContext) {
  const { code } = await context.params;
  const normalized = normalizeThauIDCode(code);

  if (!normalized || normalized.length < 4) {
    return NextResponse.json(
      { error: "Invalid ThauID code format.", code: normalized },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const supabase = getSupabaseClient();

  if (!supabase) {
    const localRecord = await findLocalAddressByCode(normalized);
    if (!localRecord) {
      return NextResponse.json(
        {
          error: "ThauID not found.",
          code: normalized,
          hint: "Running in local mode. Create a ThauID first or try BKT-05-4K9A / KTM-16-8M2P.",
        },
        { status: 404, headers: CORS_HEADERS }
      );
    }

    return NextResponse.json(toResolvePayload(localRecord), {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Cache-Control": "no-store",
      },
    });
  }

  const { data, error } = await supabase
    .from("addresses")
    .select(
      "id, code, h3_index, lat, lng, municipality, ward, landmark, note, photo_url, audio_url, created_at"
    )
    .ilike("code", normalized)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to query ThauID registry.", details: error.message },
      { status: 500, headers: CORS_HEADERS }
    );
  }

  if (!data) {
    return NextResponse.json(
      {
        error: "ThauID not found.",
        code: normalized,
        configured: isSupabaseConfigured(),
      },
      { status: 404, headers: CORS_HEADERS }
    );
  }

  return NextResponse.json(toResolvePayload(data as AddressRecord), {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
    },
  });
}
