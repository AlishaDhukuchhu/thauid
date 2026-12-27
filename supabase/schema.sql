-- ============================================================================
-- ThauID — Supabase Database & Storage Setup
-- Run this script in your Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Enable UUID extension (available by default in Supabase)
create extension if not exists "pgcrypto";

-- 2. Create the `addresses` table
create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  h3_index text not null,
  lat double precision not null,
  lng double precision not null,
  municipality text not null,
  ward integer not null check (ward >= 1 and ward <= 32),
  landmark text not null,
  note text,
  photo_url text,
  audio_url text,
  created_at timestamptz not null default now()
);

-- Fast case-insensitive lookup index for /id/[code] and /api/resolve/[code]
create unique index if not exists addresses_code_lower_idx
  on public.addresses (lower(code));

-- Spatial / administrative lookup index
create index if not exists addresses_h3_index_idx
  on public.addresses (h3_index);

-- 3. Row Level Security (RLS) Policies for MVP
-- Allows anyone to resolve/view an address and create a new ThauID
alter table public.addresses enable row level security;

drop policy if exists "Allow public read access to addresses" on public.addresses;
create policy "Allow public read access to addresses"
  on public.addresses
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert access to addresses" on public.addresses;
create policy "Allow public insert access to addresses"
  on public.addresses
  for insert
  to anon, authenticated
  with check (
    char_length(trim(code)) >= 6
    and char_length(trim(landmark)) >= 2
    and ward >= 1
    and ward <= 32
  );

-- ============================================================================
-- 4. Storage Bucket: `thauid-media`
-- Stores compressed WebP gate photos (~100KB) and 5-second voice notes.
-- If you prefer the Dashboard UI:
--   Storage -> New Bucket -> Name: `thauid-media` -> Public bucket: ON
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'thauid-media',
  'thauid-media',
  true,
  5242880, -- 5 MB max per object
  array[
    'image/webp',
    'image/jpeg',
    'image/png',
    'audio/webm',
    'audio/mp4',
    'audio/ogg',
    'audio/mpeg'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Public read access to media in `thauid-media`
drop policy if exists "Public read thauid-media" on storage.objects;
create policy "Public read thauid-media"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'thauid-media');

-- Public upload access to `thauid-media` for MVP address creation
drop policy if exists "Public upload thauid-media" on storage.objects;
create policy "Public upload thauid-media"
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'thauid-media');
