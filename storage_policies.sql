-- Storage policies for private bucket uploads (anon can upload, but cannot read)
-- Run this in Supabase SQL Editor.
--
-- Assumptions:
-- - Bucket name: audio
-- - Postcards are uploaded to: postcards/<uuid>.webm

-- Note: Many Supabase projects already have RLS enabled on storage tables.
-- Enabling RLS requires table ownership and may fail with:
--   "must be owner of table objects"
-- So we only create the policy here.

-- Allow anonymous uploads into the audio bucket under postcards/
do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'audio_objects_insert_postcards'
  ) then
    create policy audio_objects_insert_postcards
      on storage.objects
      for insert
      to public
      with check (
        bucket_id = 'audio'
        and (name like 'postcards/%')
      );
  end if;
end $$;

-- Optional: allow anonymous to update/delete ONLY their own objects is not possible without auth.
-- Keep private bucket read-restricted; playback uses signed URLs via Edge Function.

