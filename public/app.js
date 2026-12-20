const form = document.getElementById("extract-form");
const urlInput = document.getElementById("video-url");
const clearBtn = document.getElementById("clear-btn");
const submitBtn = document.getElementById("submit-btn");
const btnText = submitBtn.querySelector(".btn-text");
const spinner = submitBtn.querySelector(".spinner");

const errorBox = document.getElementById("error-box");
const errorMessage = document.getElementById("error-message");
const resultSection = document.getElementById("result-section");

const videoThumb = document.getElementById("video-thumb");
const videoDuration = document.getElementById("video-duration");
const videoTitle = document.getElementById("video-title");
const qualityCountTag = document.getElementById("quality-count-tag");
const vttTag = document.getElementById("vtt-tag");

const playMasterBtn = document.getElementById("play-master-btn");
const copyMasterBtn = document.getElementById("copy-master-btn");
const copyVttBtn = document.getElementById("copy-vtt-btn");

const playerCard = document.getElementById("player-card");
const nowPlayingLabel = document.getElementById("now-playing-label");
const closePlayerBtn = document.getElementById("close-player-btn");
const hlsVideo = document.getElementById("hls-player");

const streamsCount = document.getElementById("streams-count");
const streamsList = document.getElementById("streams-list");
const rawJsonPre = document.getElementById("raw-json");
const toastEl = document.getElementById("toast");

let hlsInstance = null;
let toastTimer = null;
let currentMasterUrl = "";
let currentVttUrl = "";

function showToast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2400);
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`${label} copied`);
  } catch {
    showToast("Copy failed — please copy manually");
  }
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  urlInput.disabled = isLoading;
  spinner.hidden = !isLoading;
  btnText.textContent = isLoading ? "Extracting..." : "Extract";
}

function showError(msg) {
  errorMessage.textContent = msg;
  errorBox.hidden = false;
  resultSection.hidden = true;
}

function hideError() {
  errorBox.hidden = true;
  errorMessage.textContent = "";
}

function formatBandwidth(bps) {
  if (!bps || Number.isNaN(Number(bps))) return null;
  const num = Number(bps);
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(2)} Mbps`;
  }
  return `${Math.round(num / 1000)} kbps`;
}

function destroyPlayer() {
  if (hlsInstance) {
    hlsInstance.destroy();
    hlsInstance = null;
  }
  hlsVideo.pause();
  hlsVideo.removeAttribute("src");
  hlsVideo.load();
}

function playStream(streamUrl, label) {
  if (!streamUrl) return;
  destroyPlayer();

  playerCard.hidden = false;
  nowPlayingLabel.textContent = `Playing: ${label}`;

  if (window.Hls && window.Hls.isSupported()) {
    hlsInstance = new window.Hls();
    hlsInstance.loadSource(streamUrl);
    hlsInstance.attachMedia(hlsVideo);
    hlsInstance.on(window.Hls.Events.MANIFEST_PARSED, () => {
      hlsVideo.play().catch(() => {});
    });
    hlsInstance.on(window.Hls.Events.ERROR, (_evt, data) => {
      if (data?.fatal) {
        showToast("Playback error — link may have expired or blocked CORS");
      }
    });
  } else if (hlsVideo.canPlayType("application/vnd.apple.mpegurl")) {
    hlsVideo.src = streamUrl;
    hlsVideo.play().catch(() => {});
  } else {
    showToast("HLS playback is not supported in this browser");
  }

  playerCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function renderResults(payload) {
  const file = payload?.data?.file || {};
  const other = payload?.data?.other_data || {};

  const title = other.title || file.file_name || "Untitled Video";
  const duration = other.duration || "";
  const thumb = file.thumb || "";
  currentMasterUrl = file.stream_url || other?.m3u8?.main_stream_url || "";
  currentVttUrl = other.thumbnails_vtt || "";

  videoTitle.textContent = title;

  if (thumb) {
    videoThumb.src = thumb;
    videoThumb.alt = title;
  } else {
    videoThumb.removeAttribute("src");
  }

  if (duration) {
    videoDuration.textContent = duration;
    videoDuration.hidden = false;
  } else {
    videoDuration.hidden = true;
  }

  const qualities = Array.isArray(file.quality_streams)
    ? [...file.quality_streams].sort((a, b) => (b.bandwidth || 0) - (a.bandwidth || 0))
    : [];

  const qCount = other?.m3u8?.quality_count ?? qualities.length;
  if (qCount) {
    qualityCountTag.textContent = `${qCount} ${qCount === 1 ? "Quality" : "Qualities"}`;
    qualityCountTag.hidden = false;
  } else {
    qualityCountTag.hidden = true;
  }

  vttTag.hidden = !currentVttUrl;
  copyVttBtn.hidden = !currentVttUrl;
  playMasterBtn.disabled = !currentMasterUrl;
  copyMasterBtn.disabled = !currentMasterUrl;

  streamsCount.textContent = `${qualities.length} stream${qualities.length === 1 ? "" : "s"}`;
  streamsList.innerHTML = "";

  if (qualities.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No individual quality streams returned. Try the Master HLS URL above.";
    streamsList.appendChild(empty);
  } else {
    for (const q of qualities) {
      const row = document.createElement("div");
      row.className = "stream-row";

      const meta = document.createElement("div");
      meta.className = "stream-meta";

      const qTitle = document.createElement("div");
      qTitle.className = "stream-quality";
      qTitle.textContent = q.quality || "Unknown";

      if (q.resolution) {
        const resBadge = document.createElement("span");
        resBadge.className = "res-badge";
        resBadge.textContent = q.resolution;
        qTitle.appendChild(resBadge);
      }

      const techParts = [];
      const bw = formatBandwidth(q.bandwidth);
      if (bw) techParts.push(bw);
      if (q.codecs) techParts.push(q.codecs);

      const tech = document.createElement("div");
      tech.className = "stream-tech";
      tech.textContent = techParts.join(" • ") || "HLS (.m3u8)";

      meta.append(qTitle, tech);

      const actions = document.createElement("div");
      actions.className = "stream-actions";

      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "secondary-btn";
      playBtn.textContent = "Play";
      playBtn.addEventListener("click", () =>
        playStream(q.stream_url, `${q.quality || "Stream"}`)
      );

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "secondary-btn";
      copyBtn.textContent = "Copy URL";
      copyBtn.addEventListener("click", () =>
        copyText(q.stream_url, `${q.quality || "Stream"} URL`)
      );

      const ffmpegBtn = document.createElement("button");
      ffmpegBtn.type = "button";
      ffmpegBtn.className = "secondary-btn";
      ffmpegBtn.textContent = "Copy FFmpeg";
      ffmpegBtn.addEventListener("click", () =>
        copyText(`ffmpeg -i "${q.stream_url}" -c copy video.mp4`, "FFmpeg command")
      );

      actions.append(playBtn, copyBtn, ffmpegBtn);
      row.append(meta, actions);
      streamsList.appendChild(row);
    }
  }

  rawJsonPre.textContent = JSON.stringify(payload, null, 2);
  resultSection.hidden = false;
}

urlInput.addEventListener("input", () => {
  clearBtn.hidden = urlInput.value.length === 0;
});

clearBtn.addEventListener("click", () => {
  urlInput.value = "";
  clearBtn.hidden = true;
  urlInput.focus();
});

playMasterBtn.addEventListener("click", () => {
  playStream(currentMasterUrl, "Master HLS");
});

copyMasterBtn.addEventListener("click", () => {
  copyText(currentMasterUrl, "Master HLS URL");
});

copyVttBtn.addEventListener("click", () => {
  copyText(currentVttUrl, "VTT URL");
});

closePlayerBtn.addEventListener("click", () => {
  destroyPlayer();
  playerCard.hidden = true;
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const targetUrl = urlInput.value.trim();

  if (!targetUrl) {
    showError("Please enter a video URL.");
    return;
  }

  hideError();
  destroyPlayer();
  playerCard.hidden = true;
  setLoading(true);

  try {
    const res = await fetch(`/api/extract?url=${encodeURIComponent(targetUrl)}`);
    const data = await res.json().catch(() => null);

    if (!res.ok || !data || data.errno !== 0) {
      const msg =
        data?.errmsg || `Request failed with status ${res.status}.`;
      showError(msg);
      return;
    }

    renderResults(data);
  } catch (err) {
    showError(err?.message || "Network error while extracting video.");
  } finally {
    setLoading(false);
  }
});
