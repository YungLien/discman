const SKIN_FILES = {
  pink: "discman_only_3_nobg.png",
  lavender: "discman_only_7_nobg.png",
  mint: "discman_only_5_nobg.png",
  blue: "discman_only_6_nobg.png",
  amber: "discman_only_4_nobg.png",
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
  $("app").style.background = color;
  document.body.style.background = color;
}

function setSkin(key) {
  const f = SKIN_FILES[key] || SKIN_FILES.pink;
  $("disc-img").src = `./images/${f}`;
}

function setSpinning(on) {
  $("cd").classList.toggle("spinning", on);
}

function setPlayIcon(playing) {
  const icon = $("play-icon");
  if (playing) icon.setAttribute("d", "M1 1H4V11H1V1ZM6 1H9V11H6V1Z");
  else icon.setAttribute("d", "M1 1L9 6L1 11V1Z");
}

function setWaveformPaused(paused) {
  const wf = document.querySelector(".play-bar .waveform");
  if (!wf) return;
  wf.classList.toggle("paused", paused);
}

function getSupabaseConfig() {
  const injectedUrl = window.PLAYMAIL_SUPABASE_URL || "";
  const injectedAnon = window.PLAYMAIL_SUPABASE_ANON_KEY || "";
  if (injectedUrl && injectedAnon) return { url: injectedUrl, anon: injectedAnon };

  const saved = JSON.parse(localStorage.getItem("playmail_supabase") || "null");
  return {
    url: saved?.url || "",
    anon: saved?.anon || "",
  };
}

function getId() {
  const url = new URL(location.href);
  return url.searchParams.get("id") || "";
}

function getToken() {
  const url = new URL(location.href);
  return url.searchParams.get("t") || "";
}

async function main() {
  const id = getId();
  const t = getToken();
  if (!id || !t) {
    $("status").textContent = "Missing link id or token.";
    $("play-btn").disabled = true;
    setWaveformPaused(true);
    return;
  }

  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.anon) {
    $("status").textContent = "Missing Supabase config. Please set values in config.js.";
    $("play-btn").disabled = true;
    setWaveformPaused(true);
    return;
  }

  $("status").textContent = "Loading…";
  try {
    const fnUrl = `${cfg.url.replace(/\/$/, "")}/functions/v1/get_postcard?id=${encodeURIComponent(
      id
    )}&t=${encodeURIComponent(t)}`;

    const res = await fetch(fnUrl, {
      headers: {
        authorization: `Bearer ${cfg.anon}`,
        apikey: cfg.anon,
      },
    });

    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = payload?.error || payload?.message || `HTTP ${res.status}`;
      $("status").textContent = `Load failed: ${msg}`;
      $("play-btn").disabled = true;
      setWaveformPaused(true);
      return;
    }

    $("note").textContent = payload?.note || "";
    setSkin(payload?.skin);
    setAppBg(payload?.bg_color || "#FFF8F0");

    const audio = new Audio();
    audio.preload = "metadata";
    audio.src = payload?.signed_audio_url || "";
    if (!audio.src) throw new Error("Missing signed audio url.");

    audio.addEventListener("loadedmetadata", () => {
      $("dur").textContent = formatTime(Math.round(audio.duration || 0));
    });
    audio.addEventListener("ended", () => {
      setPlayIcon(false);
      setSpinning(false);
      setWaveformPaused(true);
    });

    $("status").textContent = "";
    $("play-btn").disabled = false;
    setWaveformPaused(true);

    $("play-btn").addEventListener("click", async () => {
      if (audio.paused) {
        try {
          await audio.play();
          setPlayIcon(true);
          setSpinning(true);
          setWaveformPaused(false);
        } catch (e) {
          $("status").textContent = `Play failed: ${e?.message || String(e)}`;
        }
      } else {
        audio.pause();
        setPlayIcon(false);
        setSpinning(false);
        setWaveformPaused(true);
      }
    });
  } catch (e) {
    $("status").textContent = `Load failed: ${e?.message || String(e)}`;
    $("play-btn").disabled = true;
    setWaveformPaused(true);
  }
}

main();

