## Playmail AI rules

### Product constraints (from PRD)
- No dark mode.
- Font: DM Sans (weights 300/400/500 only).
- No emojis. Use geometric shapes or simple SVG icons instead.
- Style: warm, bright, “Japanese stationery” vibe; subtle borders (rgba(0,0,0,0.06)), rounded corners.
- Discman CD overlay: conic-gradient + `mix-blend-mode: screen`, spins while recording or playing.

### Repo conventions
- Plain HTML/CSS/JS only (no framework).
- Files:
  - `index.html`: home + record + preview (tabbed single-page)
  - `listen.html`: recipient page
  - `style.css`: all styling
  - `app.js`: all client logic (recording, UI state, Supabase)
- Keep JS split into small functions; avoid global mutable state except a single `state` object.

### Data + security
- Never hardcode secrets. Supabase URL + anon key must come from config (local `.env` + hosting env vars).
- Never commit `.env` with real credentials.
- Audio files are public-read for anonymous playback via share link.

### UX invariants
- “Hold-to-record”: press & hold to record, release to stop.
- CD spins while recording and while playing.
- Status text transitions: “hold to record” → “recording…” → “recorded — ready to share”.
- Share link is copyable and uses relative format: `/listen.html?id=<uuid>`.
- Recipient experience has no edit/navigation; it’s a postcard.

### Definition of done (MVP)
- Sender can record audio, preview playback, upload to Supabase, and copy a working link.
- Recipient link loads skin/bg/note and plays audio.
- Expired link shows an “expired” state and prevents playback.

