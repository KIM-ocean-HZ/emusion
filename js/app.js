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
import { degreeAt, HOLD } from './touch.js';
import { Halos } from './halo.js';
import { Tutorial, TUTORIAL } from './tutorial.js';
import { GROUPS, paletteOf, defaultMix } from './sounds.js';
import { Colour, Motes } from './layers.js';
import { WALKS, WALKING, nodeScene, walkAsPlace, linkAt, stayAt, stayCues, walkPicture } from './walks.js';
import { Waymarks } from './waymarks.js';
import { MATERIALS, SOUNDS, SETS, DEFAULT_SET, TOUCH, FeelBank, materialOf, soundOf, soundsOf, strokePan, onSurface, guideTouches, guideStroke, handBrings, slowHand, swayStep, STILL, crossed } from './feel.js';
import { Marks, kindOf, cursorFor, CURSORS, wordsFor } from './marks.js';
import { yawPitchOf } from './explore.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug') && params.get('debug') !== '0';
const GLOW = params.get('glow') !== '0';
const LAYERS = params.get('layers') !== '0'; // the picture shows the music (layers.js)
const MARKS = GLOW && params.get('marks') !== '0'; // each thing shows what it answers to (marks.js)
const TOUCH_LEVEL = Number(params.get('touch')) || 1; // the touch louder (1.5) or softer (0.7) than it is set
// Touching things (the owner's experiment, feel.js): where the option starts. '1': on; 'natural'
// or 'classic': on, with that set of recordings; '0': not offered at all. The listener's own last
// choice under "More settings" decides what a session plays.
const FEEL_PARAM = params.get('feel');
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

// The places to choose from: the ten filmed from one spot, then the ones that can be walked
// through (js/walks.js), each listed by its first node.
const PLACES = [...SCENES, ...WALKS.map(walkAsPlace)];
const walkOf = (scene) => (scene.walk ? WALKS.find((w) => w.id === scene.walk) : null);
// Everything a place needs loaded before it starts: for a walk, the instruments of all its nodes.
function wholeOf(place) {
  const walk = walkOf(place);
  return walk ? { ...place, things: walk.nodes.flatMap((n) => n.things) } : place;
}

const state = { scene: PLACES[0], session: null, ending: false };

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
  if (!s || state.ending || s.walking) return false;
  const th = thingAt(x, y);
  return Boolean((th && s.interactive && s.level.interaction.play) || lightAt(s, x, y));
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
  PLACES.forEach((scene, i) => {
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
    if (scene.walk) {
      const badge = document.createElement('i');
      badge.className = 'badge';
      badge.textContent = 'A walk';
      label.appendChild(badge);
    }
    label.querySelector('input').addEventListener('change', () => choose(i));
    list.appendChild(label);
  });
}

function choose(i) {
  const scene = PLACES[i];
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
  if (wantsFeel()) feelBank.load(soundsOf(scene, feelSet()));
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
  // A walk: the sounds of the nodes ahead as well, so that arriving never waits for a download.
  const walk = walkOf(state.session?.scene || state.scene);
  for (const node of walk?.nodes || []) for (const x of node.sounds) if (!ids.includes(x.id)) ids.push(x.id);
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
  const whole = wholeOf(scene);
  await music.prepare(whole, (done, total) => {
    if (state.scene === scene) note.textContent = done < total ? `Loading instruments… ${done} / ${total}` : '';
  });
  if (state.scene !== scene) return;
  const missing = instrumentsOf(whole).filter((id) => !music.bank.has(id));
  note.textContent = missing.length ? `Some instruments could not load (${missing.join(', ')}); synthesised sounds stand in.` : '';
}

function setStartEnabled(on) {
  $('startLook').disabled = !on;
  $('startVR').disabled = !on;
}

video.addEventListener('error', () => {
  const e = video.error;
  // Switching places aborts the previous load; that is not a missing file.
  if (!e || e.code === e.MEDIA_ERR_ABORTED) return;
  if (state.session) {
    walkVideoFailed(state.session);
    return;
  }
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
  // A place that can be walked through begins at its first node.
  const walk = walkOf(state.scene);
  const scene = walk ? nodeScene(walk, walk.nodes[0].id) : state.scene;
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
  const things = thingsOf(scene, level, tl);
  // The written arrangement (score.js): what the guide performs, the same every time. A guided
  // session wakes each thing just before its first entry and plays from a fixed seed. On a walk
  // the guide stays at each node for its share of the time and plays that node's own sections.
  const stay = walk ? stayAt(walk, scene.node, 0, tl) : null;
  const cues = walk
    ? stayCues(walk, scene.node, things, stay, { maxSinging: level.interaction.maxSinging })
    : arrange(things, tl, { maxSinging: level.interaction.maxSinging });
  if (guided && mode !== 'vr') wakeForArrangement(things, cues, tl);
  if (guided && mode !== 'vr' && walk) wakeTheRest(things, tl.arrive, tl);
  const seed = guided ? [...scene.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) : Date.now();
  music.start(scene, things, tl, { seed, level, mix, musicLevel: MUSIC_LEVEL, ambienceLevel: AMBIENCE_LEVEL, touchLevel: TOUCH_LEVEL });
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
    levelChosen, // whether the listener chose how they feel, or left the level preselected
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
    walk, // the place's nodes, if it can be walked through
    stay, // the guide's stay at this node: { from, to, next }
    walked: walk ? [[0, scene.node]] : null, // where the listener has been, and when
    walking: null, // a walk in progress
    lightsFrom: tl.arrive + 4, // when the lights on the path show
    visited: {}, // what the things of nodes left behind did, for the log
    feelBegan: wantsFeel(), // the session began with Up close on (feel.js)
    feelOn: wantsFeel(), // things come close to the listener; the listener can switch it off
    feelSet: feelSet(), // with which set of recordings
    touchShare: 1, // the listener's share of the close sound's level (the Sounds panel)
    feel: null, // the thing that is close, while it is: { th, material, by, from, until, away, still, phase, share }
    felt: [], // the things that came close so far, for the log
    touches: null, // when the guide brings what close
    hand: null, // where the listener's hand was last frame: { pointer, x, y, aim }
    handSpeed: 0, // how quickly it moves across things (degrees a second, smoothed)
    sway: STILL, // its sway across things, pass by pass (feel.js swayStep)
    quiet: false, // a press is being made, or was and the hand has not moved on since: nothing comes close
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
  planTouches(session);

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
  session.marks = marksOf(session);
  if (walk) session.waymarks = waymarksOf(scene);
  session.colour = showColour(scene, things, level);
  if (LAYERS && level.effects.motes > 0) session.motes = new Motes(THREE, sceneEl.object3D, { level: level.effects.motes });
  $('soundsBtn').hidden = sceneEl.is('vr-mode');
  $('guideBtn').hidden = sceneEl.is('vr-mode');
  $('endBtn').hidden = sceneEl.is('vr-mode');
  showTouchMix(session);
  $('mixerFloat').appendChild($('mixer'));
  explorer.begin(things, { guided, cues, tl: guideTimeline(session) });
  if (tutorial) $('coach').hidden = false;
  else if (!sceneEl.is('vr-mode')) {
    showLookHint(guided);
    setTimeout(() => showCloseHint(session), 9500); // once the note on looking around has gone
  }
  if (!REMOTE && !isPhoneOrTablet()) setTimeout(prefetchAll, 8000); // after the video has a head start
}

function thingsOf(scene, level, tl) {
  return scene.things.slice(0, level.interaction.things)
    .map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
}

// A short note on how to look around, which fades after a few seconds.
function showLookHint(guided) {
  hint(guided
    ? 'The guide moves the view for you; the line below shows when. Drag, swipe or use the arrow keys to look yourself.'
    : (isPhoneOrTablet() ? 'Move the phone around you, or drag.' : 'Drag, swipe with two fingers, use the arrow keys, or rest the pointer near the left or right edge.'));
}

let hintTimers = [];
function hint(content) {
  const el = $('lookHint');
  hintTimers.forEach(clearTimeout);
  el.replaceChildren(content);
  el.classList.remove('gone');
  el.hidden = false;
  hintTimers = [setTimeout(() => el.classList.add('gone'), 7000), setTimeout(() => { el.hidden = true; }, 9000)];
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
  // A press that plays goes on while the keys turn the view: the hand passes over the thing as
  // the view turns, and its notes follow (higher up, a higher note).
  if (s.touch && explorer.keys.size && explorer.lastPress) playUnder(s, explorer.lastPress, t);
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
    if (action === 'sing') {
      singing++;
      if (s.interactive && !explorer.guided) learned.add('sing');
    }
    if (action === 'rest') singing--;
    music.onAction(th, action);
    s.actions.push([Math.round(t * 10) / 10, th.id, action]);
  }

  if (t - s.lastAttend >= 0.066) {
    s.lastAttend = t;
    music.attend(Object.fromEntries(s.things.map((th) => [th.id, th.att])), { touching: Boolean(s.touch) });
  }
  showGuide(s, cam);
  showGuideLine(s, t);
  if (s.tutorial) coach(s, t);
  if (s.feelOn) feelFrame(s, t, dt, cam, p);
  s.halos?.update(s.things, { dwell: s.level.interaction.dwell, t, beacon: s.tutorial?.beacon ? s.things[0].id : null, touched: s.feel?.th.id ?? null }, dt);
  showHand(s, p, cam);
  showMusic(s, t, phase, dt);
  // Last of what uses this frame's attention: arriving at another node replaces the things.
  if (s.walk) walkFrame(s, t, phase, aim, cam, dt);
  if (t - s.lastLook >= 0.2 && !s.walking) {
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
  if (s.feel) endFeel(s, music.sessionTime());
  state.ending = true;
  clearInterval(s.listenTimer);
  explorer.end();
  stopAskingToEnd();
  $('endBtn').hidden = true; // at once: the fading picture and music say that it was heard
  $('guideLine').hidden = true;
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
    scene: s.walk ? s.walk.id : s.scene.id,
    walked: s.walked || undefined,
    mode: s.mode,
    interactive: s.interactive,
    minutes: s.minutes,
    quality: qualityFor(s.scene),
    level: s.level.id,
    levelChosen: s.levelChosen,
    nature: readMix(),
    guided: s.guided,
    guideSeconds: Math.round(s.guideSeconds),
    arrangement: s.guided ? s.cues.map((c) => [c.id, Math.round(c.from), Math.round(c.to)]) : undefined,
    feel: s.feelBegan ? s.felt : undefined,
    feelSet: s.feelBegan ? s.feelSet : undefined,
    touchLevel: s.feelBegan ? TOUCH_LEVEL : undefined, // ?touch=; the listener's own changes are in the actions
    startedAt: s.startedAt,
    endedAt: new Date().toISOString(),
    endedEarly: early,
    secondsPlayed: Math.round(music.sessionTime()),
    things: thingsLog(s),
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
    s.marks?.dispose();
    hideHand();
    s.waymarks?.dispose();
    $('waylabel').hidden = true;
    s.motes?.dispose();
    s.colour?.clear();
    $('soundsBtn').hidden = true;
    $('guideBtn').hidden = true;
    $('mixerFloat').hidden = true;
    $('touchMix').hidden = true;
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

// What each thing did, for the log. On a walk a thing is named with its node ("mouth/falls").
function thingsLog(s) {
  const entry = (th) => ({ label: th.def.label, lookedSeconds: Math.round(th.lookedSeconds), sangAt: th.sungAt });
  if (!s.walk) return Object.fromEntries(s.things.map((th) => [th.id, entry(th)]));
  remember(s);
  return s.visited;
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
  return state.session ? thingToward(directionAt(x, y), margin) : null;
}

// The thing in a direction from the viewer.
function thingToward(d, margin = 3) {
  const s = state.session;
  if (!s) return null;
  let best = null;
  for (const th of s.things) {
    const a = angleBetween(d, th.dir);
    if (a <= th.def.r + margin && (!best || a < best.a)) best = { th, a };
  }
  return best?.th || null;
}

// ---------- what the pointer and the marks say (js/marks.js) ----------

// The kinds of press the listener has done since the page was opened: each is explained beside
// the pointer until then.
const learned = new Set();

// What a thing answers to in this session: coming close (Up close is on, and its recording is
// here), a press that plays it, or only a look.
function kindOfThing(s, th) {
  return kindOf({ close: Boolean(feelOf(s, th)), play: playable(s), follows: s.interactive, press: !sceneEl.is('vr-mode') });
}

// Whether a press plays a thing in this session.
function playable(s) {
  return Boolean(s.interactive && s.level.interaction.play);
}

// Marks are shown wherever things show a light, and wherever touching is switched on.
function marksOf(s) {
  return MARKS && (s.level.interaction.glow || s.feelOn) ? new Marks($('marks'), s.things) : null;
}

// Where a direction is in the window, or null if it is behind the viewer.
function windowSpot(dir, cam, rect) {
  cam.getWorldPosition(eye);
  spot.set(dir.x, dir.y, dir.z).multiplyScalar(40).add(eye).project(cam);
  if (!(spot.z > -1 && spot.z < 1)) return null;
  return { x: rect.left + ((spot.x + 1) / 2) * rect.width, y: rect.top + ((1 - spot.y) / 2) * rect.height };
}

const hand = { cursor: null, ring: null, words: '' };

// Every frame: the pointer's shape, the ring that closes while a press is becoming a touch, the
// words beside it, and the marks on the things. The centre dot marks where a phone or a parked
// pointer is "looking"; a mouse needs none.
function showHand(s, p, cam) {
  const vr = sceneEl.is('vr-mode');
  const dot = s.source === 'view' && !vr && !explorer.guiding();
  if ($('reticle').hidden === dot) $('reticle').hidden = !dot;

  const free = !state.ending && !s.walking;
  const pointing = p.has && p.over && free && !(p.steering && !explorer.dragging);
  const under = pointing ? thingAt(p.x, p.y) : null;
  const light = pointing ? lightAt(s, p.x, p.y) : null;
  const over = light ? 'light' : under ? kindOfThing(s, under) : null;
  const held = s.touch ? 'play' : null;
  const moved = Boolean(s.touch && s.touch.played.length > 1);
  const gesture = explorer.dragging ? 'dragging' : explorer.gesture.state;
  const press = explorer.lastPress;
  const finger = press ? press.type === 'touch' : !p.has;

  // The pointer.
  const cursor = vr ? '' : CURSORS[cursorFor({ over, gesture, held })];
  if (cursor !== hand.cursor) {
    hand.cursor = cursor;
    sceneEl.canvas.style.cursor = cursor;
  }

  // The ring: it closes in the time a press takes to become a touch, and stays under the hand.
  const ring = $('pressRing');
  const want = vr || !press || !free ? null : gesture === 'waiting' ? 'filling' : gesture === 'holding' ? 'held' : null;
  if (want !== hand.ring) {
    hand.ring = want;
    ring.className = '';
    if (want) {
      ring.style.setProperty('--hold', `${HOLD.delay}s`);
      void ring.offsetWidth; // so that the closing starts again with each press
      ring.className = want;
    }
    ring.hidden = !want;
  }
  if (want) {
    ring.style.transform = `translate(${press.x}px, ${press.y}px)`;
    ring.classList.toggle('finger', finger);
  }

  // The words: beside a mouse pointer, above a finger. The first-minute guide has its own.
  const words = vr || !free || (s.tutorial && gesture !== 'holding') ? null
    : wordsFor({ over, awake: under ? under.state !== 'asleep' : true, gesture, held, moved, learned, play: playable(s), input: finger ? 'touch' : 'mouse' });
  const el = $('handWords');
  const text = words?.text || '';
  if (text !== hand.words) {
    hand.words = text;
    if (text) el.textContent = text;
    el.classList.toggle('on', Boolean(text));
    el.classList.toggle('now', gesture === 'holding');
  }
  if (text) {
    const at = press && gesture === 'holding' ? press : p;
    el.classList.toggle('finger', finger);
    el.style.transform = finger
      ? `translate(${at.x}px, ${at.y - 78}px) translate(-50%, -100%)`
      : `translate(${Math.min(at.x + 20, window.innerWidth - el.offsetWidth - 8)}px, ${at.y + 26}px)`;
  }

  // The marks on the things.
  if (s.marks) {
    const rect = sceneEl.canvas.getBoundingClientRect();
    const dark = Math.max(explorer.guideFade || 0, s.walkFade || 0) > 0.3;
    const looked = s.source === 'pointer' ? under : !explorer.guiding() && free ? thingToward(forward) : null;
    s.marks.update(s.things, {
      kindOf: (th) => kindOfThing(s, th),
      project: (dir) => windowSpot(dir, cam, rect),
      hovered: looked?.id ?? null,
      held: s.touch?.th.id ?? null,
      teaching: Boolean(s.tutorial),
      learned,
      play: playable(s),
      hidden: vr || !free || dark,
    });
  }

  // Where there is no pointer, the middle of the view says the same about a thing that comes close.
  const centre = dot && free ? thingToward(forward) : null;
  $('reticle').classList.toggle('close', Boolean(centre && kindOfThing(s, centre) === 'close'));
}

function hideHand() {
  $('pressRing').hidden = true;
  $('handWords').classList.remove('on');
  sceneEl.canvas.style.cursor = '';
  Object.assign(hand, { cursor: null, ring: null, words: '' });
}

// A press that stays put on a thing plays it: the note under the pointer at once, higher above
// the thing's centre and lower below, a new note each time the pointer crosses into the next. On
// release the thing wakes if it slept and carries on with those notes, in its own rhythm.
function touch(kind, at) {
  const s = state.session;
  if (!s || state.ending) return;
  const t = music.sessionTime();
  if (kind === 'hold' || kind === 'tap') {
    const link = lightAt(s, at.x, at.y);
    if (link) {
      walkTo(s, link, 'hand');
      return;
    }
    const th = s.interactive && s.level.interaction.play ? thingAt(at.x, at.y) : null;
    if (!th) return;
    // A press plays notes, and only notes: what was close goes (Up close), and nothing comes
    // close until the hand moves on.
    s.quiet = true;
    if (s.feel) endFeel(s, t);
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
  if (played.length >= 2) learned.add('play');
  th.offered = played.slice(-6);
  wakeNow(th, t);
  th.dwell = s.level.interaction.dwell; // it carries on without waiting to be looked at again
}

// ---------- walking: a place filmed from several spots ----------

// A place that can be walked through (js/walks.js) shows a soft light on the path wherever it
// leads on. A click or tap on a light walks there (in a headset, looking at it for a moment): the
// picture pushes in and fades to dark, the next spot's video takes its place, and the new place
// appears. The music's clock, bed and tempo go on; the things, their voices, the harmony and the
// place's sounds become the new spot's. With the guide on, the guide walks the trail itself.

const spot = new THREE.Vector3();

function waymarksOf(scene) {
  return new Waymarks(THREE, sceneEl.object3D, scene.links.map((l) => ({ ...l, dir: uvToDirection(l.u, l.v) })));
}

// The timeline the guide plans its views with: at a node it will walk on from, it never turns
// back to where it began (that is for the end of the piece).
function guideTimeline(s) {
  return s.walk && s.stay?.next ? { ...s.tl, settleAt: Infinity } : s.tl;
}

// The guide's stay at the node the listener is at, from time t: how long, where next, and the
// node's own sections written into it.
function planStay(s, things, t) {
  s.stay = stayAt(s.walk, s.scene.node, t, s.tl);
  s.cues = stayCues(s.walk, s.scene.node, things, s.stay, { maxSinging: s.level.interaction.maxSinging });
}

// A thing that the node's sections leave out still wakes, in its turn, for a pointer to find.
function wakeTheRest(things, from, tl) {
  things.forEach((th, i) => { if (!Number.isFinite(th.wakeAt)) th.wakeAt = from + 4 + i * tl.gap; });
}

// The light at a point in the window, if the lights are showing.
function lightAt(s, x, y) {
  return s.walk && s.lightsOn && !s.walking ? linkAt(s.scene.links, directionAt(x, y)) : null;
}

function walkFrame(s, t, phase, aim, cam, dt) {
  // The lights show once the place has been taken in, not while the first minute is being
  // taught, and not while the piece settles: by then it is coming home.
  const on = !s.tutorial && phase === 'awaken' && t >= s.lightsFrom && !s.walking;
  // With the guide on, the guide walks on by itself, and says so once. Without it the lights are
  // simply there to be found: the listener is not told to walk (the owner's choice, 10 December).
  if (on && !s.lightsSeen && explorer.guided && !sceneEl.is('vr-mode')) {
    s.lightsSeen = true;
    hint('The guide will walk on along the path.');
  }
  s.lightsOn = on;
  const link = on ? linkAt(s.scene.links, aim) : null;
  // In a headset there is nothing to click: looking at a light for a moment walks on.
  s.gaze = link && sceneEl.is('vr-mode') ? (s.gaze || 0) + dt / WALKING.gaze : 0;
  s.waymarks?.update({ t, show: on, pointed: link?.to ?? null, gaze: s.gaze }, dt);
  showWayLabel(link, cam);
  if (link && s.gaze >= 1) walkTo(s, link, 'gaze');

  // The guide walks on when its stay is over (not while the listener is playing something).
  const due = s.stay?.next && t >= s.stay.to - WALKING.out - WALKING.dark / 2;
  if (due && explorer.guided && !sceneEl.is('vr-mode') && !s.walking && !s.touch && phase === 'awaken') {
    walkTo(s, s.scene.links.find((l) => l.to === s.stay.next), 'guide');
  }
  if (s.walking) stepWalk(s, t);
}

// Where a light leads, written just below it while it is pointed at.
function showWayLabel(link, cam) {
  const el = $('waylabel');
  if (!link || sceneEl.is('vr-mode')) {
    if (!el.hidden) el.hidden = true;
    return;
  }
  const d = uvToDirection(link.u, link.v);
  cam.getWorldPosition(eye);
  spot.set(d.x, d.y, d.z).multiplyScalar(40).add(eye).project(cam);
  const rect = sceneEl.canvas.getBoundingClientRect();
  el.style.left = `${rect.left + ((spot.x + 1) / 2) * rect.width}px`;
  el.style.top = `${rect.top + ((1 - spot.y) / 2) * rect.height}px`;
  if (el.textContent !== link.label) el.textContent = link.label;
  el.hidden = false;
}

// The levels the next node's sounds start at: its own, except where the listener has moved a
// slider that it shares with this one (the video's own sound, a recording heard at both).
function mixFor(s, next) {
  const mix = defaultMix(next);
  const now = readMix();
  const here = defaultMix(s.scene);
  for (const id of Object.keys(mix)) {
    if (id in now && id in here && Math.abs(now[id] - here[id]) > 0.006) mix[id] = now[id];
  }
  return mix;
}

// `by`: 'hand' (a click or tap), 'gaze' (a look, in a headset) or 'guide'.
function walkTo(s, link, by) {
  if (!link || s.walking || state.ending) return;
  const t = music.sessionTime();
  const next = nodeScene(s.walk, link.to);
  if (s.touch) endTouch(s, t);
  if (s.feel) endFeel(s, t);
  s.walking = { link, by, next, from: s.scene, mix: mixFor(s, next), t0: t, url: null, swapAt: null, playing: false, arrivedAt: null, failed: false };
  s.gaze = 0;
  music.leaving(WALKING.out);
  // The next node's recordings begin now, unheard, while the click that asked for the walk still
  // lets them start; they are given their places on arriving.
  for (const [id, level] of Object.entries(s.walking.mix)) {
    if (id === 'video' || !(level > 0) || !ambienceList.some((a) => a.id === id)) continue;
    const el = natureEl(id);
    music.attachNature(id, el);
    if (el.paused) el.play().catch((err) => console.warn(`${id} did not start:`, err));
  }
  s.actions.push([Math.round(t * 10) / 10, link.to, 'walk', by]);
}

// The video of a walk's node, shown in the dark: `scene` is the node walked to (or, if its video
// cannot be loaded, the one walked from).
function showVideoOf(s, scene, t) {
  const w = s.walking;
  w.url = videoUrl(scene);
  w.swapAt = t;
  w.playing = false;
  video.loop = scene.loop;
  video.src = w.url;
  const url = w.url;
  video.addEventListener('playing', () => { if (s.walking === w && w.url === url) w.playing = true; }, { once: true });
  video.play().catch((err) => console.warn('The video did not start:', err));
}

function stepWalk(s, t) {
  const w = s.walking;
  const x = t - w.t0;
  if (w.swapAt == null && x >= WALKING.out) showVideoOf(s, w.next, t);
  if (w.swapAt != null && w.arrivedAt == null) {
    const ready = w.playing && video.readyState >= 2;
    if (ready && x >= WALKING.out + WALKING.dark) {
      if (w.failed) {
        music.stayed(readMix());
        w.arrivedAt = t;
      } else {
        arrive(s, t);
      }
    } else if (!w.failed && t - w.swapAt > 15) {
      turnBack(s, t); // it does not load: do not leave the listener in the dark
    }
  }
  const picture = walkPicture(x, w.arrivedAt == null ? null : t - w.arrivedAt);
  s.walkFade = picture.fade;
  s.walkZoom = picture.zoom;
  if (picture.stage === 'done') s.walking = null;
}

// The next node's video failed to load: try a lighter one, and if there is none, turn back.
function walkVideoFailed(s) {
  const w = s.walking;
  if (!w || w.swapAt == null || w.arrivedAt != null) return;
  const t = music.sessionTime();
  const q = qualityFor(w.next);
  if (!w.failed && q !== 'sd') {
    unavailable.add(`${w.next.video}-${q}`);
    showVideoOf(s, w.next, t);
    return;
  }
  if (!w.failed) turnBack(s, t);
}

function turnBack(s, t) {
  const w = s.walking;
  w.failed = true;
  showVideoOf(s, w.from, t);
  for (const [id, el] of Object.entries(natureEls)) if (!(readMix()[id] > 0)) el.pause();
  s.actions.push([Math.round(t * 10) / 10, w.link.to, 'walk', 'failed']);
  hint('The way on could not be loaded: this is as far as the path goes for now.');
}

// What the things of the node being left did, kept for the log.
function remember(s) {
  for (const th of s.things) {
    const key = `${s.scene.node}/${th.id}`;
    const before = s.visited[key];
    s.visited[key] = {
      label: th.def.label,
      lookedSeconds: Math.round(th.lookedSeconds) + (before?.lookedSeconds || 0),
      sangAt: [...(before?.sangAt || []), ...th.sungAt],
    };
  }
}

// The picture is dark and the next node's video is playing: everything becomes that node's.
function arrive(s, t) {
  const w = s.walking;
  const next = w.next;
  remember(s);
  const things = thingsOf(next, s.level, s.tl);
  s.scene = next;
  planStay(s, things, t);
  if (explorer.guided && !sceneEl.is('vr-mode')) {
    wakeForArrangement(things, s.cues, s.tl);
    wakeTheRest(things, t, s.tl);
  } else {
    // The new things wake in turn, the first soon after arriving.
    things.forEach((th, i) => { th.wakeAt = t + 2 + i * s.tl.gap; });
  }
  s.things = things;
  s.mix = w.mix;
  music.moveTo(next, things, w.mix);
  planTouches(s);

  s.halos?.dispose();
  s.halos = GLOW && s.level.interaction.glow ? new Halos(THREE, sceneEl.object3D, things) : null;
  s.marks?.dispose();
  s.marks = marksOf(s);
  s.waymarks?.dispose();
  s.waymarks = waymarksOf(next);
  s.lightsFrom = t + WALKING.lights;
  s.lightsOn = false;
  s.colour?.setThings(things);
  s.colour?.setNadir(next.nadir || 0);
  s.sampler = new VideoSampler(video);
  s.detectors = next.events.map((ev) => ({ ...ev, det: new OnsetDetector(ev) }));
  if (DEBUG) showMarkers(things);

  explorer.arrive(things, { cues: s.cues, tl: guideTimeline(s), start: t, yaw: yawPitchOf(uvToDirection(w.link.face, 0.5)).yaw });
  s.lastForward = null; // the view was turned for the listener: that is not their turning

  // The sounds panel offers the new node's sounds; recordings that do not belong here stop.
  renderMixer(next);
  setMix(w.mix);
  for (const [id, el] of Object.entries(natureEls)) if (!(w.mix[id] > 0)) el.pause();
  s.walked.push([Math.round(t), next.node]);
  w.arrivedAt = t;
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

// ---------- Up close: things come close to the listener (js/feel.js) ----------

// With Up close switched on, the hand that moves brings things close, and the hand that presses
// plays them (the owner's choices of 10 December: first, to be served rather than to serve
// himself; then, having tried it, to keep the two apart). Moving across a thing (the pointer on a
// computer; the view, turned by the listener, on a phone) brings its own close-up sound beside the
// ears at once, under the hand, louder and brighter as the hand quickens; dry leaves answer each
// pass with a rustle. Staying on it keeps it, for as long as the listener stays: a slow hand takes
// over and carries it from ear to ear. Leaving lets it go, softly, and coming back brings it back.
// A press plays notes: what was close goes, and nothing comes close until the hand moves on. With
// the guide on, the guide also brings each thing close once while it shows it. Nothing else is
// turned down for any of it. Things that have no material (the sun, the mist) never come close.

const feelBank = new FeelBank();
let feelAvailable = [];
let feelOffered = false; // the recordings are here and the option was not taken away (?feel=0)

// Whether a session started now touches things: what the listener last chose. A link (?feel=)
// only sets where that choice starts, so what is shown is always what is played, and logged.
function wantsFeel() {
  return feelOffered && $('feel').checked;
}

// The sets this copy of the project has recordings for: the first always, the classic one if
// any of the classic recordings made for it is there.
function setsAvailable() {
  return Object.keys(SETS).filter((id) => id === DEFAULT_SET || feelAvailable.some((m) => SOUNDS[m.id]?.for));
}

// The set of recordings chosen (js/feel.js SETS): again the listener's last choice.
function feelSet() {
  const asked = $('feelSet').value;
  return setsAvailable().includes(asked) ? asked : DEFAULT_SET;
}

// The material of a thing, if touching is on and its recording has loaded.
function feelOf(s, th) {
  if (!s.feelOn) return null;
  const material = materialOf(s.scene, th.id);
  return material && feelBank.has(soundOf(material, s.feelSet)) ? material : null;
}

// When the guide touches what (again on arriving at another spot of a walk). Whether a
// recording has loaded is asked when its moment comes, not now.
function planTouches(s) {
  s.touches = s.feelBegan ? guideTouches(s.cues, s.things, (id) => materialOf(s.scene, id)) : null;
}

// ---------- the up-close sound during a session (the first row of Sounds) ----------

// In a session with Up close, the Sounds panel begins with it: how loud it is, and a switch for
// it. Switched off (or turned right down), nothing comes close: what is close fades, the guide
// brings nothing close, and the marks and the pointer say so; the music and the place's sounds are
// not changed. Switched on again, it carries on. The log keeps each change.
function showTouchMix(s) {
  $('touchMix').hidden = !s.feelBegan;
  $('touchOn').checked = s.feelOn;
  $('touchVol').value = String(Math.round(100 * s.touchShare));
}

function applyTouchMix() {
  const s = state.session;
  if (!s?.feelBegan || state.ending) return;
  const share = Number($('touchVol').value) / 100;
  const on = $('touchOn').checked && share > 0;
  s.touchShare = share;
  music.setTouchShare(share);
  if (on === s.feelOn) return;
  const t = music.sessionTime();
  if (!on && s.feel) endFeel(s, t);
  s.feelOn = on;
  s.hand = null; // (how the hand moves is measured afresh)
  s.actions.push([Math.round(t * 10) / 10, 'touch', on ? 'on' : 'off']);
}

$('touchOn').addEventListener('change', () => {
  if ($('touchOn').checked && Number($('touchVol').value) === 0) $('touchVol').value = '100';
  applyTouchMix();
});
$('touchVol').addEventListener('input', () => {
  $('touchOn').checked = Number($('touchVol').value) > 0;
  applyTouchMix();
});
$('touchVol').addEventListener('change', () => {
  const s = state.session;
  if (s?.feelBegan && !state.ending) s.actions.push([Math.round(music.sessionTime() * 10) / 10, 'touch', 'level', Number($('touchVol').value)]);
});

// How far to the right of the middle of the view a direction lies, in degrees.
function rightOfView(dir) {
  let d = yawPitchOf(forward).yaw - yawPitchOf(dir).yaw;
  d = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  return (d * 180) / Math.PI;
}

// Degrees of the scene in a pixel of the picture, near its middle.
function degreesPerPixel(cam) {
  const h = sceneEl.canvas.getBoundingClientRect().height || window.innerHeight;
  return (cam.fov || 80) / (cam.zoom || 1) / Math.max(1, h);
}

// `by`: 'hand' (the listener's) or 'guide' (the guide's, until `until`). `at`: where it is heard
// from (degrees to the right of the middle of the view).
function beginFeel(s, th, material, t, by, { until = Infinity, at = rightOfView(th.dir) } = {}) {
  if (s.feel) endFeel(s, t);
  const sound = feelBank.buffers.get(soundOf(material, s.feelSet));
  const { mode, answer } = MATERIALS[material];
  if (!music.touchStart(sound, { mode, pan: strokePan(at), rustle: answer === 'rustle' })) return false;
  s.feel = { th, material, by, from: t, until, away: 0, still: 0, phase: 0, share: 0 };
  s.actions.push([Math.round(t * 10) / 10, th.id, 'feel', material, by]);
  return true;
}

function endFeel(s, t) {
  const f = s.feel;
  s.feel = null;
  music.touchEnd();
  s.felt.push([Math.round(f.from), s.walk ? `${s.scene.node}/${f.th.id}` : f.th.id, f.material, Math.round((t - f.from) * 10) / 10, f.by]);
}

// Every frame while Up close is on. `p`: the mouse pointer (explore.js pointerState).
function feelFrame(s, t, dt, cam, p) {
  const guiding = explorer.guiding();
  // Where the listener's hand is: the pointer, wherever it is over the picture (but not while it
  // drags the view round); otherwise the middle of the view.
  const pointer = Boolean(p.has && p.over && !p.steering);
  const aim = pointer ? directionAt(p.x, p.y, cam) : forward;
  // How quickly it moves across things (degrees a second), and how far to the side. While the
  // guide turns the view, that turning is not the listener's: only the pointer's own movement
  // counts, and without a pointer, nothing.
  const was = s.hand;
  let raw = 0;
  let dyaw = 0;
  if (was && was.pointer === pointer && dt > 0) {
    if (pointer && guiding) {
      const per = degreesPerPixel(cam);
      raw = (Math.hypot(p.x - was.x, p.y - was.y) * per) / dt;
      dyaw = (p.x - was.x) * per;
    } else if (!guiding) {
      raw = angleBetween(aim, was.aim) / dt;
      dyaw = ((((yawPitchOf(was.aim).yaw - yawPitchOf(aim).yaw) * 180) / Math.PI + 540) % 360) - 180;
    }
  }
  s.hand = { pointer, x: p.x, y: p.y, aim: (was?.aim || new THREE.Vector3()).copy(aim) };
  s.handSpeed += (raw - s.handSpeed) * (1 - Math.exp(-dt / TOUCH.smooth));
  const speed = s.handSpeed;
  const sway = swayStep(s.sway, dyaw);
  s.sway = sway.state;

  // A press plays notes, and only notes: while one is being made (or decided) nothing comes
  // close, and what was close goes. It is over once the hand moves on.
  const pressing = Boolean(s.touch) || explorer.gesture.state === 'waiting' || explorer.gesture.state === 'holding';
  if (pressing) s.quiet = true;
  else if (s.quiet && speed >= TOUCH.wake) s.quiet = false;
  if (s.quiet && s.feel) endFeel(s, t);

  // Moving across a thing brings it close, at once.
  const under = s.walking ? null : thingToward(aim);
  const material = under ? feelOf(s, under) : null;
  let f = s.feel;
  if (handBrings({ can: material, speed, quiet: s.quiet })) {
    if (f && f.th === under) {
      f.by = 'hand'; // (one the guide brought, taken over by the listener's hand)
      f.until = Infinity;
    } else if (beginFeel(s, under, material, t, 'hand', { at: rightOfView(pointer ? aim : under.dir) })) {
      f = s.feel;
      if (MATERIALS[material].answer === 'rustle') music.touchRustle({ speed, on: 1 }); // (the first pass)
    }
  }
  // The guide brings the thing it shows close, once, unless the listener has something close.
  if (!f && !s.quiet && s.touches && guiding && !s.walking) {
    const due = s.touches.find((x) => !x.done && x.from <= t && t < x.to - 2);
    const th = due && s.things.find((x) => x.id === due.id);
    if (th) {
      due.done = true;
      if (feelBank.has(soundOf(due.material, s.feelSet)) && beginFeel(s, th, due.material, t, 'guide', { until: due.to })) f = s.feel;
    }
  }
  if (!f) return;
  if (s.walking || (f.by === 'guide' && (t >= f.until || !guiding))) {
    endFeel(s, t);
    return;
  }

  let at;
  let moving;
  let on = 1;
  let rustle = false;
  if (f.by === 'guide') {
    // The guide's hand: in softly, across the thing and back, out softly (feel.js).
    const g = guideStroke(t - f.from, f.until - f.from);
    rustle = crossed(f.phase, g.phase) && g.speed > 2;
    f.phase = g.phase;
    at = rightOfView(f.th.dir) + TOUCH.reach * g.offset;
    moving = g.speed;
  } else {
    // The listener's hand: the sound is under it while it moves (under the pointer, or where the
    // thing is around the listener when the view is turned); leaving the thing lets it go.
    on = onSurface(angleBetween(aim, f.th.dir), f.th.def.r);
    f.away = on > 0 ? 0 : f.away + dt;
    if (f.away > TOUCH.leave) {
      endFeel(s, t);
      return;
    }
    // Staying on it: the slow hand takes over, for as long as the listener stays.
    f.still = speed < TOUCH.wake ? f.still + dt : 0;
    const before = f.phase;
    const h = slowHand(f.still, f.phase);
    f.share += (h.share - f.share) * (1 - Math.exp(-dt / 0.3));
    f.phase += h.rate * f.share * dt;
    at = rightOfView(pointer ? aim : f.th.dir) + f.share * TOUCH.reach * Math.sin(f.phase);
    moving = Math.max(speed, h.speed);
    rustle = sway.rustle || (f.share > 0.5 && crossed(before, f.phase));
    if (t - f.from >= TOUCH.learn) learned.add('close');
  }
  music.touchMove({ speed: moving, pan: strokePan(at), on });
  if (rustle && MATERIALS[f.material].answer === 'rustle') music.touchRustle({ speed: moving, on });
}

// With Up close on, what it does is said once, at the foot of the picture.
function showCloseHint(s) {
  if (state.session !== s || state.ending || !s.feelOn || sceneEl.is('vr-mode')) return;
  hint(isPhoneOrTablet() || s.source !== 'pointer'
    ? 'Up close: turn slowly across something and it comes close to your ears. Stay on it and it stays.'
    : 'Up close: move the pointer across something and it comes close to your ears. Stay on it and it stays.');
}

// The option can be switched on only where the recordings have been prepared
// (tools/prepare-touch.mjs), with the choice between the sets that were made and the credit their
// licences ask for. Where they have not been, it is shown switched off and says why, so that a
// facilitator who expected it sees that it is missing instead of a switch that does nothing.
async function offerFeel() {
  if (FEEL_PARAM === '0') return; // sessions without it: not offered at all
  feelAvailable = await feelBank.available();
  $('feelRow').hidden = false;
  if (!feelAvailable.length) {
    $('feel').checked = false;
    $('feel').disabled = true;
    $('feelLabel').textContent = 'Up close (ASMR): not on this device, its recordings have not been prepared';
    return;
  }
  feelOffered = true;
  const sets = setsAvailable();
  $('feel').checked = FEEL_PARAM === '1' || FEEL_PARAM in SETS;
  $('feelSet').replaceChildren(...sets.map((id) => new Option(SETS[id].label, id)));
  if (sets.includes(FEEL_PARAM)) $('feelSet').value = FEEL_PARAM;
  const show = () => {
    const on = wantsFeel();
    const set = feelSet();
    const used = new Set(Object.keys(MATERIALS).map((m) => soundOf(m, set)));
    const credits = [...new Set(feelAvailable.filter((m) => used.has(m.id))
      .map((m) => `${m.from.by}${/^CC /.test(m.from.licence) ? ` (${m.from.licence})` : ''}`))];
    $('feelSetRow').hidden = !on || sets.length < 2;
    $('feelNote').hidden = !on;
    $('feelNote').textContent = `Up close: ${SETS[set].hint} Recordings: ${credits.join(', ')}.`;
    if (on) feelBank.load(soundsOf(state.scene, set));
  };
  $('feel').addEventListener('change', show);
  $('feelSet').addEventListener('change', show);
  show();
}

// ---------- the guide's line ----------

// With the guide on, a faint line at the foot of the picture shows the session (on a walk, the
// stay at this spot) from left to right, with a tick wherever the view will move. The next tick
// brightens a few seconds before, and says what the view will move to. The owner found the guide
// tiring without it (10 December): he could not tell when the view would move, or when the music
// of what he was looking at would end; a tick is both.
const LINE = { soon: 4 }; // seconds before a move that its tick brightens and says where to
const line = { guide: null, from: 0, to: 1, stops: [], ticks: [], soon: -1, label: '' };

function showGuideLine(s, t) {
  const el = $('guideLine');
  const show = explorer.guided && explorer.guide && !sceneEl.is('vr-mode') && !state.ending && !s.walking;
  if (el.hidden === show) el.hidden = !show;
  if (!show) return;
  if (line.guide !== explorer.guide) buildGuideLine(s, el);
  const span = Math.max(1, line.to - line.from);
  el.querySelector('.done').style.width = `${(100 * Math.max(0, Math.min(1, (t - line.from) / span))).toFixed(2)}%`;
  el.classList.toggle('resting', !explorer.guiding());
  const i = line.stops.findIndex((x) => x.at > t);
  const soon = i >= 0 && line.stops[i].at - t <= LINE.soon ? i : -1;
  if (soon !== line.soon) {
    line.ticks.forEach((tick, k) => tick.classList.toggle('soon', k === soon));
    line.soon = soon;
  }
  const label = soon >= 0 && $('lookHint').hidden ? line.stops[soon].label : '';
  const next = el.querySelector('.next');
  if (label !== line.label) {
    line.label = label;
    if (label) {
      next.textContent = `Next: ${label}`;
      const x = ((line.stops[soon].at - line.from) / span) * el.clientWidth;
      next.style.left = `${Math.max(70, Math.min(el.clientWidth - 230, x)).toFixed(0)}px`;
    }
    next.classList.toggle('on', Boolean(label));
  }
}

// The line for the guide's present plan: its moves, and on a walk the walk on to the next spot.
function buildGuideLine(s, el) {
  line.guide = explorer.guide;
  const walkOn = s.walk && s.stay?.next;
  line.from = s.walk ? s.stay.from : 0;
  line.to = walkOn ? s.stay.to : s.tl.total;
  const nameOf = (id) => (id ? s.things.find((th) => th.id === id)?.def.label : null) || 'back to where it began';
  line.stops = explorer.guide.stops()
    .filter((x) => x.at > line.from && x.at < line.to)
    .map((x) => ({ at: x.at, label: nameOf(x.id) }));
  if (walkOn) {
    const link = s.scene.links.find((l) => l.to === s.stay.next);
    line.stops.push({ at: s.stay.to - WALKING.out - WALKING.dark / 2, label: link?.label || 'walking on' });
  }
  for (const tick of line.ticks) tick.remove();
  line.ticks = line.stops.map((x) => {
    const tick = document.createElement('b');
    tick.className = 'stop';
    tick.style.left = `${((100 * (x.at - line.from)) / Math.max(1, line.to - line.from)).toFixed(2)}%`;
    el.appendChild(tick);
    return tick;
  });
  line.soon = -1;
  line.label = '';
}

// ---------- the guide's picture ----------

// A walk to the next spot dips the picture to dark and pushes it in a little, as a step forward
// (walks.js); the guide does neither any more (explore.js). Both are applied here.
function showGuide(s, cam) {
  const dark = Math.max(explorer.guideFade || 0, s.walkFade || 0);
  if (dark > 0.002 || s.dipped) {
    const mesh = $('fader').getObject3D('mesh');
    if (mesh) mesh.material.opacity = dark > 0.002 ? dark : 0;
    s.dipped = dark > 0.002;
  }
  const zoom = sceneEl.is('vr-mode') ? 1 : (explorer.guideZoom || 1) * (s.walkZoom || 1);
  if (Math.abs(cam.zoom - zoom) > 1e-4 && cam.isPerspectiveCamera) {
    cam.zoom = zoom;
    cam.updateProjectionMatrix();
  }
}

// Switching the guide on during a session: things that the arrangement needs soon wake in time.
function joinArrangement(s) {
  if (s.walk) {
    // On a walk the guide takes it from here: what is left is shared along the rest of the trail.
    const t = Math.max(0, music.sessionTime());
    planStay(s, s.things, t);
    explorer.plan(s.things, { cues: s.cues, tl: guideTimeline(s), start: t });
  }
  planTouches(s);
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
  s.lightsFrom = Math.max(s.lightsFrom, t + 6); // the lights on the path come after the teaching
  s.actions.push([Math.round(t * 10) / 10, 'tutorial', 'done', tut.seen.join('>')]);
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch { /* private browsing: it is simply shown again next time */ }
  setTimeout(() => { if (!state.session?.tutorial) $('coach').hidden = true; }, 900);
  setTimeout(() => showCloseHint(s), 2500);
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
// Ending early, on any device: End, in the top corner of the screen (or the E key on a computer).
// The button asks once more, so that a stray tap while looking around does not end the session:
// a second press within a few seconds ends it, softly (the picture and the music fade out).
const END_ASK = 4000; // ms in which the second press counts
let endAsk = 0;
function askToEnd() {
  if (!state.session || state.ending) return;
  if (endAsk) {
    finish(true);
    return;
  }
  const btn = $('endBtn');
  btn.textContent = `${isPhoneOrTablet() ? 'Tap' : 'Click'} again to end`;
  btn.classList.add('confirm');
  endAsk = setTimeout(stopAskingToEnd, END_ASK);
}
function stopAskingToEnd() {
  clearTimeout(endAsk);
  endAsk = 0;
  $('endBtn').textContent = 'End';
  $('endBtn').classList.remove('confirm');
}
$('endBtn').addEventListener('click', askToEnd);
// Whether the listener chose how they feel: the level is preselected, and a session started
// without choosing is logged as such, so that the default is not read as their answer.
let levelChosen = false;
for (const r of document.querySelectorAll('input[name="level"]')) r.addEventListener('change', () => { levelChosen = true; });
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
offerFeel();

// For checking from the browser console or an automated test.
window.videoRoom = { state, music, instrumentsOf, natureEls, explorer, feelBank, ready: () => instrumentsOf(wholeOf(state.scene)).every((id) => music.bank.has(id)) };
