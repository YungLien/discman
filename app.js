import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SKINS = [
  // `bg` here is used for the color-only palette dot. It should match the Discman tint.
  { key: "pink", label: "Pink", bg: "#E7A7B2", filename: "discman_only_3_nobg.png" },
  { key: "lavender", label: "Lavender", bg: "#A9CDB7", filename: "discman_only_7_nobg.png" }, // green discman
  { key: "mint", label: "Mint", bg: "#86B6D8", filename: "discman_only_5_nobg.png" }, // blue discman
  { key: "blue", label: "Blue", bg: "#B7A1D8", filename: "discman_only_6_nobg.png" }, // purple discman
  { key: "amber", label: "Amber", bg: "#E2BF73", filename: "discman_only_4_nobg.png" },
];

const BG_OPTIONS = [
  { key: "cream", color: "#FFF8F0" },
  { key: "blush", color: "#FADADD" },
  { key: "butter", color: "#F5E6C8" },
  { key: "blue", color: "#E8EFF8" },
  { key: "mint", color: "#E8F4EC" },
  { key: "lav", color: "#F0EDF8" },
];

const state = {
  tab: "record",
  skin: "pink",
  bgColor: "#FFF8F0",
  note: "",
  recording: false,
  stopping: false,
  lastStopAt: 0,
  musicEnabled: true,
  musicVolume: 0.28,
  recordedBlob: null,
  recordedUrl: null,
  audioEl: null,
  recorder: null,
  chunks: [],
  startedAt: 0,
  timerId: null,
  micStream: null,
  audioCtx: null,
  mixDest: null,
  micGain: null,
  musicGain: null,
  musicEl: null, // used only during recording mix graph
  musicNode: null,
  musicPreviewEl: null, // "preview" button audio element
  musicPreviewPlaying: false,
  supabaseUrl: "",
  supabaseAnon: "",
  supabase: null,
  uploadedId: null,
};

function $(id) {
  return document.getElementById(id);
}

function formatTime(totalSec) {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function setAppBg(color) {
  state.bgColor = color;
  $("app").style.background = color;
  document.body.style.background = color;
}

function setSkin(key) {
  state.skin = key;
  const skin = SKINS.find((s) => s.key === key) ?? SKINS[0];
  const src = `./images/${skin.filename}`;
  ["record-disc-img", "preview-disc-img"].forEach((id) => {
    const el = $(id);
    if (el) el.src = src;
  });
}

function setTab(name) {
  state.tab = name;
  document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
  document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));

  $(`page-${name}`).classList.add("active");
  document.querySelector(`.tab[data-tab="${name}"]`)?.classList.add("active");

  if (name === "preview") syncPreview();
}

function syncPreview() {
  state.note = $("note-input").value || "";
  $("preview-note").textContent = state.note || "I want to tell you something…";
  setSkin(state.skin);
  setAppBg(state.bgColor);

  // Reset share UI when coming back.
  $("share-status").textContent = "";
  $("link-box").hidden = true;
  state.uploadedId = null;
}

function setWaveformPaused(paused) {
  const wf = document.querySelector(".play-bar .waveform");
  if (!wf) return;
  wf.classList.toggle("paused", paused);
}

function setSpinning(id, on) {
  const el = $(id);
  if (!el) return;
  el.classList.toggle("spinning", on);
}

function toHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(input) {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return toHex(hash);
}

function getMusicUrl() {
  return "./music/track1.mp3";
}

function setMusicEnabled(on) {
  state.musicEnabled = on;
  const vol = $("music-volume");
  if (vol) vol.disabled = !on;

  // If recording live, toggle gain to avoid restarting the recorder.
  if (state.musicGain) state.musicGain.gain.value = on ? state.musicVolume : 0;
}

function setMusicVolume01(v) {
  const clamped = Math.max(0, Math.min(1, v));
  state.musicVolume = clamped;
  if (state.musicGain && state.musicEnabled) state.musicGain.gain.value = clamped;
  if (state.musicPreviewEl) state.musicPreviewEl.volume = clamped;
}

async function setupMixGraph() {
  // Try to avoid browser auto-leveling that causes voice to pump up/down.
  // Some browsers may ignore these constraints, but it's still worth requesting.
  const micStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
  state.micStream = micStream;

  const ctx = new AudioContext();
  state.audioCtx = ctx;

  const dest = ctx.createMediaStreamDestination();
  state.mixDest = dest;

  const micNode = ctx.createMediaStreamSource(micStream);
  // Light compressor to keep voice level more consistent.
  const micComp = ctx.createDynamicsCompressor();
  micComp.threshold.value = -18;
  micComp.knee.value = 18;
  micComp.ratio.value = 3;
  micComp.attack.value = 0.01;
  micComp.release.value = 0.18;

  const micGain = ctx.createGain();
  micGain.gain.value = 1;
  state.micGain = micGain;
  micNode.connect(micComp).connect(micGain).connect(dest);

  // Background music: mix into recording, and also play to user.
  const musicGain = ctx.createGain();
  musicGain.gain.value = state.musicEnabled ? state.musicVolume : 0;
  state.musicGain = musicGain;

  const musicEl = new Audio(getMusicUrl());
  musicEl.loop = true;
  musicEl.preload = "auto";
  musicEl.crossOrigin = "anonymous";
  state.musicEl = musicEl;

  const musicNode = ctx.createMediaElementSource(musicEl);
  state.musicNode = musicNode;
  musicNode.connect(musicGain);
  musicGain.connect(dest);
  musicGain.connect(ctx.destination);

  // Ensure audio context is running (gesture-triggered by button click).
  if (ctx.state !== "running") await ctx.resume();

  if (state.musicEnabled) {
    try {
      await musicEl.play();
    } catch (e) {
      // If the track is missing or autoplay blocked, fall back to no music.
      setMusicEnabled(false);
      $("share-status").textContent = "Background music couldn't start. Check `music/track1.mp3`.";
    }
  }

  return dest.stream;
}

async function teardownMixGraph() {
  try {
    if (state.musicEl) {
      state.musicEl.pause();
      state.musicEl.currentTime = 0;
    }
  } catch {
    // ignore
  }

  try {
    state.micStream?.getTracks()?.forEach((t) => t.stop());
  } catch {
    // ignore
  }

  try {
    state.musicNode?.disconnect();
    state.musicGain?.disconnect();
    state.micGain?.disconnect();
    state.mixDest?.disconnect();
  } catch {
    // ignore
  }

  try {
    await state.audioCtx?.close();
  } catch {
    // ignore
  }

  state.micStream = null;
  state.audioCtx = null;
  state.mixDest = null;
  state.micGain = null;
  state.musicGain = null;
  state.musicEl = null;
  state.musicNode = null;
}

function ensureAudio() {
  if (state.audioEl) return state.audioEl;
  state.audioEl = new Audio();
  state.audioEl.preload = "metadata";
  state.audioEl.addEventListener("loadedmetadata", () => {
    $("dur").textContent = formatTime(Math.round(state.audioEl.duration || 0));
  });
  state.audioEl.addEventListener("ended", () => {
    setPlayUi(false);
  });
  return state.audioEl;
}

function setPlayUi(playing) {
  const icon = $("play-icon");
  if (!icon) return;
  if (playing) {
    icon.setAttribute("d", "M1 1H4V11H1V1ZM6 1H9V11H6V1Z");
    setSpinning("preview-cd", true);
    setWaveformPaused(false);
  } else {
    icon.setAttribute("d", "M1 1L9 6L1 11V1Z");
    setSpinning("preview-cd", false);
    setWaveformPaused(true);
  }
}

async function togglePlay() {
  if (!state.recordedUrl) return;
  const a = ensureAudio();
  if (a.src !== state.recordedUrl) a.src = state.recordedUrl;

  if (a.paused) {
    await a.play();
    setPlayUi(true);
  } else {
    a.pause();
    setPlayUi(false);
  }
}

function setRecUi(mode) {
  const btn = $("rec-btn");
  const dot = $("rec-dot");
  const lbl = $("rec-label");

  btn.classList.toggle("recording", mode === "recording");
  dot.classList.toggle("recording", mode === "recording");
  setSpinning("record-cd", mode === "recording");

  if (mode === "idle") {
    lbl.textContent = "Press to record";
    lbl.style.color = "var(--light)";
    $("rec-timer").textContent = "";
    $("cta-preview").disabled = true;
  }
  if (mode === "recording") {
    lbl.textContent = "recording...";
    lbl.style.color = "#E8635A";
    $("cta-preview").disabled = true;
  }
  if (mode === "recorded") {
    lbl.textContent = "recorded — ready to share";
    lbl.style.color = "var(--caramel)";
    $("cta-preview").disabled = false;
  }
}

async function startRecording() {
  if (state.recording || state.stopping) return;
  state.recording = true;
  state.chunks = [];
  state.startedAt = Date.now();
  setRecUi("recording");

  // Stop preview playback if user starts recording.
  try {
    if (state.musicPreviewEl) state.musicPreviewEl.pause();
  } catch {}

  const mixedStream = await setupMixGraph();
  const recorder = new MediaRecorder(mixedStream, { mimeType: "audio/webm" });
  state.recorder = recorder;

  recorder.addEventListener("dataavailable", (e) => {
    if (e.data && e.data.size > 0) state.chunks.push(e.data);
  });

  recorder.addEventListener("stop", () => teardownMixGraph());

  recorder.start();
  state.timerId = window.setInterval(() => {
    const sec = Math.floor((Date.now() - state.startedAt) / 1000);
    $("rec-timer").textContent = formatTime(sec);
  }, 250);
}

async function stopRecording() {
  if (!state.recording || state.stopping) return;
  state.stopping = true;
  state.recording = false;
  if (state.timerId) window.clearInterval(state.timerId);
  state.timerId = null;

  const recorder = state.recorder;
  state.recorder = null;
  if (!recorder) return;

  try {
    await new Promise((resolve) => {
      recorder.addEventListener("stop", resolve, { once: true });
      recorder.stop();
    });

    const blob = new Blob(state.chunks, { type: "audio/webm" });
    if (!blob.size) {
      state.recordedBlob = null;
      state.recordedUrl && URL.revokeObjectURL(state.recordedUrl);
      state.recordedUrl = null;
      setRecUi("idle");
      $("share-status").textContent = "Recording was empty. Please try again.";
      return;
    }

    state.recordedBlob = blob;
    if (state.recordedUrl) URL.revokeObjectURL(state.recordedUrl);
    state.recordedUrl = URL.createObjectURL(blob);
    setRecUi("recorded");
  } finally {
    state.lastStopAt = Date.now();
    state.stopping = false;
  }
}

function buildSkinSelector() {
  const row = $("skin-row");
  row.innerHTML = "";
  SKINS.forEach((s) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `skin-opt${s.key === state.skin ? " active" : ""}`;
    btn.style.background = s.bg;
    btn.setAttribute("aria-label", `${s.label} skin`);
    btn.addEventListener("click", () => {
      document.querySelectorAll(".skin-opt").forEach((d) => d.classList.remove("active"));
      btn.classList.add("active");
      setSkin(s.key);
    });
    row.appendChild(btn);
  });
}

function buildBgSelector() {
  const row = $("bg-row");
  row.innerHTML = "";
  BG_OPTIONS.forEach((opt, idx) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = `dot${idx === 0 ? " active" : ""}`;
    dot.style.background = opt.color;
    dot.addEventListener("click", () => {
      document.querySelectorAll("#bg-row .dot").forEach((d) => d.classList.remove("active"));
      dot.classList.add("active");
      setAppBg(opt.color);
    });
    row.appendChild(dot);
  });
}

function getSupabaseConfig() {
  // Prefer injected config.js so recipient links work anywhere.
  // Fallback to localStorage for convenience during iteration.
  const injectedUrl = window.PLAYMAIL_SUPABASE_URL || "";
  const injectedAnon = window.PLAYMAIL_SUPABASE_ANON_KEY || "";
  if (injectedUrl && injectedAnon) return { url: injectedUrl, anon: injectedAnon };

  const saved = JSON.parse(localStorage.getItem("playmail_supabase") || "null");
  return {
    url: saved?.url || "",
    anon: saved?.anon || "",
  };
}

function ensureSupabase() {
  if (state.supabase) return state.supabase;
  const cfg = getSupabaseConfig();
  state.supabaseUrl = cfg.url;
  state.supabaseAnon = cfg.anon;
  if (!state.supabaseUrl || !state.supabaseAnon) return null;
  state.supabase = createClient(state.supabaseUrl, state.supabaseAnon);
  return state.supabase;
}

async function uploadAndCreateLink() {
  if (!state.recordedBlob) {
    $("share-status").textContent = "Record something first.";
    return;
  }

  const sb = ensureSupabase();
  if (!sb) {
    $("share-status").textContent = "Missing Supabase config. Please set values in config.js.";
    return;
  }

  $("cta-upload").disabled = true;
  $("share-status").textContent = "Uploading…";

  try {
    const id = crypto.randomUUID();
    const path = `postcards/${id}.webm`;

    const { error: upErr } = await sb.storage
      .from("audio")
      .upload(path, state.recordedBlob, { contentType: "audio/webm", upsert: false });
    if (upErr) throw upErr;

    // Token-gated sharing: store only the object path in DB (bucket is private).
    const token = crypto.randomUUID();
    const token_hash = await sha256Hex(token);

    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + 30 * 24 * 60 * 60 * 1000);

    const { error: dbErr } = await sb.from("postcards").insert({
      id,
      audio_url: path,
      note: $("note-input").value || null,
      skin: state.skin,
      bg_color: state.bgColor,
      expires_at: expiresAt.toISOString(),
      token_hash,
    });
    if (dbErr) throw dbErr;

    state.uploadedId = id;
    const shareUrl = `${location.origin}${location.pathname.replace(/\/index\.html$/, "/")}`.replace(
      /\/$/,
      ""
    );
    const link = `${shareUrl}/listen.html?id=${encodeURIComponent(id)}&t=${encodeURIComponent(token)}`;

    $("share-link").textContent = link;
    $("link-box").hidden = false;
    $("share-status").textContent = "Link ready.";
  } catch (e) {
    $("share-status").textContent = `Upload failed: ${e?.message || String(e)}`;
  } finally {
    $("cta-upload").disabled = false;
  }
}

async function copyShareLink() {
  const txt = $("share-link").textContent || "";
  if (!txt) return;
  await navigator.clipboard.writeText(txt);
  $("share-status").textContent = "Copied.";
}

function wireRecordButton() {
  const btn = $("rec-btn");

  btn.addEventListener("click", async (e) => {
    e.preventDefault();
    if (state.stopping) return;

    // Simple, reliable toggle on desktop + touch.
    if (state.recording) {
      try {
        await stopRecording();
      } catch (err) {
        setRecUi("idle");
        $("share-status").textContent = `Stop error: ${err?.message || String(err)}`;
      }
      return;
    }

    if (Date.now() - state.lastStopAt < 250) return;
    try {
      await startRecording();
    } catch (err) {
      setRecUi("idle");
      $("share-status").textContent = `Mic error: ${err?.message || String(err)}`;
    }
  });
}

function wireTabs() {
  document.querySelectorAll(".tab").forEach((t) => {
    t.addEventListener("click", () => setTab(t.dataset.tab));
  });
  $("cta-preview").addEventListener("click", () => setTab("preview"));
  $("cta-edit").addEventListener("click", () => setTab("record"));
}

function wirePreviewControls() {
  $("play-btn").addEventListener("click", () => togglePlay());
  $("cta-upload").addEventListener("click", () => uploadAndCreateLink());
  $("copy-btn").addEventListener("click", () => copyShareLink());
}

function wireMusicControls() {
  const enabled = $("music-enabled");
  const vol = $("music-volume");
  const preview = $("music-preview");
  if (!enabled || !vol) return;

  enabled.checked = true;
  vol.disabled = false;

  enabled.addEventListener("change", () => setMusicEnabled(enabled.checked));
  vol.addEventListener("input", () => setMusicVolume01(Number(vol.value) / 100));
  setMusicVolume01(Number(vol.value) / 100);

  if (preview) {
    preview.addEventListener("click", async () => {
      if (!state.musicPreviewEl) {
        const el = new Audio(getMusicUrl());
        el.loop = true;
        el.preload = "auto";
        el.crossOrigin = "anonymous";
        el.volume = state.musicVolume;
        el.addEventListener("ended", () => {
          state.musicPreviewPlaying = false;
          preview.textContent = "play";
        });
        state.musicPreviewEl = el;
      }

      if (state.musicPreviewPlaying) {
        state.musicPreviewEl.pause();
        state.musicPreviewPlaying = false;
        preview.textContent = "play";
        return;
      }

      try {
        await state.musicPreviewEl.play();
        state.musicPreviewPlaying = true;
        preview.textContent = "stop";
      } catch {
        $("share-status").textContent = "Music preview couldn't start. Check `music/track1.mp3`.";
      }
    });
  }
}

function init() {
  buildSkinSelector();
  buildBgSelector();
  setSkin(state.skin);
  setAppBg(state.bgColor);
  setRecUi("idle");
  setWaveformPaused(true);

  wireTabs();
  wireRecordButton();
  wirePreviewControls();
  wireMusicControls();

  setTab("record");
}

init();

