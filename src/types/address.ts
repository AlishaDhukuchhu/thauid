export interface AddressRecord {
  id: string;
  code: string;
  h3_index: string;
  lat: number;
  lng: number;
  municipality: string;
  ward: number;
  landmark: string;
  note: string | null;
  photo_url: string | null;
  audio_url: string | null;
  created_at: string;
}

export interface ResolveAddressResponse {
  code: string;
  h3_index: string;
  lat: number;
  lng: number;
  municipality: string;
  ward: number;
  landmark: string;
  note: string | null;
  photo_url: string | null;
  audio_url: string | null;
  google_maps_url: string;
}
