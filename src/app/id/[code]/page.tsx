import type { Metadata } from "next";
import { cache } from "react";
import AddressCardClient from "@/components/AddressCardClient";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { normalizeThauIDCode } from "@/lib/thauid";
import { findLocalAddressByCode } from "@/lib/local-db";
import type { AddressRecord } from "@/types/address";

interface PageProps {
  params: Promise<{ code: string }>;
}

const fetchAddressByCode = cache(async (rawCode: string): Promise<AddressRecord | null> => {
  const normalized = normalizeThauIDCode(rawCode);
  const supabase = getSupabaseClient();

  if (!supabase) {
    return findLocalAddressByCode(normalized);
  }

  const { data, error } = await supabase
    .from("addresses")
    .select(
      "id, code, h3_index, lat, lng, municipality, ward, landmark, note, photo_url, audio_url, created_at"
    )
    .ilike("code", normalized)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as AddressRecord;
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params;
  const normalized = normalizeThauIDCode(code);
  const address = await fetchAddressByCode(normalized);

  if (!address) {
    return {
      title: `${normalized} — Address Card`,
      description: "Landmark-anchored digital address on ThauID Nepal.",
    };
  }

  return {
    title: `${address.code} (${address.municipality}-${String(address.ward).padStart(2, "0")})`,
    description: `Near ${address.landmark} — ${address.municipality}, Ward ${address.ward}. Open exact 3m gate pin in Google Maps.`,
  };
}

export default async function ShareableAddressPage({ params }: PageProps) {
  const { code } = await params;
  const normalized = normalizeThauIDCode(code);
  const address = await fetchAddressByCode(normalized);
  const demoMode = !isSupabaseConfigured();

  return (
    <AddressCardClient
      code={normalized}
      initialAddress={address}
      isDemoMode={demoMode}
    />
  );
}
