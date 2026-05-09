# Discman

Voice postcard web app. Record a short message, style it with a retro Discman skin, share a link. Recipient opens the link and plays it back.

**Live site:** https://discman-voice.netlify.app/  
**GitHub:** https://github.com/YungLien/discman

---

### Files
- `index.html` — home + record + preview (tab-based single page)
- `listen.html` — recipient listen page
- `app.js` — recording + Supabase upload/fetch + UI state
- `listen.js` — listen page logic
- `style.css` — all styles
- `config.js` — Supabase credentials (fill in your own if self-hosting)
- `config.example.js` — template for config.js
- `supabase.sql` — table + RLS policies
- `storage_policies.sql` — Supabase storage bucket policies
- `images/` — Discman skins (`pink.jpg`, `lavender.jpg`, `mint.jpg`, `blue.jpg`, `amber.jpg`)

---

### Supabase setup (if self-hosting)
1. Create a project in Supabase.
2. Create a **Storage bucket** named `audio` with **public read**.
3. Run `supabase.sql` in the SQL editor.
4. Get your `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
5. Copy `config.example.js` → `config.js` and fill in your credentials.

### Run locally
```bash
python3 -m http.server 5174
```
Then open `http://localhost:5174`.
