# Playmail — Product Requirements Document

## What is it?

Playmail is a voice postcard web app. A user records a short voice message, customises the look, and shares a link. The recipient opens the link and sees an animated Discman (CD player) illustration — pressing play spins the CD and plays the recorded audio.

Think of it as a mixtape for your voice, sent as a link.

---

## Core User Flow

```
Home page → Record page → Listen preview → Copy share link → Friend opens link → Hears message
```

---

## Pages

### 1. Home page (`index.html`)
- App name: **Playmail**
- Tagline: "send a voice postcard"
- Shows the default Discman illustration (Pink skin)
- 3-step explainer: Record / Pick a style / Share the link
- CTA button: "start recording" → goes to Record page

### 2. Record page
- Shows the selected Discman image (updates live when skin is changed)
- **Discman skin selector** — 5 circular thumbnail options (see Skins section)
- **Background color selector** — 6 color dot options
- **Note field** — small textarea for a short message (e.g. "these songs made me think of you...")
- **Hold-to-record button** — press and hold to record voice; release to stop
  - CD spins while recording
  - Timer shows elapsed time
  - Status label changes: "hold to record" → "recording..." → "recorded — ready to share"
- CTA button: "preview and share" → goes to Listen page

### 3. Listen / Preview page
- Shows a smaller Discman with the selected skin
- Displays the note the user typed
- Play bar with: play button + animated waveform + duration
  - CD spins when playing
- Share link box: `playmail.app/s/[id]...` + copy button
- Expiry note: "link expires in 30 days"
- Send via: Messages / Instagram / Email
- "edit recording" button to go back

### 4. Recipient listen page (`listen.html`) — separate page
- Loaded when a friend opens the share link
- Fetches audio + metadata from Supabase by ID from URL
- Shows the Discman skin the sender chose
- Shows the note
- Autoplay or large play button
- CD spins while playing
- No navigation or editing — just the postcard experience

---

## Discman Skins

5 skins, each with a matching background color. Images are saved in the `/images/` folder.

| Key | Filename | Background Color |
|---|---|---|
| Pink | `pink.jpg` | `#FADADD` |
| Lavender | `lavender.jpg` | `#F0EDF8` |
| Mint | `mint.jpg` | `#E8F4EC` |
| Blue | `blue.jpg` | `#E8EFF8` |
| Amber | `amber.jpg` | `#F5EDD8` |

The CD spin overlay is a rainbow iridescent conic-gradient using `mix-blend-mode: screen`, positioned on top of the Discman image. It animates with CSS `@keyframes` rotation when playing or recording.

---

## Visual Style

| Property | Value |
|---|---|
| Vibe | Vintage cute — warm, bright, light. NOT dark mode. |
| Reference | Japanese stationery aesthetic (Hobonichi, Midori, washi tape) |
| Font | DM Sans (Google Fonts) — weight 300, 400, 500 only |
| No emojis | Use geometric shapes or SVG icons instead |
| No serif fonts | Keep everything clean and simple |
| Palette | Warm cream `#FFF8F0`, blush `#FADADD`, butter `#F5E6C8`, caramel `#C9956C`, warm brown `#9B6B4B` |
| Borders | 1px solid with very low opacity (rgba 0,0,0,0.06) |
| Border radius | 8–18px depending on element |
| Background | Changes with selected background dot; defaults to cream `#FFF8F0` |

---

## Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| Frontend | Plain HTML / CSS / JS | Single page, no framework needed |
| Recording | Browser `MediaRecorder` API | Captures mic as .webm blob |
| Storage | Supabase Storage | Free tier, stores audio files |
| Database | Supabase Postgres | Stores postcard metadata |
| Hosting | Vercel or Netlify | Free tier, drag-and-drop deploy |

---

## Supabase Setup

### Storage bucket
- Name: `audio`
- Public read access for share links

### Database table: `postcards`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key, auto-generated |
| `audio_url` | text | Supabase storage URL |
| `note` | text | Optional message from sender |
| `skin` | text | One of: pink, lavender, mint, blue, amber |
| `bg_color` | text | Hex color string |
| `created_at` | timestamp | Auto |
| `expires_at` | timestamp | Set to 30 days after creation |

---

## File Structure

```
discman/
├── index.html          ← Home + Record pages (tab-based single page)
├── listen.html         ← Recipient experience (reads URL param ?id=xxx)
├── style.css           ← All styles
├── app.js              ← Recording logic, Supabase upload, share link generation
├── PRD.md              ← This file
└── images/
    ├── pink.jpg
    ├── lavender.jpg
    ├── mint.jpg
    ├── blue.jpg
    └── amber.jpg
```

---

## Key Behaviours

- **CD spins** using CSS animation (`transform: rotate`) while recording or playing
- **Background color** of the whole page changes when user picks a background dot
- **Skin thumbnail** circles in the selector are cropped circular versions of the full Discman images
- **Share link** is generated from the Supabase row ID: `playmail.app/listen?id=[uuid]`
- **Listen page** reads the `id` query param, fetches the row, renders the postcard
- **No login required** — fully anonymous, link-based sharing
- **30-day expiry** — audio deleted from storage after 30 days

---

## Out of Scope (for now)

- User accounts or login
- Multiple recordings per session
- Comments or replies
- Notifications
- Native mobile app
