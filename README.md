## Playmail (discman)

### What this is
Voice postcard web app. Record a short message, style it, share a link. Recipient opens the link and plays it in a Discman UI.

### Files
- `index.html`: home + record + preview (tab-based single page)
- `listen.html`: recipient page
- `style.css`: styles
- `app.js`: recording + Supabase upload/fetch + UI state
- `supabase.sql`: table + minimal RLS policies
- `images/`: Discman skins (`pink.jpg`, `lavender.jpg`, `mint.jpg`, `blue.jpg`, `amber.jpg`)

### Supabase setup (MVP)
1. Create a project in Supabase.
2. Create a **Storage bucket** named `audio` with **public read**.
3. Run `supabase.sql` in the SQL editor.
4. Get your `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
5. Fill `config.js` (or copy `config.example.js` → `config.js`) with your Supabase URL + anon key.
6. (Optional) Copy `.env.example` → `.env` for your own reference (do not commit `.env`).

### Run locally
Use any static server (so `listen.html` can fetch and audio can play).


Example:
```bash
python3 -m http.server 5174
```

Then open `http://localhost:5174`.

