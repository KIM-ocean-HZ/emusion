// Video Room: a 360° video whose music follows what happens in it and where the viewer looks.
// See docs/2026-11-30-360-video-music-design.md for the design.

import { SCENES } from './scenes.js';
import { MusicEngine, instrumentsOf } from './engine.js';
import { VideoSampler, SoundBands } from './analysis.js';
import { OnsetDetector } from './detect.js';
import { timeline, phaseAt, createThing, stepThing, scriptedAttention, MAX_SINGING, DWELL } from './score.js';
import { uvToDirection, directionToUv, angleBetween, attentionFor } from './geometry.js';
import { saveLog, wireLogControls } from './log.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug') && params.get('debug') !== '0';
const GLOW = params.get('glow') !== '0';
const MUSIC_LEVEL = Number(params.get('music')) || 1;
const AMBIENCE_LEVEL = Number(params.get('amb')) || 1;
const QUALITY = ['hd', 'sd'].includes(params.get('q')) ? params.get('q') : (isPhoneOrTablet() ? 'sd' : 'hd');
const START_MINUTES = params.get('min');
// Shorter parts for a quick demonstration or an automated check, e.g. ?arrive=15&gap=8
const TIMING = {
  arrive: Number(params.get('arrive')) || 30,
  settle: Number(params.get('settle')) || 35,
  gap: Number(params.get('gap')) || 14,
};

const $ = (id) => document.getElementById(id);
const sceneEl = document.querySelector('a-scene');
const video = $('vid');
const music = new MusicEngine();
const THREE = window.AFRAME.THREE;

const state = { scene: SCENES[0], session: null, ending: false };

function isPhoneOrTablet() {
  const ua = navigator.userAgent;
  if (/OculusBrowser|Quest|Pico|Wolvic/i.test(ua)) return false;
  if (/iPhone|iPad|Android/i.test(ua)) return true;
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1; // iPadOS reports itself as a Mac
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const videoUrl = (scene) => `assets/video/${scene.video}-${QUALITY}.mp4`;
const posterUrl = (scene) => `assets/posters/${scene.video}.jpg`;

// ---------- start screen ----------

function renderScenes() {
  const list = $('scenes');
  SCENES.forEach((scene, i) => {
    const label = document.createElement('label');
    label.className = 'card';
    label.innerHTML = `<input type="radio" name="scene" value="${i}" ${i === 0 ? 'checked' : ''}>
      <img alt="" loading="lazy"><span></span>`;
    const img = label.querySelector('img');
    img.src = posterUrl(scene);
    img.onerror = () => { img.style.visibility = 'hidden'; };
    const text = label.querySelector('span');
    text.textContent = scene.title;
    const place = document.createElement('small');
    place.textContent = scene.place;
    text.appendChild(place);
    label.querySelector('input').addEventListener('change', () => choose(i));
    list.appendChild(label);
  });
}

function choose(i) {
  const scene = SCENES[i];
  state.scene = scene;
  const c = scene.credit;
  $('credit').textContent = `Stand-in video: “${c.title}” by ${c.by} (YouTube), for internal demonstration only.`;
  $('status').textContent = '';
  $('preview').setAttribute('src', posterUrl(scene));
  $('preview').setAttribute('color', '#ffffff');
  video.loop = scene.loop;
  video.src = videoUrl(scene);
  video.load();
  setStartEnabled(true);
  loadInstruments(scene);
}

// The scene's recorded instruments load while the start screen is open. Starting earlier is
// fine: anything not yet loaded is played by a synthesised stand-in.
async function loadInstruments(scene) {
  const note = $('loading');
  note.textContent = 'Loading instruments…';
  await music.prepare(scene, (done, total) => {
    if (state.scene === scene) note.textContent = done < total ? `Loading instruments… ${done} / ${total}` : '';
  });
  if (state.scene !== scene) return;
  const missing = instrumentsOf(scene).filter((id) => !music.bank.has(id));
  note.textContent = missing.length ? `Some instruments could not load (${missing.join(', ')}); synthesised sounds stand in.` : '';
}

function setStartEnabled(on) {
  $('startLook').disabled = !on;
  $('startVR').disabled = !on;
}

video.addEventListener('error', () => {
  const e = video.error;
  // Switching places aborts the previous load; that is not a missing file.
  if (state.session || !e || e.code === e.MEDIA_ERR_ABORTED) return;
  if (!video.currentSrc.endsWith(videoUrl(state.scene))) return;
  $('status').textContent = `This video could not be loaded (${videoUrl(state.scene)}). If it is missing, run tools/prepare-videos.sh; see the README.`;
  setStartEnabled(false);
});
video.addEventListener('loadeddata', () => {
  if (state.session) return;
  $('status').textContent = '';
  setStartEnabled(true);
});

// ---------- the session ----------

async function start(mode) {
  if (state.session || state.ending) return;
  const scene = state.scene;
  const interactive = $('follow').checked;
  const minutes = Number(START_MINUTES) || Number($('minutes').value) || 4;

  // These must all happen inside the tap or click.
  const audioReady = music.unlock();
  const source = music.attachVideo(video);
  if (!source) video.muted = false;
  video.currentTime = 0;
  const playing = video.play();
  if (mode === 'vr') sceneEl.enterVR().catch((err) => console.warn('Could not enter VR:', err));

  setStartEnabled(false);
  $('status').textContent = 'Starting…';
  try {
    await Promise.all([audioReady, playing]);
  } catch (err) {
    $('status').textContent = `Could not start: ${err.message || err}`;
    setStartEnabled(true);
    return;
  }

  let total = Math.max(minutes * 60, TIMING.arrive + TIMING.settle + 10);
  if (!scene.loop && Number.isFinite(video.duration)) total = Math.min(total, Math.floor(video.duration) - 2);
  const tl = timeline(total, TIMING);
  const things = scene.things.map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  music.start(scene, things, tl, { musicLevel: MUSIC_LEVEL, ambienceLevel: AMBIENCE_LEVEL });

  const session = {
    scene,
    mode,
    interactive,
    minutes: total / 60,
    tl,
    things,
    sampler: new VideoSampler(video),
    bands: source ? new SoundBands(music.ctx, source) : null,
    detectors: scene.events.map((ev) => ({ ...ev, det: new OnsetDetector(ev) })),
    participant: $('participant').value.trim(),
    startedAt: new Date().toISOString(),
    actions: [],
    lastLook: -1,
    lastAttend: -1,
    lastHud: -1,
    brightness: 0,
    warm: null,
    levels: { low: 0, high: 0 },
  };
  session.listenTimer = setInterval(listen, 50);
  state.session = session;

  $('start').hidden = true;
  $('status').textContent = '';
  $('preview').setAttribute('visible', false);
  const sphere = $('sphere');
  sphere.setAttribute('src', '#vid');
  sphere.setAttribute('visible', true);
  $('reticle').hidden = sceneEl.is('vr-mode');
  fade(1, 0, 3000);
  if (DEBUG) showMarkers(things);
  if (GLOW) showGlows(things);
}

// Called every frame by the A-Frame component below.
const forward = new THREE.Vector3();
const up = new THREE.Vector3();
const quat = new THREE.Quaternion();

function viewCamera() {
  const xr = sceneEl.renderer?.xr;
  return xr?.isPresenting ? xr.getCamera() : sceneEl.camera;
}

function frame(dt) {
  const s = state.session;
  if (!s || !music.running || state.ending) return;
  const t = music.sessionTime();
  if (t < 0) return;
  const phase = phaseAt(t, s.tl);

  const cam = viewCamera();
  if (!cam) return;
  cam.getWorldDirection(forward);
  cam.getWorldQuaternion(quat);
  up.set(0, 1, 0).applyQuaternion(quat);
  music.setListener(forward, up);

  const attention = s.interactive
    ? Object.fromEntries(s.things.map((th) => [th.id, attentionFor(angleBetween(forward, th.dir), th.def.r)]))
    : scriptedAttention(s.things, t, s.tl);

  // The most-attended things get the free voices first.
  let singing = s.things.filter((th) => th.state === 'singing').length;
  for (const th of [...s.things].sort((a, b) => attention[b.id] - attention[a.id])) {
    const action = stepThing(th, { dt, t, attention: attention[th.id], phase, canSing: singing < MAX_SINGING });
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
  if (GLOW) glow(s, t, dt);
  if (t - s.lastLook >= 0.2) {
    s.lastLook = t;
    watch(s);
  }
  if (DEBUG && t - s.lastHud >= 0.25) {
    s.lastHud = t;
    hud(s, t, phase);
  }
  if (phase === 'end') finish(false);
}

// What the picture is doing: brightness (overall and where the viewer looks), movement around
// each thing, and the warmth that moves Dawn's harmony.
function watch(s) {
  if (!s.sampler.sample()) return;
  const gaze = directionToUv(forward);
  const norm = (x) => clamp01((x - 0.12) / 0.6);
  s.brightness = 0.55 * norm(s.sampler.mean) + 0.45 * norm(s.sampler.region(gaze.u, gaze.v, 12));
  music.setBrightness(s.brightness);
  for (const th of s.things) th.motion = clamp01(s.sampler.region(th.def.u, th.def.v, th.def.r, 'motion') * 25);
  const L = s.scene.ladder;
  if (L) {
    s.warm = s.sampler.region(L.u, L.v, L.r, 'warm');
    music.setLadder(L.thresholds.filter((x) => s.warm >= x).length);
  }
}

// What the video's own sound is doing, 20 times a second.
function listen() {
  const s = state.session;
  if (!s?.bands || state.ending) return;
  const t = music.sessionTime();
  if (t < 0 || phaseAt(t, s.tl) === 'end') return;
  s.levels = s.bands.levels();
  for (const d of s.detectors) {
    const strength = d.det.push(s.levels[d.band], t);
    if (strength > 0) {
      music.event(d.kind, strength, d.thing);
      s.actions.push([Math.round(t * 10) / 10, d.thing, d.kind]);
    }
  }
}

function finish(early) {
  const s = state.session;
  if (!s || state.ending) return;
  state.ending = true;
  clearInterval(s.listenTimer);
  music.fadeOut(early ? 3 : 6);
  fade(0, 1, early ? 2500 : 5500);
  saveLog({
    app: 'video-room',
    participant: s.participant,
    scene: s.scene.id,
    mode: s.mode,
    interactive: s.interactive,
    minutes: s.minutes,
    quality: QUALITY,
    startedAt: s.startedAt,
    endedAt: new Date().toISOString(),
    endedEarly: early,
    secondsPlayed: Math.round(music.sessionTime()),
    things: Object.fromEntries(s.things.map((th) => [th.id, {
      label: th.def.label,
      lookedSeconds: Math.round(th.lookedSeconds),
      sangAt: th.sungAt,
    }])),
    events: { ...music.counts },
    actions: s.actions,
    device: navigator.userAgent,
  });
  refreshLog();
  setTimeout(() => {
    music.stop();
    video.pause();
    if (sceneEl.is('vr-mode')) sceneEl.exitVR();
    $('reticle').hidden = true;
    $('hud').hidden = true;
    $('markers').innerHTML = '';
    $('glows').innerHTML = '';
    $('end').hidden = false;
  }, early ? 3000 : 6000);
}

function fade(from, to, ms) {
  const fader = $('fader');
  fader.setAttribute('material', 'opacity', from);
  fader.setAttribute('animation__fade', { property: 'material.opacity', from, to, dur: ms, easing: 'linear' });
}

// ---------- the glow: a faint light where the music is listening ----------

function glowTexture() {
  let canvas = document.getElementById('glowTex');
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  canvas.id = 'glowTex';
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 244, 220, 1)');
  grad.addColorStop(0.35, 'rgba(255, 236, 200, 0.45)');
  grad.addColorStop(1, 'rgba(255, 230, 190, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  canvas.hidden = true;
  document.body.appendChild(canvas);
  return canvas;
}

function showGlows(things) {
  glowTexture();
  const root = $('glows');
  root.innerHTML = '';
  for (const th of things) {
    const dist = 40;
    const size = 2 * Math.tan((th.def.r * Math.PI) / 180) * dist * 1.7;
    const el = document.createElement('a-image');
    el.setAttribute('src', '#glowTex');
    el.setAttribute('width', size);
    el.setAttribute('height', size);
    el.setAttribute('material', 'shader: flat; transparent: true; opacity: 0; blending: additive; depthWrite: false');
    el.setAttribute('position', `${th.dir.x * dist} ${1.6 + th.dir.y * dist} ${th.dir.z * dist}`);
    el.addEventListener('loaded', () => el.object3D.lookAt(0, 1.6, 0));
    th.glowEl = el;
    th.glowLevel = 0;
    root.appendChild(el);
  }
}

// Brightens while the gaze rests on a woken thing, blooms and pulses with the beat while it sings,
// and fades with its memory.
function glow(s, t, dt) {
  for (const th of s.things) {
    const mesh = th.glowEl?.getObject3D('mesh');
    if (!mesh) continue;
    let target = 0;
    if (th.state === 'singing') target = 0.3 + 0.08 * Math.sin((t * 2 * Math.PI) / 1.25);
    else if (th.state === 'stirring' || th.state === 'remembered') {
      target = 0.24 * Math.min(1, th.dwell / DWELL) + 0.05 * th.att + (th.state === 'remembered' ? 0.08 * th.memory : 0);
    }
    th.glowLevel += (target - th.glowLevel) * (1 - Math.exp(-dt / 0.25));
    mesh.material.opacity = th.glowLevel;
  }
}

// ---------- debug view ----------

const STATE_COLOURS = { asleep: '#666666', stirring: '#ffffff', singing: '#f2c879', remembered: '#7fb3ff' };

function showMarkers(things) {
  const root = $('markers');
  root.innerHTML = '';
  for (const th of things) {
    const dist = 30;
    const radius = Math.tan((th.def.r * Math.PI) / 180) * dist;
    const ring = document.createElement('a-ring');
    ring.setAttribute('radius-inner', Math.max(0.1, radius - 0.25));
    ring.setAttribute('radius-outer', radius);
    ring.setAttribute('material', 'shader: flat; transparent: true; opacity: 0.7; side: double');
    ring.setAttribute('position', `${th.dir.x * dist} ${1.6 + th.dir.y * dist} ${th.dir.z * dist}`);
    ring.addEventListener('loaded', () => ring.object3D.lookAt(0, 1.6, 0));
    ring.dataset.id = th.id;
    root.appendChild(ring);
  }
}

function hud(s, t, phase) {
  const el = $('hud');
  el.hidden = false;
  const f = (x, n = 2) => (x == null ? '–' : Number(x).toFixed(n));
  const lines = [
    `${s.scene.id}  ${phase}  ${f(t, 1)} / ${s.tl.total} s  ${s.interactive ? 'gaze' : 'no gaze'}  ${QUALITY}`,
    `brightness ${f(s.brightness)}  warm ${f(s.warm)}  ladder ${music.ladder}`,
    `sound low ${f(s.levels.low, 4)}  high ${f(s.levels.high, 4)}  events ${JSON.stringify(music.counts)}`,
    '',
    'thing           state       att   mem   looked  motion',
  ];
  for (const th of s.things) {
    lines.push(`${th.id.padEnd(16)}${th.state.padEnd(12)}${f(th.att).padEnd(6)}${f(th.memory).padEnd(6)}${String(Math.round(th.lookedSeconds)).padEnd(8)}${f(th.motion)}`);
    const ring = document.querySelector(`#markers [data-id="${th.id}"]`);
    if (ring) ring.setAttribute('material', 'color', STATE_COLOURS[th.state]);
  }
  el.textContent = lines.join('\n');
}

// ---------- wiring ----------

window.AFRAME.registerComponent('video-room-loop', {
  tick(time, dtMs) {
    frame(Math.min(0.1, (dtMs || 16) / 1000));
  },
});
sceneEl.setAttribute('video-room-loop', '');

sceneEl.addEventListener('enter-vr', () => { $('reticle').hidden = true; });
sceneEl.addEventListener('exit-vr', () => {
  if (state.session && !state.ending) $('reticle').hidden = false;
});

$('startLook').addEventListener('click', () => start('look'));
$('startVR').addEventListener('click', () => start('vr'));
$('again').addEventListener('click', () => location.reload());
window.addEventListener('keydown', (e) => {
  if (e.key === 'e' || e.key === 'E') finish(true);
  if ((e.key === 'd' || e.key === 'D') && DEBUG) $('hud').hidden = !$('hud').hidden;
});

const refreshLog = wireLogControls({ count: $('logCount'), download: $('download'), clear: $('clear') });

if (navigator.xr?.isSessionSupported) {
  navigator.xr.isSessionSupported('immersive-vr').then((ok) => { $('startVR').hidden = !ok; }).catch(() => {});
}
if (params.get('interactive') === '0') $('follow').checked = false;

renderScenes();
choose(0);

// For checking from the browser console or an automated test.
window.videoRoom = { state, music, instrumentsOf };
