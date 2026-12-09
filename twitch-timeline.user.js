// ==UserScript==
// @name         Twitch Timeline
// @namespace    https://github.com/zex0s/twitch-timeline
// @version      1.0.8
// @description  Rewind live Twitch streams: a timeline under the player, Skip to Live, and a "Chat is Live" notice.
// @author       zex0s
// @match        https://www.twitch.tv/*
// @icon         https://raw.githubusercontent.com/zex0s/twitch-timeline/main/extension/images/icon-64.png
// @require      https://cdn.jsdelivr.net/npm/hls.js@1.7.3/dist/hls.min.js
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/zex0s/twitch-timeline/main/twitch-timeline.user.js
// @downloadURL  https://raw.githubusercontent.com/zex0s/twitch-timeline/main/twitch-timeline.user.js
// ==/UserScript==

// The Safari extension (extension/) has its own copy of this code; it plays
// HLS natively instead of with hls.js. Keep fixes in sync by hand.
(() => {
const style = document.createElement('style');
style.textContent = "/* Lives in the player overlay, not inside Twitch's controls: a channel's\n   Twitch Extension overlay (an iframe over the video) would cover it there\n   and take its clicks. z-index 1 puts it above that iframe. */\n.tt-bar {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 40px; /* line sits on the 50px controls' top edge, like Twitch's */\n  z-index: 1;\n  padding: 0 16px 4px;\n  color: #fff;\n  font-family: inherit;\n  opacity: 0;\n  pointer-events: none;\n  transition: opacity 0.2s;\n}\n/* Shown with Twitch's controls. An extension iframe hides mouse movement\n   from Twitch, so on those channels it shows while the player is hovered. */\n.video-player__default-player:not(.video-player__inactive) .tt-bar,\n.video-player:hover:has(.extension-view__iframe) .tt-bar,\n.tt-bar:hover {\n  opacity: 1;\n  pointer-events: auto;\n}\n\n.tt-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  height: 19px;\n  margin-bottom: 3px;\n}\n\n.tt-time,\n.tt-tip {\n  font-size: 14px;\n  font-weight: 400;\n  line-height: 18px;\n  font-variant-numeric: tabular-nums;\n}\n.tt-time { text-shadow: 0 0 2px rgba(0, 0, 0, 0.4); }\n\n/* Hover time */\n.tt-tip {\n  padding: 0 6px;\n  border: 1px solid rgba(255, 255, 255, 0.15);\n  border-radius: 6px;\n  background: rgba(0, 0, 0, 0.55);\n  text-shadow: none;\n}\n.tt-tip {\n  display: none;\n  position: absolute;\n  top: 0;\n  transform: translateX(-50%);\n  white-space: nowrap;\n  pointer-events: none;\n}\n.tt-bar:has(.tt-track-wrap:hover) .tt-tip { display: block; }\n\n.tt-live {\n  position: relative;\n  display: flex;\n  align-items: center;\n  gap: 5px;\n  height: 19px;\n  border: 0;\n  border-radius: 5px;\n  padding: 0 6px;\n  background: #eb0400;\n  color: #fff;\n  font-family: inherit;\n  font-size: 13px;\n  font-weight: 600;\n  line-height: 1;\n  cursor: default;\n}\n.tt-live svg { display: none; }\n\n.tt-track-wrap {\n  display: flex;\n  align-items: center;\n  height: 14px;\n  cursor: pointer;\n}\n.tt-track {\n  position: relative;\n  flex: 1;\n  height: 4px;\n  border-radius: 2px;\n  background: rgba(255, 255, 255, 0.3);\n}\n.tt-fill {\n  height: 100%;\n  border-radius: 2px;\n  background: #a970ff;\n}\n.tt-knob {\n  display: none;\n  position: absolute;\n  top: 50%;\n  width: 14px;\n  height: 14px;\n  border-radius: 50%;\n  background: #fff;\n  transform: translate(-50%, -50%);\n}\n.tt-track-wrap:hover .tt-knob { display: block; }\n/* Sits inside the track's right end so the track keeps the same width in\n   both modes; otherwise the first click from live lands off by its width. */\n.tt-dot {\n  display: none;\n  position: absolute;\n  top: 50%;\n  right: 0;\n  transform: translateY(-50%);\n  width: 8px;\n  height: 8px;\n  border-radius: 50%;\n  background: #eb0400;\n}\n\n/* Behind live */\n.tt-dvr .tt-live {\n  gap: 8px;\n  padding: 0 7px 0 4px;\n  border-radius: 4px;\n  background: #323239;\n  color: #efeff1;\n  font-weight: 700;\n  cursor: pointer;\n}\n.tt-dvr .tt-live svg { display: block; }\n.tt-dvr .tt-dot { display: block; }\n.tt-dvr .tt-track { background: linear-gradient(to right, rgba(255, 255, 255, 0.3) calc(100% - 16px), transparent 0); }\n\n.tt-dvr .tt-live:hover::after,\n.tt-dvr .tt-live:hover::before {\n  content: \"\";\n  position: absolute;\n  pointer-events: none;\n}\n/* Right-aligned to the button so it can't run off the player's edge */\n.tt-dvr .tt-live:hover::after {\n  content: attr(data-tip);\n  right: 0;\n  bottom: calc(100% + 9px);\n  padding: 4px 8px;\n  border-radius: 4px;\n  background: #fff;\n  color: #0e0e10;\n  font-size: 13px;\n  font-weight: 600;\n  line-height: 1.2;\n  letter-spacing: 0;\n  white-space: nowrap;\n}\n.tt-dvr .tt-live:hover::before {\n  left: 50%;\n  bottom: calc(100% + 1px);\n  transform: translateX(-50%);\n  border: 4px solid transparent;\n  border-top-color: #fff;\n}\n\n/* \"Chat is Live\" notice */\n.tt-notice {\n  margin-bottom: -5px; /* tucked under the message box, which sits above it */\n  border: 1px solid #3c3c44;\n  border-radius: 8px;\n  padding: 7px 10px 9px 9px;\n  background: #26262c;\n  color: #d3d3d9;\n  font-size: 15px;\n  line-height: 20px;\n}\n.tt-notice.tt-open {\n  border-color: #34343c;\n  background: #18181b;\n  color: #efeff1;\n  box-shadow: 0 0 4px rgba(0, 0, 0, 0.5);\n}\n.tt-notice-head {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n}\n.tt-notice button {\n  display: flex;\n  border: 0;\n  padding: 0;\n  background: none;\n  color: inherit;\n  cursor: pointer;\n}\n.tt-open .tt-notice-info { color: #0e9bd8; cursor: default; }\n.tt-notice-title { flex: 1; font-weight: 700; }\n.tt-notice-close,\n.tt-notice-body { display: none !important; }\n.tt-open .tt-notice-close { display: flex !important; }\n.tt-open .tt-notice-body { display: block !important; }\n.tt-notice-body { margin: 4px 0 7px 30px; }\n.tt-notice-link { color: #bf94ff; text-decoration: underline; }\n.tt-notice-link:hover { color: #d1b3ff; }\n\n/* Top-nav on/off toggle, sized like Twitch's own nav icons */\n.tt-toggle {\n  position: relative;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  flex-shrink: 0;\n  width: 32px;\n  height: 32px;\n  margin: 0 4px;\n  border: 0;\n  border-radius: 50%;\n  padding: 0;\n  background: none;\n  color: #efeff1;\n  cursor: pointer;\n}\n.tt-toggle:hover { background: rgba(83, 83, 95, 0.48); }\n.tt-toggle .tt-slash { display: none; }\n.tt-toggle.tt-off { color: #adadb8; }\n.tt-toggle.tt-off .tt-slash { display: inline; }\n/* Tooltip measured off Twitch's own nav tooltips: 14px semibold, 5px arrow */\n.tt-toggle:hover::after,\n.tt-toggle:hover::before {\n  position: absolute;\n  left: 50%;\n  z-index: 5000;\n  transform: translateX(-50%);\n  pointer-events: none;\n}\n.tt-toggle:hover::after {\n  content: attr(data-tip);\n  top: calc(100% + 11px);\n  padding: 5px 8px;\n  border-radius: 6px;\n  background: #fff;\n  color: #0e0e10;\n  font-size: 14px;\n  font-weight: 600;\n  line-height: 1.2;\n  white-space: nowrap;\n}\n.tt-toggle:hover::before {\n  content: \"\";\n  top: calc(100% + 1px);\n  border: 5px solid transparent;\n  border-bottom-color: #fff;\n}\n\n/* While rewound, Twitch's live video is paused, so its play button shows\n   \"play\" even while the rewound video plays: draw Twitch's pause icon. */\n.tt-playing [data-a-target=\"player-play-pause-button\"] svg { visibility: hidden; }\n.tt-playing [data-a-target=\"player-play-pause-button\"]::after {\n  content: \"\";\n  position: absolute;\n  inset: 0;\n  margin: auto;\n  width: 24px;\n  height: 24px;\n  background: currentColor;\n  -webkit-mask: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M10 4H5v16h5V4Zm9 0h-5v16h5V4Z'/%3E%3C/svg%3E\") center / 24px no-repeat;\n  mask: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M10 4H5v16h5V4Zm9 0h-5v16h5V4Z'/%3E%3C/svg%3E\") center / 24px no-repeat;\n  pointer-events: none;\n}\n\n/* Rewound and idle: hide Twitch's top bar and controls (the overlay's fade\n   wrappers), the timeline and the cursor, as Twitch does while playing */\n.tt-idle .video-player__overlay > .tw-transition,\n.tt-idle .tt-bar {\n  opacity: 0 !important;\n  pointer-events: none !important;\n}\n.tt-idle .video-player * { cursor: none !important; }\n\n/* Loading spinner over the rewound video, like Twitch's */\n.tt-spinner {\n  position: absolute;\n  top: 50%;\n  left: 50%;\n  box-sizing: border-box;\n  width: 28px;\n  height: 28px;\n  margin: -14px 0 0 -14px;\n  border: 2.5px solid #28282d;\n  border-right-color: #fff;\n  border-radius: 50%;\n  animation: tt-spin 0.8s linear infinite;\n  pointer-events: none;\n}\n@keyframes tt-spin { to { transform: rotate(360deg); } }\n\n.tt-video {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  background: #000;\n}\n/* Twitch's paused live video, which the rewound one is inserted before */\n.tt-video ~ video { visibility: hidden; }\n";
document.head.append(style);

// Twitch's own public web client id, same one twitch.tv uses.
const CLIENT_ID = 'kimne78kx3ncx6brgo4mv6wki5h1ko';

let channel, startedAt, vodUrl, variants, pre, dvr;

// Channels the timeline is switched off for, from the top-nav toggle
let off;
try { off = new Set(JSON.parse(localStorage.getItem('tt-off')) || []); } catch { off = new Set(); }

const toggle = document.createElement('button');
toggle.className = 'tt-toggle';
toggle.type = 'button';
toggle.innerHTML = `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M3.5 10a6.5 6.5 0 1 0 1.9-4.6"/><path d="M3 3v4h4"/><path d="M10 6.5V10l2.5 1.5"/><path class="tt-slash" d="M2 18L18 2"/></svg>`;
toggle.onclick = () => {
  off.has(channel) ? off.delete(channel) : off.add(channel);
  try { localStorage.setItem('tt-off', JSON.stringify([...off])); } catch {}
  goLive();
};

const bar = document.createElement('div');
bar.className = 'tt-bar';
bar.innerHTML = `
  <div class="tt-row">
    <span class="tt-time"></span>
    <button class="tt-live" type="button" data-tip="Skip to Live">
      <span>LIVE</span>
      <svg viewBox="0 0 11 11" width="11" height="11"><path d="M0 0v11l8-5.5z M9.5 0H11v11H9.5z" fill="currentColor"/></svg>
    </button>
  </div>
  <div class="tt-track-wrap">
    <div class="tt-track"><div class="tt-fill"></div><div class="tt-dot"></div><div class="tt-knob"></div></div>
  </div>
  <div class="tt-tip"></div>`;
// "Chat is Live" notice at the top of chat while rewound; the (i) expands it
const info = '<svg viewBox="0 0 20 20" width="20" height="20"><path fill="currentColor" fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9 9h2v5H9zm0-3h2v2H9z"/></svg>';
const notice = document.createElement('div');
notice.className = 'tt-notice';
notice.innerHTML = `
  <div class="tt-notice-head">
    <button class="tt-notice-info" type="button" aria-label="More info">${info}</button>
    <span class="tt-notice-title">Chat is Live</span>
    <button class="tt-notice-close" type="button" aria-label="Close">
      <svg viewBox="0 0 20 20" width="20" height="20"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
    </button>
  </div>
  <p class="tt-notice-body">Chat is live and ahead of the content you are watching. To see what's happening live, <a href="#" class="tt-notice-link">skip ahead to live</a>.</p>`;
notice.querySelector('.tt-notice-info').onclick = () => notice.classList.add('tt-open');
notice.querySelector('.tt-notice-close').onclick = () => notice.classList.remove('tt-open');
notice.querySelector('.tt-notice-link').onclick = e => { e.preventDefault(); goLive(); };

const time = bar.querySelector('.tt-time');
const track = bar.querySelector('.tt-track');
const fill = bar.querySelector('.tt-fill');
const knob = bar.querySelector('.tt-knob');
const tip = bar.querySelector('.tt-tip');
const wrap = bar.querySelector('.tt-track-wrap');
const fraction = e => {
  const r = track.getBoundingClientRect();
  return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
};
bar.querySelector('.tt-live').onclick = goLive;
wrap.onclick = e => seek(fraction(e));
wrap.onmouseenter = prepare; // start loading the VOD as soon as a click looks likely
wrap.onmousemove = e => {
  const f = fraction(e);
  const r = track.getBoundingClientRect();
  tip.textContent = '-' + fmt(uptime() * (1 - f));
  tip.style.left = r.left - bar.getBoundingClientRect().left + f * r.width + 'px';
};

async function gql(query, variables) {
  const r = await fetch('https://gql.twitch.tv/gql', {
    method: 'POST',
    headers: { 'Client-ID': CLIENT_ID },
    body: JSON.stringify({ query, variables }),
  });
  return (await r.json()).data;
}

const uptime = () => (Date.now() - startedAt) / 1000;
const twitchVideo = () => document.querySelector('.video-ref video:not(.tt-video)');
// Stream time of the frame on screen, which the clock and knob show. It only
// advances while the video plays, so pausing, loading or a stall stops it.
// (VOD time = stream time: its playlist's length matches uptime to within ~2s.)
let watched, lastTime, movedAt = 0;

// Last mouse movement, and whether it was over the player, for hiding the
// controls while rewound (see tt-idle in tick)
let mouseAt = 0, overPlayer = false;
addEventListener('mousemove', e => {
  mouseAt = Date.now();
  overPlayer = !!e.target.closest?.('.video-player');
}, true);
document.documentElement.addEventListener('mouseleave', () => overPlayer = false);

const spinner = document.createElement('div');
spinner.className = 'tt-spinner';

// "03:18:24" for uptime, "1:43:49" / "43:49" for time behind live
function fmt(s, padHours) {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = s % 60;
  const mmss = `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return padHours ? `${String(h).padStart(2, '0')}:${mmss}` : h ? `${h}:${mmss}` : `${m}:${String(sec).padStart(2, '0')}`;
}

async function load(name) {
  const d = await gql('query($l:String!){user(login:$l){stream{createdAt archiveVideo{id}}}}', { l: name }).catch(() => null);
  const s = d?.user?.stream;
  if (name !== channel || !s) return;
  startedAt = Date.parse(s.createdAt);
  const id = s.archiveVideo?.id; // null when the streamer has VODs disabled
  if (!id) return;
  // ponytail: token is valid ~20h; reload the page if a tab outlives that
  const t = (await gql(
    'query($id:ID!){videoPlaybackAccessToken(id:$id,params:{platform:"web",playerBackend:"mediaplayer",playerType:"site"}){value signature}}',
    { id },
  ).catch(() => null))?.videoPlaybackAccessToken;
  // The in-progress VOD is an EVENT playlist that keeps growing.
  if (name !== channel || !t) return;
  const url = `https://usher.ttvnw.net/vod/${id}.m3u8?` + new URLSearchParams({ sig: t.signature, token: t.value, allow_source: 'true' });
  // Refused for sub-only VODs: then there's nothing to play and no bar
  const playlist = await fetch(url).then(r => r.ok ? r.text() : '').catch(() => '');
  if (name !== channel || !playlist.startsWith('#EXTM3U')) return;
  vodUrl = url;
  // Quality variants, best first, known by group ID ("720p60", "chunked") and
  // name ("1080p60"): Twitch saves its quality setting as one or the other.
  const lines = playlist.split('\n');
  const names = {};
  for (const l of lines) {
    const m = l.match(/^#EXT-X-MEDIA:.*GROUP-ID="([^"]+)".*NAME="([^"]+)"/);
    if (m) names[m[1]] = m[2];
  }
  if (name === channel) variants = lines.flatMap((l, i) => {
    if (!l.startsWith('#EXT-X-STREAM-INF')) return [];
    const group = l.match(/VIDEO="([^"]+)"/)?.[1];
    return [{ ids: [group, names[group]], height: +l.match(/RESOLUTION=\d+x(\d+)/)?.[1] || 0, url: lines[i + 1] }];
  });
}

// The VOD playlist for the quality picked in Twitch's player settings.
// Auto plays the master playlist so the player adapts; a fixed one plays that
// variant directly so it can't drop below it.
function qualityUrl() {
  let q;
  try { q = JSON.parse(localStorage.getItem('video-quality'))?.default; } catch {}
  if (!variants?.length || !q || q === 'auto') return vodUrl;
  return (variants.find(v => v.ids.includes(q)) || variants.find(v => v.height && v.height <= parseInt(q)) || variants[0]).url;
}

// The Safari extension plays HLS natively. The userscript @requires hls.js and
// always uses it: Chrome's native HLS treats the growing VOD as live (no
// duration, nothing seekable) and Firefox has none.
const useHlsJs = typeof Hls !== 'undefined' && Hls.isSupported();

// Points v at a playlist, starting at `start` seconds if given
function setSource(v, url, start) {
  v.ttSrc = url;
  if (start != null) v.ttWant = start;
  if (!useHlsJs) {
    v.src = url;
    if (start != null) v.currentTime = start;
    return;
  }
  v.ttHls?.destroy();
  // No worker: Twitch's CSP may block blob: workers
  v.ttHls = new Hls({ enableWorker: false, startPosition: start ?? 0 });
  v.ttHls.loadSource(url);
  v.ttHls.attachMedia(v);
}

function seekTo(v, t) {
  v.ttWant = t;
  // hls.js can't seek before it has loaded; restart its loading at t instead
  if (v.ttHls && v.readyState === HTMLMediaElement.HAVE_NOTHING) v.ttHls.startLoad(t);
  else v.currentTime = t;
}

function newVideo(src, start) {
  const v = Object.assign(document.createElement('video'), { className: 'tt-video', playsInline: true, preload: 'auto' });
  v.onplay = () => movedAt = Date.now(); // no spinner flash on resume
  // Chrome ignores a seek made before metadata and starts at 0; redo it then
  v.onloadedmetadata = () => {
    if (v.ttWant != null && Math.abs(v.currentTime - v.ttWant) > 2) v.currentTime = v.ttWant;
  };
  setSource(v, src, start);
  return v;
}

function unload(v) {
  if (!v) return;
  v.ttHls?.destroy();
  v.ttHls = null;
  v.removeAttribute('src');
  v.load();
}

function prepare() {
  const src = qualityUrl();
  if (pre && pre.ttSrc !== src) {
    unload(pre);
    pre = null;
  }
  // hls.js would start loading at the VOD's start, so it waits for the click instead
  if (pre || dvr || !src || useHlsJs) return;
  pre = newVideo(src);
}

// While rewound, Twitch's live video is paused, so it stops playing and
// loading. Twitch's play/pause controls (button, clicking the video, space/k)
// then call play() on it: that toggles the rewound video instead and the live
// one is paused again. Its volume and mute are mirrored onto the rewound video.
function holdLive(tv) {
  if (!tv.ttHooked) {
    tv.ttHooked = true;
    tv.addEventListener('play', () => {
      if (!dvr) return;
      tv.pause();
      dvr.paused ? dvr.play().catch(() => {}) : dvr.pause();
    });
    tv.addEventListener('volumechange', () => dvr && Object.assign(dvr, { volume: tv.volume, muted: tv.muted }));
  }
  tv.pause();
}

// PiP buttons from Twitch add-ons (Purple Crow's .tp-pip-btn) PiP Twitch's
// paused live video; while rewound, PiP the rewound video instead.
addEventListener('click', e => {
  if (!dvr || !e.target.closest?.('.tp-pip-btn')) return;
  e.stopImmediatePropagation();
  (document.pictureInPictureElement ? document.exitPictureInPicture() : dvr.requestPictureInPicture()).catch(() => {});
}, true);

function seek(f) {
  if (f > 0.995 || !vodUrl) return goLive();
  const target = f * uptime();
  if (!dvr) {
    const tv = twitchVideo();
    const playing = !tv.paused;
    prepare();
    dvr = pre || newVideo(qualityUrl(), target);
    pre = null;
    Object.assign(dvr, { volume: tv.volume, muted: tv.muted });
    // First video on the page, so add-ons' PiP buttons (querySelector('video')) pick it
    tv.before(dvr);
    holdLive(tv);
    if (playing) dvr.play().catch(() => {});
  }
  // Seeking right after src is set is fastest in Safari. The VOD trails the
  // live edge a little, so clamp to what's available.
  const end = dvr.seekable.length ? dvr.seekable.end(0) - 10 : target;
  const pos = Math.min(target, end);
  seekTo(dvr, pos);
  lastTime = watched = pos; // shows the clicked spot until it plays
}

function goLive() {
  if (!dvr) return;
  // Keep PiP open, now on the live video (removing the rewound one closes it)
  if (document.pictureInPictureElement === dvr) twitchVideo()?.requestPictureInPicture().catch(() => {});
  dvr.pause();
  dvr.remove();
  spinner.remove();
  pre = dvr; // keep it loaded so the next rewind is instant
  dvr = watched = null;
  document.documentElement.classList.remove('tt-playing', 'tt-idle');
  twitchVideo()?.play().catch(() => {});
}

function tick() {
  // Another copy started after this one (extension updated under an open tab,
  // or the userscript also installed): the newest runs, this one retires.
  if (document.documentElement.dataset.ttInstance !== instance) {
    clearInterval(timer);
    goLive();
    unload(pre);
    bar.remove();
    notice.remove();
    toggle.remove();
    return;
  }
  const name = location.pathname.split('/')[1].toLowerCase();
  if (name !== channel) {
    channel = name;
    goLive();
    unload(pre);
    startedAt = vodUrl = variants = pre = watched = null;
    load(name);
  }
  // Leftmost of the top nav's right-hand icons, on live channels only
  const nav = document.querySelector('.top-nav__menu > :last-child');
  if (!startedAt || !nav) toggle.remove();
  else if (toggle.parentElement !== nav) nav.prepend(toggle);
  const enabled = !off.has(channel);
  toggle.classList.toggle('tt-off', !enabled);
  toggle.setAttribute('aria-pressed', enabled);
  toggle.dataset.tip = `Timeline ${enabled ? 'on' : 'off'} for this channel`;
  toggle.setAttribute('aria-label', toggle.dataset.tip);
  if (!enabled) {
    bar.remove();
    notice.remove();
    return;
  }
  // Just above the message box, which overlaps its bottom edge
  const input = document.querySelector('.chat-input > div');
  if (!dvr || !input) {
    notice.remove();
    notice.classList.remove('tt-open');
  } else if (notice.parentElement !== input) input.prepend(notice);
  if (dvr) {
    // Keep live held, also if Twitch swaps in a new video element
    const tv = twitchVideo();
    if (tv && (!tv.ttHooked || !tv.paused)) holdLive(tv);
    // Twitch's button shows "play" since live is paused; show the rewound video's state
    document.documentElement.classList.toggle('tt-playing', !dvr.paused);
    // Twitch only hides its controls while its own video plays; do it for the
    // rewound one like Twitch does: 5s without moving the mouse, or mouse off the player
    const onControls = document.querySelector('.video-player .player-controls:hover, .video-player .top-bar:hover, .tt-bar:hover');
    document.documentElement.classList.toggle('tt-idle', !dvr.paused && !onControls && (!overPlayer || Date.now() - mouseAt > 5000));
    // Quality changed in Twitch's settings: same spot, new variant
    const src = qualityUrl();
    if (src !== dvr.ttSrc) {
      const playing = !dvr.paused;
      setSource(dvr, src, dvr.currentTime);
      if (playing) dvr.play().catch(() => {});
    }
    // Moving position = playing (Safari's HLS readyState isn't reliable for that)
    if (dvr.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && dvr.currentTime !== lastTime) {
      watched = lastTime = dvr.currentTime;
      movedAt = Date.now();
    }
    // Twitch's spinner while it should be playing but isn't moving
    if (dvr.paused || Date.now() - movedAt < 400) spinner.remove();
    else if (spinner.previousSibling !== dvr) dvr.after(spinner);
  } else if (startedAt && (watched == null || !twitchVideo()?.paused)) watched = uptime();
  const overlay = [...document.querySelectorAll('.video-player .video-player__overlay')].find(o => o.offsetHeight);
  // No VOD (VODs off, or sub-only): nothing to rewind, so no bar. Twitch's own
  // rewind bar showing (subs, Turbo): use that, unless rewound with this one.
  const native = document.querySelector('.video-player [data-a-target="player-seekbar"]');
  if (!vodUrl || !overlay || (native && !dvr)) return bar.remove();
  if (bar.parentElement !== overlay) overlay.append(bar);
  bar.classList.toggle('tt-dvr', !!dvr);
  time.textContent = fmt(watched, true);
  fill.style.width = knob.style.left = Math.min(100, (watched / uptime()) * 100) + '%';
}

const instance = document.documentElement.dataset.ttInstance = Math.random().toString(36).slice(2);
const timer = setInterval(tick, 250);
})();
