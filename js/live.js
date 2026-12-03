// Live: the world right now. Six places seen through live cameras stand around the viewer by
// longitude. The music follows each place's time of day and weather, the shared world clock and
// where the viewer looks; each place's own sound comes from its YouTube player.
// See "Live" in the Video Room README and the design record, iteration 3.

import { LIVE } from './live-places.js';
import { MusicEngine } from './engine.js';
import { timeline, phaseAt, createThing, stepThing, scriptedAttention } from './score.js';
import { LEVELS, DEFAULT_LEVEL } from './levels.js';
import { angleBetween, attentionFor } from './geometry.js';
import {
  sunAltitude, moodAt, daylight, localTime, weatherWord, weatherEffects, ringLayout, homeLongitude,
  skyColour, nightMotif, wrapDegrees,
} from './world.js';
import { PHRASE, INHALE } from './theory.js';
import { saveLog, wireLogControls } from './log.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug') && params.get('debug') !== '0';
const MUSIC_LEVEL = Number(params.get('music')) || 1;
const AMBIENCE_LEVEL = params.has('amb') ? Number(params.get('amb')) : 1;
const START_MINUTES = params.get('min');
// Shorter parts for a quick demonstration or an automated check, e.g. ?arrive=10&gap=6.
// Without them, the stress level sets the arrive part and the waking gap.
const TIMING = {
  arrive: Number(params.get('arrive')) || null,
  settle: Number(params.get('settle')) || 35,
  gap: Number(params.get('gap')) || null,
};
const HOME_LON = params.has('lon') ? Number(params.get('lon')) : homeLongitude();

const WINDOW_HALF = 21; // degrees: half a window's width, seen from the centre
const ATTEND_RADIUS = 15; // full attention within this many degrees of a window's centre
const ATTEND_FALLOFF = 20;
const VFOV = 58; // vertical field of view, degrees
const BASE_VOLUME = 0.1; // a place's own sound when nobody looks at it, as a share of its full level
const WEATHER_EVERY = 15 * 60 * 1000; // Open-Meteo updates its current weather every 15 minutes
const LIVE_EDGE_SLACK = 20; // seconds behind the live edge before a player is moved back up to it

const $ = (id) => document.getElementById(id);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const DEG = Math.PI / 180;
const music = new MusicEngine();

const places = LIVE.places.map((p) => ({
  ...p,
  angle: 0,
  dir: null,
  player: null,
  ready: false,
  stream: 'connecting', // 'connecting', 'live', 'buffering', 'paused' or 'offline'
  weather: null,
  effects: weatherEffects(null),
  sun: 0,
  mood: 'day',
  light: 1,
  maxVolume: p.volume, // the score's level for this stream at full attention
  playerVolume: -1, // what the player was last set to
}));
ringLayout(places.map((p) => p.lon), HOME_LON).forEach((angle, i) => {
  places[i].angle = angle;
  places[i].dir = directionOf(angle, 0);
});

// The view starts facing the place nearest in longitude, whose day is closest to the viewer's.
const nearest = places.reduce((a, b) => (Math.abs(wrapDegrees(a.lon - HOME_LON)) <= Math.abs(wrapDegrees(b.lon - HOME_LON)) ? a : b));
const view = { yaw: nearest.angle, pitch: 0, drag: null, lastHeading: null, hfov: 90, p: 800 };
const state = { session: null, ending: false, weatherAt: 0, weatherError: null };

function isPhoneOrTablet() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|Android/i.test(ua)) return true;
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

// Web Audio directions: x to the right, y up, -z ahead. `yaw` is positive to the right.
function directionOf(yawDeg, pitchDeg) {
  const y = yawDeg * DEG;
  const p = pitchDeg * DEG;
  return { x: Math.sin(y) * Math.cos(p), y: Math.sin(p), z: -Math.cos(y) * Math.cos(p) };
}

function upOf(yawDeg, pitchDeg) {
  const y = yawDeg * DEG;
  const p = pitchDeg * DEG;
  return { x: -Math.sin(y) * Math.sin(p), y: Math.cos(p), z: Math.cos(y) * Math.sin(p) };
}

// ---------- the ring of windows ----------

function buildRing() {
  const world = $('world');
  for (const p of places) {
    const el = document.createElement('div');
    el.className = 'win';
    el.dataset.id = p.id;
    el.innerHTML = `
      <div class="frame"><div id="yt-${p.id}"></div><div class="offline" hidden></div></div>
      <div class="caption">
        <div class="name"></div>
        <div class="now"></div>
        <div class="credit"><span class="live" aria-hidden="true"></span><span class="streamState"></span>
          · <a target="_blank" rel="noopener"></a></div>
      </div>`;
    el.querySelector('.name').textContent = `${p.title}, ${p.country}`;
    const a = el.querySelector('a');
    a.href = p.credit.url;
    a.textContent = p.credit.by;
    a.title = `${p.credit.title} (opens YouTube)`;
    p.el = el;
    p.nowEl = el.querySelector('.now');
    p.liveEl = el.querySelector('.live');
    p.streamEl = el.querySelector('.streamState');
    p.offlineEl = el.querySelector('.offline');
    world.appendChild(el);
  }
  const here = document.createElement('div');
  here.className = 'here';
  here.id = 'here';
  world.appendChild(here);

  const list = $('placesList');
  for (const p of places) {
    const li = document.createElement('li');
    li.innerHTML = '<strong></strong> <span></span>';
    li.querySelector('strong').textContent = `${p.title}, ${p.country}`;
    p.listEl = li.querySelector('span');
    list.appendChild(li);
  }
}

// Sizes follow the window: the same vertical field of view on every screen.
function layout() {
  const stage = $('stage');
  const P = innerHeight / 2 / Math.tan((VFOV / 2) * DEG);
  const R = P;
  const w = 2 * R * Math.tan(WINDOW_HALF * DEG);
  const h = (w * 9) / 16;
  view.p = P;
  view.hfov = (2 * Math.atan(innerWidth / 2 / P)) / DEG;
  stage.style.setProperty('--p', `${P}px`);
  stage.style.setProperty('--w', `${w}px`);
  stage.style.setProperty('--h', `${h}px`);
  for (const p of places) p.el.style.transform = `rotateY(${-p.angle}deg) translateZ(${-R}px) translateY(${-0.06 * R}px)`;
  const here = $('here');
  here.style.transform = `rotateY(0deg) translateZ(${-R}px) translateY(${0.42 * R}px) rotateX(30deg)`;
}

function applyView() {
  $('world').style.transform = `translateZ(${view.p}px) rotateX(${view.pitch}deg) rotateY(${view.yaw}deg)`;
  // Hide what is behind or far beside the viewer: CSS 3D does not draw it reliably.
  const limit = view.hfov / 2 + WINDOW_HALF + 8;
  for (const p of places) p.el.classList.toggle('away', Math.abs(wrapDegrees(p.angle - view.yaw)) > limit);
  $('here').classList.toggle('away', Math.abs(wrapDegrees(view.yaw)) > limit);
}

function wireLooking() {
  const stage = $('stage');
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a')) return;
    view.drag = { x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch };
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('dragging');
  });
  stage.addEventListener('pointermove', (e) => {
    if (!view.drag) return;
    const k = view.hfov / innerWidth;
    // Drag the world: moving the pointer right turns the view left (as in the Video Room).
    view.yaw = wrapDegrees(view.drag.yaw - (e.clientX - view.drag.x) * k);
    if (view.lastHeading == null) view.pitch = clamp(view.drag.pitch + (e.clientY - view.drag.y) * k, -40, 40);
  });
  const end = () => {
    view.drag = null;
    stage.classList.remove('dragging');
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  window.addEventListener('keydown', (e) => {
    if (e.target.closest('input, select, textarea')) return;
    if (e.key === 'ArrowLeft') view.yaw = wrapDegrees(view.yaw - 10);
    if (e.key === 'ArrowRight') view.yaw = wrapDegrees(view.yaw + 10);
    if (e.key === 'ArrowUp') view.pitch = clamp(view.pitch + 8, -40, 40);
    if (e.key === 'ArrowDown') view.pitch = clamp(view.pitch - 8, -40, 40);
    if (e.key === 'e' || e.key === 'E') finish(true);
    if ((e.key === 'h' || e.key === 'H') && DEBUG) $('hud').hidden = !$('hud').hidden;
  });
}

// On a phone, turning it turns the view (adds to any dragging). Held upright, in portrait.
function onOrientation(e) {
  if (e.alpha == null) return;
  const heading = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : 360 - e.alpha;
  if (view.lastHeading != null) view.yaw = wrapDegrees(view.yaw + wrapDegrees(heading - view.lastHeading));
  view.lastHeading = heading;
  if (e.beta != null) view.pitch = clamp(e.beta - 90, -40, 40);
}

function listenToMotion() {
  if (!isPhoneOrTablet()) return;
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === 'function') {
    D.requestPermission().then((r) => { if (r === 'granted') addEventListener('deviceorientation', onOrientation); }).catch(() => {});
  } else {
    addEventListener('deviceorientation', onOrientation);
  }
}

// ---------- the live streams ----------

function loadYouTube() {
  window.onYouTubeIframeAPIReady = () => { for (const p of places) makePlayer(p); };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => { $('status').textContent = 'Could not reach YouTube: the places cannot be shown. The music still plays.'; };
  document.head.appendChild(s);
}

function makePlayer(p) {
  p.player = new window.YT.Player(`yt-${p.id}`, {
    host: 'https://www.youtube-nocookie.com',
    videoId: p.youtube,
    width: '100%',
    height: '100%',
    playerVars: { autoplay: 1, mute: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, playsinline: 1, rel: 0, origin: location.origin },
    events: {
      onReady: (e) => {
        p.ready = true;
        e.target.mute();
        e.target.playVideo();
        if (state.session && !state.ending) {
          e.target.unMute();
          setVolume(p, 0);
        }
      },
      onStateChange: (e) => onStream(p, e.data),
      onError: (e) => {
        p.stream = 'offline';
        p.errorCode = e.data;
        showStream(p);
      },
    },
  });
}

// An embedded live stream may start well behind its live edge (one started an hour behind on
// 2 December), which would show the place as it was, not as it is: move it up to the edge.
function toLiveEdge(p) {
  try {
    const edge = p.player.getDuration();
    const at = p.player.getCurrentTime();
    if (!(at > 0)) return; // not known yet
    p.behind = Math.max(0, edge - at);
    if (p.behind > LIVE_EDGE_SLACK) {
      p.player.seekTo(edge, true);
      p.resynced = (p.resynced || 0) + 1;
    }
  } catch { /* not ready */ }
}

function onStream(p, code) {
  const YTS = window.YT.PlayerState;
  if (code === YTS.PLAYING) {
    p.stream = 'live';
    toLiveEdge(p);
  }
  else if (code === YTS.BUFFERING) p.stream = 'buffering';
  else if (code === YTS.ENDED) p.stream = 'offline';
  else if (code === YTS.PAUSED) {
    p.stream = 'paused';
    if (state.session && !state.ending) p.player.playVideo();
  }
  showStream(p);
}

function showStream(p) {
  const on = p.stream === 'live';
  p.liveEl.classList.toggle('on', on);
  p.streamEl.textContent = { live: 'live', buffering: 'connecting', connecting: 'connecting', paused: 'paused', offline: 'offline' }[p.stream];
  const off = p.stream === 'offline';
  p.offlineEl.hidden = !off;
  if (off) p.offlineEl.textContent = `This camera is not streaming right now${p.errorCode ? ` (YouTube error ${p.errorCode})` : ''}. Its music still plays.`;
  updateStartButton();
}

// A place's own sound at attention `att` (0–1): a quiet murmur from every place, and the place you
// look at in full. Changed only when it moves by more than a step, as each change is a message to
// the player.
function setVolume(p, att, fade = 1) {
  if (!p.ready) return;
  const full = clamp(p.maxVolume * AMBIENCE_LEVEL, 0, 100);
  const v = Math.round(full * (BASE_VOLUME + (1 - BASE_VOLUME) * att ** 1.5) * fade);
  if (Math.abs(v - p.playerVolume) < 2 && !(v === 0 && p.playerVolume !== 0)) return;
  p.playerVolume = v;
  try { p.player.setVolume(v); } catch { /* the player is not ready yet */ }
}

// ---------- the sun and the weather ----------

function updateSun(now = new Date()) {
  for (const p of places) {
    p.sun = sunAltitude(p.lat, p.lon, now);
    p.mood = moodAt(p.lat, p.lon, now);
    p.light = daylight(p.sun) * (1 - 0.35 * p.effects.cloud);
  }
  const s = state.session;
  if (s) for (const th of s.things) th.def = defFor(th.place);
}

async function fetchWeather() {
  const q = (k) => places.map((p) => p[k]).join(',');
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${q('lat')}&longitude=${q('lon')}&elevation=${q('elevation')}`
    + '&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m,precipitation,snowfall&timezone=GMT';
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data) ? data : [data];
    list.forEach((d, i) => {
      places[i].weather = d.current;
      places[i].effects = weatherEffects(d.current);
    });
    state.weatherAt = Date.now();
    state.weatherError = null;
  } catch (err) {
    state.weatherError = String(err.message || err);
    console.warn('Weather unavailable:', err);
  }
  updateSun();
  const s = state.session;
  if (s) for (const th of s.things) th.motion = th.place.effects.wind;
  updateCaptions();
}

function weatherText(p) {
  const w = p.weather;
  if (!w) return state.weatherError ? 'weather unavailable' : '';
  const parts = [`${Math.round(w.temperature_2m)}°C`, weatherWord(w.weather_code)];
  if (w.wind_speed_10m >= 15) parts.push(`wind ${Math.round(w.wind_speed_10m)} km/h`);
  return parts.filter(Boolean).join(', ');
}

function updateCaptions() {
  const now = new Date();
  for (const p of places) {
    const time = localTime(p.tz, now, true);
    const weather = weatherText(p);
    p.nowEl.textContent = `${time} · ${p.mood}${weather ? ` · ${weather}` : ''}`;
    p.listEl.textContent = `${localTime(p.tz, now)} · ${p.mood}`;
  }
  const mine = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
  $('here').innerHTML = `← west, earlier &nbsp; <strong>You · ${mine}</strong> &nbsp; east, later →`;
}

// ---------- the shared clock ----------

// The breath and the chord every listener shares now (see clockGrid in theory.js).
function updateBreath() {
  const wall = Date.now() / 1000;
  const into = wall % PHRASE;
  const swell = into < INHALE ? into / INHALE : 1 - (into - INHALE) / (PHRASE - INHALE);
  const chord = Math.floor(Math.floor(wall / PHRASE) / LIVE.chordEvery);
  const name = LIVE.chordNames[chord % LIVE.chordNames.length];
  $('breath').style.setProperty('--breath', (0.45 + 0.55 * Math.sin((swell * Math.PI) / 2)).toFixed(3));
  const text = `${name} · the same chord for everyone listening now`;
  if ($('chord').textContent !== text) $('chord').textContent = text;
}

// ---------- the session ----------

function defFor(p) {
  const night = p.mood === 'night';
  const voice = night ? p.night : p.day;
  const soft = p.mood === 'dawn' || p.mood === 'dusk' ? 0.85 : 1;
  return {
    id: p.id,
    label: p.title,
    instrument: voice.instrument,
    octave: voice.octave || 0,
    gain: (voice.gain ?? 1) * soft,
    motif: night ? nightMotif(p.motif) : p.motif,
  };
}

function instruments() {
  const ids = new Set([LIVE.rain, LIVE.snow, ...LIVE.groove.map((g) => g.instrument), ...LIVE.loops.instruments]);
  for (const p of LIVE.places) [p.day.instrument, p.night.instrument].forEach((id) => ids.add(id));
  ids.delete('fmbell'); // synthesised
  return [...ids];
}

function updateStartButton() {
  if (state.session || state.ending) return;
  $('startLive').disabled = false;
}

async function start() {
  if (state.session || state.ending) return;
  const interactive = $('follow').checked;
  const minutes = Number(START_MINUTES) || Number($('minutes').value) || 4;
  const level = LEVELS[document.querySelector('input[name="level"]:checked')?.value] || LEVELS[DEFAULT_LEVEL];

  // These must happen inside the tap or click.
  const audioReady = music.unlock();
  listenToMotion();
  for (const p of places) {
    if (!p.ready) continue;
    try {
      p.player.unMute();
      p.player.playVideo();
    } catch { /* not ready */ }
    setVolume(p, 0);
  }

  $('startLive').disabled = true;
  $('status').textContent = 'Starting…';
  try {
    await audioReady;
  } catch (err) {
    $('status').textContent = `Could not start the sound: ${err.message || err}`;
    $('startLive').disabled = false;
    return;
  }

  updateSun();
  const timing = {
    arrive: TIMING.arrive ?? level.interaction.arrive,
    settle: TIMING.settle,
    gap: TIMING.gap ?? level.interaction.gap,
  };
  const total = Math.max(minutes * 60, timing.arrive + timing.settle + 10);
  const tl = timeline(total, timing);
  // The place you face wakes first, then the others outwards from it; how many wake depends on
  // the stress level. The others stay asleep: seen and heard, but they do not sing.
  const byDistance = places.slice().sort((a, b) => Math.abs(wrapDegrees(a.angle - view.yaw)) - Math.abs(wrapDegrees(b.angle - view.yaw)));
  const wake = LIVE.wake[level.id] ?? places.length;
  const things = places.map((p) => {
    const th = { ...createThing(defFor(p), byDistance.indexOf(p), tl), dir: p.dir, place: p };
    if (th.order >= wake) th.wakeAt = Infinity;
    return th;
  });
  music.start(LIVE, things, tl, { level, mix: {}, musicLevel: MUSIC_LEVEL, clock: Date.now() / 1000 });
  for (const th of things) th.motion = th.place.effects.wind; // after start, which resets it

  state.session = {
    interactive,
    level,
    minutes: total / 60,
    tl,
    things,
    participant: $('participant').value.trim(),
    startedAt: new Date().toISOString(),
    sharedPhrase: music.phraseBase,
    atStart: snapshot(),
    actions: [],
    nextDrop: {},
    lastAttend: -1,
    lastVolume: -1,
    lastSky: -1,
    lastHud: -1,
    fade: 1,
  };
  $('start').hidden = true;
  $('status').textContent = '';
  $('stage').focus();
}

function snapshot() {
  const now = new Date();
  return Object.fromEntries(places.map((p) => [p.id, {
    title: `${p.title}, ${p.country}`,
    angle: Math.round(p.angle),
    localTime: localTime(p.tz, now),
    mood: p.mood,
    sunAltitude: Math.round(p.sun * 10) / 10,
    weather: p.weather ? { ...p.weather } : null,
    stream: p.stream,
    youtube: p.youtube,
  }]));
}

function step(s, dt) {
  const t = music.sessionTime();
  if (t < 0) return;
  const phase = phaseAt(t, s.tl);
  const forward = directionOf(view.yaw, view.pitch);
  music.setListener(forward, upOf(view.yaw, view.pitch));

  const attention = s.interactive
    ? Object.fromEntries(s.things.map((th) => [th.id, attentionFor(angleBetween(forward, th.dir), ATTEND_RADIUS, ATTEND_FALLOFF)]))
    : scriptedAttention(s.things, t, s.tl);

  let singing = s.things.filter((th) => th.state === 'singing').length;
  for (const th of [...s.things].sort((a, b) => attention[b.id] - attention[a.id])) {
    const action = stepThing(th, {
      dt, t, attention: attention[th.id], phase,
      canSing: singing < s.level.interaction.maxSinging,
      dwell: s.level.interaction.dwell,
      notice: s.level.interaction.notice,
    });
    if (!action) continue;
    if (action === 'sing') singing++;
    if (action === 'rest') singing--;
    music.onAction(th, action);
    s.actions.push([Math.round(t * 10) / 10, th.id, action]);
  }

  if (t - s.lastAttend >= 0.066) {
    s.lastAttend = t;
    music.attend(Object.fromEntries(s.things.map((th) => [th.id, th.att])));
  }
  if (t - s.lastVolume >= 0.15) {
    s.lastVolume = t;
    for (const th of s.things) setVolume(th.place, th.att, s.fade);
  }
  for (const th of s.things) glow(th, t, dt, s.level);
  weatherDrops(s, t, phase);
  if (t - s.lastSky >= 0.2) {
    s.lastSky = t;
    shade(Object.fromEntries(s.things.map((th) => [th.id, th.att])));
  }
  if (DEBUG && t - s.lastHud >= 0.25) {
    s.lastHud = t;
    hud(s, t, phase);
  }
  if (phase === 'end') finish(false);
}

// Rain or snow at a place: now and then a few falling notes from its window.
function weatherDrops(s, t, phase) {
  if (phase === 'end' || t < 8) return;
  for (const th of s.things) {
    const fx = th.place.effects;
    if (!fx.wet) continue;
    const due = s.nextDrop[th.id] ?? (s.nextDrop[th.id] = t + Math.random() * 6);
    if (t < due) continue;
    music.event('ripple', fx.intensity * (phase === 'settle' ? 0.6 : 1), th.id, fx.wet === 'snow' ? LIVE.snow : LIVE.rain);
    s.actions.push([Math.round(t * 10) / 10, th.id, fx.wet]);
    s.nextDrop[th.id] = t + (5 + Math.random() * 8) / (0.6 + fx.intensity);
  }
}

// The light around a window: gathers while the gaze rests on a woken place, pulses with the beat
// while it sings, and fades with its memory (as the glow in the Video Room).
// The most stressed level shows no glow, as in the Video Room.
function glow(th, t, dt, level) {
  let target = 0;
  if (!level.interaction.glow) target = 0;
  else if (th.state === 'singing') target = 0.75 + 0.2 * Math.sin((t * 2 * Math.PI) / 1.25);
  else if (th.state === 'stirring' || th.state === 'remembered') {
    target = 0.55 * Math.min(1, th.dwell / level.interaction.dwell) + 0.1 * th.att + (th.state === 'remembered' ? 0.25 * th.memory : 0);
  }
  th.glow = (th.glow || 0) + (target - (th.glow || 0)) * (1 - Math.exp(-dt / 0.25));
  th.place.el.style.setProperty('--glow', th.glow.toFixed(3));
  th.place.el.style.setProperty('--att', th.att.toFixed(3));
}

// The sky and the bed's brightness follow the places you look at (and a little of all of them).
function shade(weights) {
  let total = 0.3;
  let light = 0;
  const colour = [0, 0, 0];
  const mean = places.reduce((a, p) => a + p.light, 0) / places.length;
  const meanSky = places.map((p) => skyColour(p.light, p.effects.cloud)).reduce((a, c) => a.map((x, i) => x + c[i] / places.length), [0, 0, 0]);
  light += 0.3 * mean;
  meanSky.forEach((x, i) => { colour[i] += 0.3 * x; });
  for (const p of places) {
    const w = weights[p.id] || 0;
    if (w <= 0) continue;
    total += w;
    light += w * p.light;
    skyColour(p.light, p.effects.cloud).forEach((x, i) => { colour[i] += w * x; });
  }
  light /= total;
  const c = colour.map((x) => Math.round(x / total));
  const dark = c.map((x) => Math.round(x * 0.35));
  $('sky').style.background = `radial-gradient(ellipse 120% 90% at 50% 45%, rgb(${c}) 0%, rgb(${dark}) 75%)`;
  if (music.running && state.session) music.setBrightness(light);
}

function gazeWeights() {
  const forward = directionOf(view.yaw, view.pitch);
  return Object.fromEntries(places.map((p) => [p.id, attentionFor(angleBetween(forward, p.dir), ATTEND_RADIUS, ATTEND_FALLOFF)]));
}

function finish(early) {
  const s = state.session;
  if (!s || state.ending) return;
  state.ending = true;
  music.fadeOut(early ? 3 : 6);
  $('fader').style.transitionDuration = early ? '2.5s' : '5.5s';
  $('fader').style.opacity = '1';
  const fadeStart = performance.now();
  const ms = early ? 3000 : 6000;
  const fadeTimer = setInterval(() => {
    const f = Math.max(0, 1 - (performance.now() - fadeStart) / ms);
    for (const th of s.things) setVolume(th.place, th.att, f);
  }, 150);
  saveLog({
    app: 'video-room-live',
    participant: s.participant,
    scene: 'live',
    mode: 'look',
    interactive: s.interactive,
    level: s.level.id,
    minutes: s.minutes,
    startedAt: s.startedAt,
    endedAt: new Date().toISOString(),
    endedEarly: early,
    secondsPlayed: Math.round(music.sessionTime()),
    homeLongitude: Math.round(HOME_LON * 10) / 10,
    sharedPhraseAtStart: s.sharedPhrase,
    places: s.atStart,
    things: Object.fromEntries(s.things.map((th) => [th.id, {
      label: th.place.title,
      lookedSeconds: Math.round(th.lookedSeconds),
      sangAt: th.sungAt,
      streamAtEnd: th.place.stream,
    }])),
    events: { ...music.counts },
    actions: s.actions,
    device: navigator.userAgent,
  });
  refreshLog();
  setTimeout(() => {
    clearInterval(fadeTimer);
    music.stop();
    for (const p of places) if (p.ready) try { p.player.mute(); } catch { /* gone */ }
    $('hud').hidden = true;
    $('end').hidden = false;
    $('fader').style.opacity = '0.6';
  }, ms);
}

// ---------- debug view ----------

function hud(s, t, phase) {
  const el = $('hud');
  el.hidden = false;
  const f = (x, n = 2) => (x == null ? '–' : Number(x).toFixed(n));
  const lines = [
    `live  ${phase}  ${f(t, 1)} / ${s.tl.total} s  ${s.interactive ? 'gaze' : 'no gaze'}  stress ${s.level.id}  yaw ${f(view.yaw, 0)} pitch ${f(view.pitch, 0)}`,
    `shared phrase ${music.phraseNumber ?? '–'}  chord ${LIVE.chordNames[Math.floor((music.phraseNumber ?? 0) / LIVE.chordEvery) % LIVE.chordNames.length]}  events ${JSON.stringify(music.counts)}`,
    `weather ${state.weatherAt ? new Date(state.weatherAt).toISOString().slice(11, 16) + ' UTC' : state.weatherError || 'loading'}  home lon ${f(HOME_LON, 1)}`,
    '',
    'place     angle state       att   mood   sun    light wind  wet   vol stream     behind instrument',
  ];
  for (const th of s.things) {
    const p = th.place;
    lines.push(`${p.id.padEnd(10)}${f(p.angle, 0).padStart(5)} ${th.state.padEnd(12)}${f(th.att).padEnd(6)}${p.mood.padEnd(7)}${f(p.sun, 1).padStart(6)} ${f(p.light).padEnd(6)}${f(p.effects.wind).padEnd(6)}${String(p.effects.wet || '–').padEnd(6)}${String(p.playerVolume).padStart(3)} ${p.stream.padEnd(11)}${f(p.behind, 0).padStart(5)}s ${th.def.instrument}`);
  }
  el.textContent = lines.join('\n');
}

// ---------- wiring ----------

let last = performance.now();
let lastCaption = 0;
let lastIdleSky = 0;
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  applyView();
  updateBreath();
  if (now - lastCaption > 1000) {
    lastCaption = now;
    updateCaptions();
  }
  const s = state.session;
  if (s && music.running && !state.ending) step(s, dt);
  else if (!s && now - lastIdleSky > 200) {
    lastIdleSky = now;
    shade(gazeWeights());
  }
  requestAnimationFrame(tick);
}

const refreshLog = wireLogControls({ count: $('logCount'), download: $('download'), clear: $('clear') });
if (params.get('interactive') === '0') $('follow').checked = false;
$('startLive').addEventListener('click', start);
$('again').addEventListener('click', () => location.reload());

buildRing();
layout();
addEventListener('resize', layout);
wireLooking();
updateSun();
updateCaptions();
fetchWeather();
setInterval(fetchWeather, WEATHER_EVERY);
setInterval(() => updateSun(), 30000);
setInterval(() => { for (const p of places) if (p.stream === 'live') toLiveEdge(p); }, 20000);
loadYouTube();
music.bank.load(instruments()).catch((err) => console.warn(err));
updateStartButton();
requestAnimationFrame(tick);

// For checking from the browser console or an automated test.
window.liveRoom = { state, music, view, places, LIVE };
