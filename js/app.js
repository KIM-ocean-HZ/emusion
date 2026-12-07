// Emusion (the video room): a 360° video whose music follows what happens in it and where the viewer looks.
// See docs/2026-11-30-360-video-music-design.md for the design.

import { SCENES } from './scenes.js';
import { MusicEngine, instrumentsOf } from './engine.js';
import { VideoSampler, SoundBands } from './analysis.js';
import { OnsetDetector } from './detect.js';
import { timeline, phaseAt, createThing, stepThing, scriptedAttention, wakeNow, arrange, arrangedAttention, wakeForArrangement } from './score.js';
import { LEVELS, DEFAULT_LEVEL } from './levels.js';
import { uvToDirection, directionToUv, angleBetween, attentionFor } from './geometry.js';
import { saveLog, wireLogControls } from './log.js';
import { Explorer } from './explore.js';
import { attentionSource } from './attention.js';
import { degreeAt } from './touch.js';
import { Halos } from './halo.js';
import { Tutorial, TUTORIAL } from './tutorial.js';
import { GROUPS, paletteOf, defaultMix } from './sounds.js';
import { Colour, Motes } from './layers.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug') && params.get('debug') !== '0';
const GLOW = params.get('glow') !== '0';
const LAYERS = params.get('layers') !== '0'; // the picture shows the music (layers.js)
const MUSIC_LEVEL = Number(params.get('music')) || 1;
const AMBIENCE_LEVEL = Number(params.get('amb')) || 1;
const Q_PARAM = ['uhd', 'hd', 'sd'].includes(params.get('q')) ? params.get('q') : null;
const START_MINUTES = params.get('min');
const TUTORIAL_PARAM = params.get('tutorial'); // '1': always teach the first minute; '0': never
const SEEN_KEY = 'emusionTutorialSeen';
// Shorter parts for a quick demonstration or an automated check, e.g. ?arrive=15&gap=8.
// Without them, the stress level sets the arrive part and the waking gap.
const TIMING = {
  arrive: Number(params.get('arrive')) || null,
  settle: Number(params.get('settle')) || 35,
  gap: Number(params.get('gap')) || null,
};
// Over the temporary link (not this computer or its network) the lighter video streams better.
const REMOTE = !/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
const HEVC = (() => {
  try {
    return document.createElement('video').canPlayType('video/mp4; codecs="hvc1.1.6.L180.B0"') !== '';
  } catch {
    return false;
  }
})();

const $ = (id) => document.getElementById(id);
const sceneEl = document.querySelector('a-scene');
const video = $('vid');
const music = new MusicEngine();
const THREE = window.AFRAME.THREE;

const state = { scene: SCENES[0], session: null, ending: false };

// Looking around on a screen: the guide and the smoothed hand controls (see explore.js).
const explorer = new Explorer({ sceneEl, cameraEl: $('camera') });
explorer.blocked = () => !$('mixerFloat').hidden;
explorer.onChange = (on) => {
  $('guideBtn').setAttribute('aria-pressed', String(on));
  $('guideBtn').textContent = on ? 'Guide: on' : 'Guide: off';
};
// A press that stays put on a thing plays it (see "the listener's hand" below).
explorer.touchable = (x, y) => {
  const s = state.session;
  return Boolean(s && !state.ending && s.interactive && s.level.interaction.play && thingAt(x, y));
};
explorer.onTouch = (kind, at) => touch(kind, at);

function isPhoneOrTablet() {
  const ua = navigator.userAgent;
  if (/OculusBrowser|Quest|Pico|Wolvic/i.test(ua)) return false;
  if (/iPhone|iPad|Android/i.test(ua)) return true;
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1; // iPadOS reports itself as a Mac
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
// 5.7K HEVC where the computer decodes HEVC and the scene has an 8K source; 4K H.264 otherwise;
// 2K on phones and over the temporary link. ?q= overrides.
function preferredQuality(scene) {
  if (Q_PARAM) return Q_PARAM === 'uhd' && !scene.uhd ? 'hd' : Q_PARAM;
  if (REMOTE || isPhoneOrTablet()) return 'sd';
  return HEVC && scene.uhd ? 'uhd' : 'hd';
}
// A copy of the project may have only some sizes (npm run setup makes 4K and 2K, or with --small
// only 2K): a size that fails to load is skipped for the next one down.
const QUALITIES = ['uhd', 'hd', 'sd'];
const unavailable = new Set();
function qualityFor(scene) {
  const from = QUALITIES.indexOf(preferredQuality(scene));
  return QUALITIES.slice(from).find((q) => !unavailable.has(`${scene.video}-${q}`)) || 'sd';
}
const videoUrl = (scene) => `assets/video/${scene.video}-${qualityFor(scene)}.mp4`;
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
  $('credit').textContent = `Video: “${c.title}” by ${c.by} (YouTube), used for a presentation.`;
  $('status').textContent = '';
  $('preview').setAttribute('src', posterUrl(scene));
  $('preview').setAttribute('color', '#ffffff');
  video.loop = scene.loop;
  video.src = videoUrl(scene);
  video.load();
  setStartEnabled(true);
  loadInstruments(scene);
  renderMixer(scene);
  prefetchMix();
}

// ---------- the sounds of the place: the listener's mix ----------

const natureEls = {};
let ambienceList = []; // the recordings this copy of the project has (assets/ambience/manifest.json)

async function loadAmbienceList() {
  try {
    const res = await fetch('assets/ambience/manifest.json');
    if (!res.ok) throw new Error(res.status);
    ambienceList = (await res.json()).ambiences;
  } catch {
    ambienceList = [];
    $('mixerNote').textContent = 'The recordings are not prepared yet (run tools/prepare-ambience.mjs).';
  }
  renderMixer(state.scene);
  prefetchMix();
}

// The panel offers only the sounds that belong to the chosen place (js/sounds.js), by kind:
// water, air, living things, people; and, last, the video's own sound.
function renderMixer(scene) {
  const palette = paletteOf(scene, new Set(ambienceList.map((a) => a.id)));
  const rows = [...palette, { id: 'video', label: 'The video\'s own sound', group: 'video' }];
  const list = $('mixerRows');
  list.innerHTML = '';
  let group = null;
  for (const r of rows) {
    if (r.group !== group) {
      group = r.group;
      const heading = document.createElement('h3');
      heading.textContent = GROUPS[group] || 'The recording itself';
      list.appendChild(heading);
    }
    const row = document.createElement('label');
    row.className = 'mixrow';
    row.innerHTML = `<input type="checkbox"><span></span><input type="range" min="0" max="100" step="1">`;
    row.querySelector('span').textContent = r.label;
    const [box, slider] = row.querySelectorAll('input');
    box.dataset.id = r.id;
    slider.dataset.id = r.id;
    box.addEventListener('change', () => { if (box.checked && Number(slider.value) === 0) slider.value = 50; applyMix(r.id); prefetchMix(); });
    slider.addEventListener('input', () => { box.checked = Number(slider.value) > 0; applyMix(r.id); });
    slider.addEventListener('change', prefetchMix);
    list.appendChild(row);
  }
  setMix(defaultMix(scene));
}

function setMix(mix) {
  for (const slider of document.querySelectorAll('#mixerRows input[type=range]')) {
    const v = Math.round(100 * (mix[slider.dataset.id] ?? 0));
    slider.value = v;
    slider.parentElement.querySelector('input[type=checkbox]').checked = v > 0;
  }
}

function readMix() {
  const mix = {};
  for (const slider of document.querySelectorAll('#mixerRows input[type=range]')) {
    const on = slider.parentElement.querySelector('input[type=checkbox]').checked;
    mix[slider.dataset.id] = on ? Number(slider.value) / 100 : 0;
  }
  return mix;
}

// Each recording is downloaded whole, once, and played from memory (it stays compressed, 6–13 MB).
// Streamed instead, every playing recording kept a connection to the server open, and with a
// few of them the browser's limit of six connections per server starved the video, which then
// stalled.
const ambienceBlobs = {}; // id → promise of an object URL
const ambienceUrls = {}; // id → object URL, once downloaded
function fetchAmbience(id) {
  const a = ambienceList.find((x) => x.id === id);
  if (!a) return Promise.resolve(null);
  ambienceBlobs[id] ??= fetch(`assets/ambience/${a.file}`)
    .then((res) => (res.ok ? res.blob() : Promise.reject(new Error(res.status))))
    .then((blob) => { ambienceUrls[id] = URL.createObjectURL(blob); return ambienceUrls[id]; })
    .catch((err) => { console.warn(`${id} could not be downloaded:`, err); delete ambienceBlobs[id]; return null; });
  return ambienceBlobs[id];
}

// The recordings switched on in the start screen are fetched while it is open.
function prefetchMix() {
  for (const [id, level] of Object.entries(readMix())) if (id !== 'video' && level > 0) fetchAmbience(id);
}

// The others, one at a time, so that switching one on later never needs to stream: during a session
// on a computer, and on any device when the Sounds panel is opened.
// (Only the place's own sounds: the others cannot be chosen.)
function prefetchAll() {
  const ids = Object.keys(readMix()).filter((id) => id !== 'video');
  return ids.reduce((chain, id) => chain.then(() => fetchAmbience(id)), Promise.resolve());
}

function natureEl(id) {
  if (!natureEls[id]) {
    const a = ambienceList.find((x) => x.id === id);
    const el = new Audio();
    el.crossOrigin = 'anonymous';
    el.loop = true;
    el.preload = 'auto'; // created only when switched on
    natureEls[id] = el;
    if (ambienceUrls[id]) {
      el.src = ambienceUrls[id];
      return el;
    }
    // Play straight away (this happens inside a click); while the download is not finished,
    // stream, then move to the downloaded copy at the same moment in the recording.
    el.src = `assets/ambience/${a.file}`;
    fetchAmbience(id).then((url) => {
      if (!url || el.src === url) return;
      const at = el.currentTime;
      const playing = !el.paused;
      el.src = url;
      el.currentTime = at;
      if (playing) el.play().catch((err) => console.warn(`${id} did not continue:`, err));
    });
  }
  return natureEls[id];
}

// Changing a level during a session (the click or drag allows starting playback).
function applyMix(id) {
  if (!state.session) return;
  const level = readMix()[id] ?? 0;
  if (id === 'video') {
    music.setNature(id, level);
    return;
  }
  if (level > 0) {
    const el = natureEl(id);
    music.addNature(id, el, level);
    if (el.paused) el.play().catch((err) => console.warn(`${id} did not start:`, err));
  } else {
    music.setNature(id, 0);
    natureEls[id]?.pause();
  }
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
  const q = qualityFor(state.scene);
  if (q !== 'sd') {
    unavailable.add(`${state.scene.video}-${q}`);
    video.src = videoUrl(state.scene);
    video.load();
    return;
  }
  $('status').textContent = `This video could not be loaded (${videoUrl(state.scene)}). If it is missing, run "npm run setup"; see the README.`;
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
  const level = LEVELS[document.querySelector('input[name="level"]:checked')?.value] || LEVELS[DEFAULT_LEVEL];
  const guided = document.querySelector('input[name="look"]:checked')?.value === 'guide';
  const mix = readMix();

  // These must all happen inside the tap or click.
  const audioReady = music.unlock();
  const source = music.attachVideo(video);
  if (!source) video.muted = false;
  video.currentTime = 0;
  const playing = video.play();
  // Only the recordings that are switched on are loaded: browsers allow few media streams at once.
  for (const [id, level] of Object.entries(mix)) {
    if (id === 'video' || !(level > 0) || !ambienceList.some((a) => a.id === id)) continue;
    const el = natureEl(id);
    music.attachNature(id, el);
    el.currentTime = 0;
    el.play().catch((err) => console.warn(`${id} did not start:`, err));
  }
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

  // A first visit is taught by doing (tutorial.js). It needs things that answer and show a light.
  const teach = wantsTutorial() && interactive && (guided || (GLOW && level.interaction.glow));
  const timing = {
    arrive: TIMING.arrive ?? (teach && !guided ? TUTORIAL.arrive : level.interaction.arrive),
    settle: TIMING.settle,
    gap: TIMING.gap ?? level.interaction.gap,
  };
  let total = Math.max(minutes * 60, timing.arrive + timing.settle + 10);
  if (!scene.loop && Number.isFinite(video.duration)) total = Math.min(total, Math.floor(video.duration) - 2);
  const tl = timeline(total, timing);
  const things = scene.things.slice(0, level.interaction.things)
    .map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  // The written arrangement (score.js): what the guide performs, the same every time. A guided
  // session wakes each thing just before its first entry and plays from a fixed seed.
  const cues = arrange(things, tl, { maxSinging: level.interaction.maxSinging });
  if (guided && mode !== 'vr') wakeForArrangement(things, cues, tl);
  const seed = guided ? [...scene.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) : Date.now();
  music.start(scene, things, tl, { seed, level, mix, musicLevel: MUSIC_LEVEL, ambienceLevel: AMBIENCE_LEVEL });
  let tutorial = null;
  if (teach) {
    tutorial = new Tutorial({ input: mode === 'vr' ? 'vr' : isPhoneOrTablet() ? 'touch' : 'mouse', guided, play: level.interaction.play });
    if (!guided) {
      // The first thing wakes once the listener has looked around, the others when the guide
      // is done; meanwhile the self-running layers stay low, so what the listener causes is clear.
      for (const th of things) th.wakeAt = Infinity;
      music.holdAuto(0.35);
    }
  }

  const session = {
    scene,
    mode,
    interactive,
    level,
    mix,
    minutes: total / 60,
    tl,
    things,
    cues,
    sampler: new VideoSampler(video),
    bands: source ? new SoundBands(music.ctx, source) : null,
    detectors: scene.events.map((ev) => ({ ...ev, det: new OnsetDetector(ev) })),
    guided,
    guideSeconds: 0,
    touch: null, // the thing being played, while a press lasts
    played: 0, // notes the listener has played
    tutorial,
    turned: 0, // degrees the view has turned so far
    lastForward: null,
    source: 'view', // where attention is read from: the pointer or the centre of the view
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
  if (GLOW && level.interaction.glow) session.halos = new Halos(THREE, sceneEl.object3D, things);
  session.colour = showColour(scene, things, level);
  if (LAYERS && level.effects.motes > 0) session.motes = new Motes(THREE, sceneEl.object3D, { level: level.effects.motes });
  $('soundsBtn').hidden = sceneEl.is('vr-mode');
  $('guideBtn').hidden = sceneEl.is('vr-mode');
  $('mixerFloat').appendChild($('mixer'));
  explorer.begin(things, { guided, cues, tl });
  if (tutorial) $('coach').hidden = false;
  else if (!sceneEl.is('vr-mode')) showLookHint(guided);
  if (!REMOTE && !isPhoneOrTablet()) setTimeout(prefetchAll, 8000); // after the video has a head start
}

// A short note on how to look around, which fades after a few seconds.
function showLookHint(guided) {
  const el = $('lookHint');
  el.textContent = guided
    ? 'The view drifts slowly on its own. Drag, swipe or use the arrow keys to look yourself.'
    : (isPhoneOrTablet() ? 'Move the phone around you, or drag.' : 'Drag, swipe with two fingers, use the arrow keys, or rest the pointer near the left or right edge.');
  el.classList.remove('gone');
  el.hidden = false;
  setTimeout(() => el.classList.add('gone'), 7000);
  setTimeout(() => { el.hidden = true; }, 9000);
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
  if (s.lastForward) s.turned += angleBetween(forward, s.lastForward);
  s.lastForward = (s.lastForward || new THREE.Vector3()).copy(forward);
  explorer.frame(dt, t, forward, phase);
  if (explorer.guiding()) s.guideSeconds += dt;
  cam.getWorldQuaternion(quat);
  up.set(0, 1, 0).applyQuaternion(quat);
  music.setListener(forward, up);

  // What the listener attends to: on a computer, what the mouse pointer rests on; otherwise (a
  // phone, a headset, a parked or steering pointer, the guide) the centre of the view.
  const p = explorer.pointerState();
  s.source = attentionSource({
    hasPointer: p.has, overScene: p.over, sinceMove: p.sinceMove, steering: p.steering, vr: sceneEl.is('vr-mode'), guiding: explorer.guiding(),
  });
  const aim = s.source === 'pointer' ? directionAt(p.x, p.y, cam) : forward;
  let attention;
  if (!s.interactive) {
    attention = scriptedAttention(s.things, t, s.tl);
  } else {
    attention = Object.fromEntries(s.things.map((th) => [th.id, attentionFor(angleBetween(aim, th.dir), th.def.r)]));
    if (explorer.guided && !sceneEl.is('vr-mode')) {
      // With the guide on, the written arrangement says who sings. The listener's pointer can
      // still add to it; the centre of the view cannot (the guide's own moves would play things).
      const written = arrangedAttention(s.cues, s.things, t);
      for (const th of s.things) attention[th.id] = Math.max(written[th.id], s.source === 'pointer' ? attention[th.id] : 0);
    }
  }
  if (s.touch) attention[s.touch.th.id] = 1; // a thing being played has all the attention
  showPointing(s, p);

  // The most-attended things get the free voices first.
  let singing = s.things.filter((th) => th.state === 'singing').length;
  for (const th of [...s.things].sort((a, b) => attention[b.id] - attention[a.id])) {
    const action = stepThing(th, {
      dt, t, attention: attention[th.id], phase,
      canSing: singing < s.level.interaction.maxSinging,
      dwell: s.level.interaction.dwell,
      notice: s.level.interaction.notice,
      stir: s.level.interaction.stir,
    });
    if (!action) continue;
    if (action === 'sing') singing++;
    if (action === 'rest') singing--;
    music.onAction(th, action);
    s.actions.push([Math.round(t * 10) / 10, th.id, action]);
  }

  if (t - s.lastAttend >= 0.066) {
    s.lastAttend = t;
    music.attend(Object.fromEntries(s.things.map((th) => [th.id, th.att])), { touching: Boolean(s.touch) });
  }
  showGuide(s, cam);
  if (s.tutorial) coach(s, t);
  s.halos?.update(s.things, { dwell: s.level.interaction.dwell, t, beacon: s.tutorial?.beacon ? s.things[0].id : null }, dt);
  showMusic(s, t, phase, dt);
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
  explorer.end();
  const lens = sceneEl.camera;
  if (lens?.isPerspectiveCamera && lens.zoom !== 1) {
    lens.zoom = 1;
    lens.updateProjectionMatrix();
  }
  music.fadeOut(early ? 3 : 6);
  fade(0, 1, early ? 2500 : 5500);
  saveLog({
    app: 'video-room',
    participant: s.participant,
    scene: s.scene.id,
    mode: s.mode,
    interactive: s.interactive,
    minutes: s.minutes,
    quality: qualityFor(s.scene),
    level: s.level.id,
    nature: readMix(),
    guided: s.guided,
    guideSeconds: Math.round(s.guideSeconds),
    arrangement: s.guided ? s.cues.map((c) => [c.id, Math.round(c.from), Math.round(c.to)]) : undefined,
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
    s.halos?.dispose();
    s.motes?.dispose();
    s.colour?.clear();
    $('soundsBtn').hidden = true;
    $('guideBtn').hidden = true;
    $('mixerFloat').hidden = true;
    $('coach').hidden = true;
    for (const el of Object.values(natureEls)) el.pause();
    $('end').hidden = false;
  }, early ? 3000 : 6000);
}

function fade(from, to, ms) {
  const fader = $('fader');
  fader.setAttribute('material', 'opacity', from);
  fader.setAttribute('animation__fade', { property: 'material.opacity', from, to, dur: ms, easing: 'linear' });
}

// ---------- the listener's hand: pointing at things and playing them ----------

const ray = new THREE.Vector3();
const eye = new THREE.Vector3();
const elevation = (d) => (Math.asin(Math.max(-1, Math.min(1, d.y))) * 180) / Math.PI;

// The direction, from the viewer, of a point in the window.
function directionAt(x, y, cam = viewCamera()) {
  const rect = sceneEl.canvas.getBoundingClientRect();
  ray.set(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2, 0.5).unproject(cam);
  cam.getWorldPosition(eye);
  return ray.sub(eye).normalize();
}

// The thing at a point in the window (the nearest, if two overlap), or null.
function thingAt(x, y, margin = 3) {
  const s = state.session;
  if (!s) return null;
  const d = directionAt(x, y);
  let best = null;
  for (const th of s.things) {
    const a = angleBetween(d, th.dir);
    if (a <= th.def.r + margin && (!best || a < best.a)) best = { th, a };
  }
  return best?.th || null;
}

// The centre dot marks where a phone or a parked pointer is "looking"; a mouse needs none, and
// shows a hand over anything that can be played.
function showPointing(s, p) {
  const dot = s.source === 'view' && !sceneEl.is('vr-mode') && !explorer.guiding();
  if ($('reticle').hidden === dot) $('reticle').hidden = !dot;
  const hand = p.has && p.over && !p.steering && explorer.touchable(p.x, p.y) ? 'pointer' : '';
  if (sceneEl.canvas.style.cursor !== hand) sceneEl.canvas.style.cursor = hand;
}

// A press that stays put on a thing plays it: the note under the pointer at once, higher above
// the thing's centre and lower below, a new note each time the pointer crosses into the next. On
// release the thing wakes if it slept and carries on with those notes, in its own rhythm.
function touch(kind, at) {
  const s = state.session;
  if (!s || state.ending) return;
  const t = music.sessionTime();
  if (kind === 'hold' || kind === 'tap') {
    const th = thingAt(at.x, at.y);
    if (!th) return;
    s.touch = { th, last: null, at: 0, played: [] };
    playUnder(s, at, t);
    if (kind === 'tap') endTouch(s, t);
  } else if (kind === 'stroke' && s.touch) {
    playUnder(s, at, t);
  } else if (kind === 'release' && s.touch) {
    endTouch(s, t);
  }
}

function playUnder(s, at, t) {
  const { th } = s.touch;
  const degree = degreeAt(th.def, elevation(directionAt(at.x, at.y)) - elevation(th.dir));
  const now = performance.now();
  if (degree === s.touch.last || now - s.touch.at < 70) return;
  s.touch.last = degree;
  s.touch.at = now;
  music.playNow(th, degree, 0.62);
  s.played++;
  s.touch.played.push(degree);
  s.actions.push([Math.round(t * 10) / 10, th.id, 'play', degree]);
}

function endTouch(s, t) {
  const { th, played } = s.touch;
  s.touch = null;
  th.offered = played.slice(-6);
  wakeNow(th, t);
  th.dwell = s.level.interaction.dwell; // it carries on without waiting to be looked at again
}

// ---------- the picture shows the music ----------

// Two layers that need no footage of their own (layers.js). Colour: the picture opens slightly
// muted, and its colour returns where the listener points and around whatever sings, until the
// whole place is awake. Motes: every note a thing plays rises from it as a small light. The
// colour layer's few lines in the video sphere's shader also veil what stands under the camera
// (a walk's nodes: `nadir`), so that is kept with ?layers=0.
let colour = null; // one for the page: it belongs to the sphere's material

function showColour(scene, things, level) {
  const strength = LAYERS ? level.effects.colour : 0;
  if (!strength && !scene.nadir) return null;
  const mesh = $('sphere').getObject3D('mesh');
  if (!mesh) return null;
  colour ??= new Colour(THREE, mesh.material, { strength, nadir: scene.nadir || 0 });
  colour.setThings(things);
  return colour;
}

function showMusic(s, t, phase, dt) {
  s.colour?.update(s.things, phase, dt);
  if (!s.motes) return;
  // A note is shown when it is heard: the sound leaves the computer a little after its time.
  for (const n of music.takeNotes(music.ctx.currentTime - (music.ctx.outputLatency || 0))) {
    const th = s.things.find((x) => x.id === n.id);
    if (th) s.motes.note(n, th, s.scene.key, t);
  }
  s.motes.update(t, sceneEl.canvas.height);
}

// ---------- the guide's picture ----------

// The guide dips the picture to dark while it turns to something far away, and pushes in very
// slowly while a view is held (explore.js works both out; here they are applied).
function showGuide(s, cam) {
  const dark = explorer.guideFade || 0;
  if (dark > 0.002 || s.dipped) {
    const mesh = $('fader').getObject3D('mesh');
    if (mesh) mesh.material.opacity = dark > 0.002 ? dark : 0;
    s.dipped = dark > 0.002;
  }
  const zoom = sceneEl.is('vr-mode') ? 1 : explorer.guideZoom || 1;
  if (Math.abs(cam.zoom - zoom) > 1e-4 && cam.isPerspectiveCamera) {
    cam.zoom = zoom;
    cam.updateProjectionMatrix();
  }
}

// Switching the guide on during a session: things that the arrangement needs soon wake in time.
function joinArrangement(s) {
  const times = s.things.map((th) => ({ id: th.id, wakeAt: th.wakeAt }));
  wakeForArrangement(times, s.cues, s.tl);
  s.things.forEach((th, i) => { if (th.state === 'asleep') th.wakeAt = Math.min(th.wakeAt, times[i].wakeAt); });
}

// ---------- the first minute ----------

function wantsTutorial() {
  if (TUTORIAL_PARAM === '1') return true;
  if (TUTORIAL_PARAM === '0') return false;
  return $('teach').checked;
}

// One instruction at a time; each is done by doing it (see tutorial.js).
function coach(s, t) {
  const tut = s.tutorial;
  const before = tut.step;
  const step = tut.update({ t, turned: s.turned, first: s.things[0], played: s.played });
  if (before === 'look' && step !== 'look') wakeNow(s.things[0], t);
  caption(tut.caption());
  if (!tut.done) return;
  s.tutorial = null;
  if (before !== 'drift') {
    // From here the session is an ordinary one: the other things wake in turn.
    wakeNow(s.things[0], t);
    s.things.forEach((th, i) => { if (i > 0 && th.state === 'asleep') th.wakeAt = t + 3 + (i - 1) * s.tl.gap; });
    music.holdAuto(1);
  }
  s.actions.push([Math.round(t * 10) / 10, 'tutorial', 'done', tut.seen.join('>')]);
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch { /* private browsing: it is simply shown again next time */ }
  setTimeout(() => { if (!state.session?.tutorial) $('coach').hidden = true; }, 900);
}

let captionShown = '';
function caption(words) {
  const el = $('coach');
  const key = words ? `${words.text}|${words.sub}` : '';
  if (key === captionShown) return;
  captionShown = key;
  el.classList.add('gone');
  if (!words) return;
  setTimeout(() => {
    if (captionShown !== key) return;
    $('coachText').textContent = words.text;
    $('coachSub').textContent = words.sub;
    el.classList.remove('gone');
  }, el.dataset.shown ? 450 : 0);
  el.dataset.shown = '1';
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
    `${s.scene.id}  ${phase}  ${f(t, 1)} / ${s.tl.total} s  ${s.interactive ? 'gaze' : 'no gaze'}  ${qualityFor(s.scene)}  stress ${s.level.id}  ${f(music.bpmAt(music.ctx.currentTime), 1)} bpm`,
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
// The fader covers everything in the scene, the lights on things included.
$('fader').addEventListener('loaded', () => { const m = $('fader').getObject3D('mesh'); if (m) m.renderOrder = 50; });
if ($('fader').hasLoaded) { const m = $('fader').getObject3D('mesh'); if (m) m.renderOrder = 50; }

sceneEl.addEventListener('enter-vr', () => { $('reticle').hidden = true; });
sceneEl.addEventListener('exit-vr', () => {
  if (state.session && !state.ending) $('reticle').hidden = false;
});

$('startLook').addEventListener('click', () => start('look'));
$('soundsBtn').addEventListener('click', () => {
  $('mixerFloat').hidden = !$('mixerFloat').hidden;
  prefetchAll();
});
$('guideBtn').addEventListener('click', () => {
  explorer.setGuided(!explorer.guided);
  if (explorer.guided && state.session) joinArrangement(state.session);
});
// The stress level suggests how to look around (guided when very stressed) until the listener
// chooses for themselves.
let lookChosen = false;
for (const r of document.querySelectorAll('input[name="look"]')) r.addEventListener('change', () => { lookChosen = true; });
function suggestLook() {
  if (lookChosen) return;
  const level = LEVELS[document.querySelector('input[name="level"]:checked')?.value] || LEVELS[DEFAULT_LEVEL];
  const want = level.interaction.guide ? 'guide' : 'free';
  const radio = document.querySelector(`input[name="look"][value="${want}"]`);
  if (radio) radio.checked = true;
}
for (const r of document.querySelectorAll('input[name="level"]')) r.addEventListener('change', suggestLook);
suggestLook();
$('startVR').addEventListener('click', () => start('vr'));
$('coachSkip').addEventListener('click', () => state.session?.tutorial?.skip());
try {
  $('teach').checked = !localStorage.getItem(SEEN_KEY);
} catch {
  $('teach').checked = true;
}
$('again').addEventListener('click', () => location.reload());
window.addEventListener('keydown', (e) => {
  if (e.key === 'e' || e.key === 'E') finish(true);
  if ((e.key === 'h' || e.key === 'H') && DEBUG) $('hud').hidden = !$('hud').hidden;
});

const refreshLog = wireLogControls({ count: $('logCount'), download: $('download'), clear: $('clear') });

if (navigator.xr?.isSessionSupported) {
  navigator.xr.isSessionSupported('immersive-vr').then((ok) => { $('startVR').hidden = !ok; }).catch(() => {});
}
if (params.get('interactive') === '0') $('follow').checked = false;

renderScenes();
choose(0);
loadAmbienceList();

// For checking from the browser console or an automated test.
window.videoRoom = { state, music, instrumentsOf, natureEls, explorer };
