import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const MEDIA_BUCKET = "thauid-media";

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return false;
  if (url.includes("your-project-id") || anonKey.includes("your-anon-public-key")) {
    return false;
  }
  return true;
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;

  if (typeof window !== "undefined") {
    if (!cachedClient) {
      cachedClient = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
      );
    }
    return cachedClient;
  }

  // Fresh stateless client per server request (no shared mutable request state)
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false },
    }
  );
}

/**
 * Upload a Blob/File to the public `thauid-media` bucket and return its public URL.
 */
export async function uploadMediaFile(
  supabase: SupabaseClient,
  path: string,
  blob: Blob,
  contentType: string
): Promise<string> {
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, blob, {
      contentType,
      cacheControl: "31536000",
      upsert: true,
    });

  if (error) {
    throw new Error(`Storage upload failed (${path}): ${error.message}`);
  }

  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
