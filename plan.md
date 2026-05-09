## Playmail MVP plan (executable checklist)

### Milestone 0 — Skeleton
- [ ] Create `index.html`, `listen.html`, `style.css`, `app.js`, `images/`
- [ ] Add `.env.example` for Supabase config

### Milestone 1 — UI
- [ ] Home tab: title/tagline, Discman default, 3-step explainer, “start recording”
- [ ] Record tab: Discman preview, skin selector (5), background dots (6), note textarea
- [ ] Preview tab: smaller Discman, note preview, play bar UI, share link UI

### Milestone 2 — Recording (local)
- [ ] Implement hold-to-record with pointer events
- [ ] Timer UI
- [ ] Save the recorded blob in memory; enable local playback in preview
- [ ] Handle errors: permissions denied, empty recording

### Milestone 3 — Supabase upload + share
- [ ] Upload audio blob to Storage bucket `audio`
- [ ] Insert `postcards` row with `expires_at = now + 30 days`
- [ ] Generate share link: `/listen.html?id=<uuid>`
- [ ] Copy button works

### Milestone 4 — Recipient page
- [ ] Parse query param `id`
- [ ] Fetch postcard row from Supabase
- [ ] If missing: show friendly error
- [ ] If expired: show expired UI and disable play
- [ ] Else: render skin/bg/note and play audio (CD spins)

### Milestone 5 — Polish
- [ ] Waveform animation tied to play state
- [ ] “Send via” buttons (basic share intents)
- [ ] Mobile UX tweaks

### Acceptance checks
- [ ] On mobile Safari + Chrome: hold-to-record works reliably
- [ ] Shared link works from an incognito window
- [ ] Expired link blocks playback (runtime gating)

