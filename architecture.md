## Playmail architecture (MVP)

### Goal
Send a “voice postcard” as a shareable link. Sender records audio, customizes style, uploads, then shares a URL. Recipient opens URL and plays it in a Discman-themed UI.

### Non-goals (MVP)
- Accounts/login
- Replies, comments, notifications
- Multiple recordings per session

### Runtime overview
```mermaid
flowchart LR
  SenderBrowser[SenderBrowser] -->|recordAudio(MediaRecorder)| SenderBrowser
  SenderBrowser -->|uploadAudio| SupabaseStorage[SupabaseStorage_audioBucket]
  SenderBrowser -->|insertMetadata| SupabaseDB[SupabasePostgres_postcards]
  RecipientBrowser[RecipientBrowser] -->|fetchMetadataById| SupabaseDB
  RecipientBrowser -->|playAudioFromUrl| SupabaseStorage
```

### Data model
Single table `postcards`:
- `id` uuid (PK)
- `audio_url` text (public URL to Storage object)
- `note` text (optional)
- `skin` text (`pink|lavender|mint|blue|amber`)
- `bg_color` text (hex)
- `created_at` timestamp
- `expires_at` timestamp (`created_at + 30 days`)

### Storage model
- Supabase Storage bucket: `audio`
- Object naming: `postcards/<uuid>.webm` (or `<uuid>.webm`) so DB row ID and file name correlate.

### Key product decisions (MVP)
- **Share link format**: relative URL, ` /listen.html?id=<uuid> `.
- **Expiry enforcement**: “read-time gating”. Recipient page checks `expires_at`; if expired, display “expired” state and disable playback. (Automated deletion is a later milestone.)
- **Audio format**: store `MediaRecorder` output as `.webm` (no transcoding in MVP).

### Security + access
- **Frontend uses Supabase anon key** to upload audio + insert DB row.
- **Audio is publicly readable** so the recipient can play without auth.
- Do not commit real keys; use `.env` locally and set env vars in hosting provider.

### Failure modes (must be handled in UI)
- Mic permission denied or no mic available
- Recording produces empty blob
- Upload fails / network offline
- Invalid or missing `id` in `listen.html`
- Postcard expired (runtime gating)

