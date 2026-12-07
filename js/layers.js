// See the music: two layers over the video that need no footage of their own.
//
//   Looking wakes colour   The picture opens slightly muted. Colour returns where the listener
//                          points and around whatever sings, a thing that has sung keeps some of
//                          it, and the whole place warms as more of it has sung: by the end it is
//                          awake. A few lines added to the video sphere's own shader.
//   Notes are light        Every note a thing plays rises from it as a mote of light: faster for
//                          a higher note, drifting slowly sideways, so that a phrase leaves its
//                          contour in the air for a few seconds. The score, written in the place.
//
// The first part of this file says how much (no drawing, so it can be tested); the classes below
// draw. Both layers are scaled by the stress level and switched off with ?layers=0.

// ---------- how much ----------

const SUNG = 0.4; // the colour a thing keeps once it has sung
const POINTED = 0.55; // the colour pointing brings

// How awake one thing looks (0–1), `dt` seconds after it looked `wake`. Colour comes within a
// couple of seconds and leaves slowly.
export function wakeStep(wake, th, dt) {
  let want = th.sungAt.length ? SUNG : 0;
  if (th.state === 'singing') want = 1;
  else want = Math.max(want, POINTED * th.att, th.state === 'remembered' ? SUNG + 0.4 * th.memory : 0);
  const tau = want > wake ? 1.5 : 7;
  return wake + (want - wake) * (1 - Math.exp(-dt / tau));
}

// How awake the whole place is (0–1): the share of its things that have sung; by the settle part
// it is awake whatever was sung.
export function placeWake(things, phase) {
  const sung = things.length ? things.filter((th) => th.sungAt.length).length / things.length : 0;
  return phase === 'settle' || phase === 'end' ? Math.max(sung, 0.85) : sung;
}

// The veil over what stands under the camera (a tripod, the person who filmed): a soft dark
// patch, as a shadow under the viewer. `nadir` is the height on the frame (0 at its very bottom,
// 1 at its top) below which nothing may be shown.
export const VEIL = {
  above: 0.045, // the patch begins this far above that height,
  below: 0.015, // and is complete this far below it
  dark: [0.004, 0.0045, 0.005], // in linear light, as the shader works: about 8% on the screen
};

const step01 = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };

// How much of the picture the veil takes at a height on the frame (0–1): none above the patch,
// most of it at `nadir` itself, all of it below. (The shader draws the same curve.)
export function veilAt(height, nadir) {
  if (!(nadir > 0)) return 0;
  return step01((nadir + VEIL.above - height) / (VEIL.above + VEIL.below));
}

const DISTANCE = 38; // where motes are drawn (the lights on things are at 40)
const EYE = 1.6;

// The mote for one note of a thing: where it starts, how it moves (units per second), how long
// it lasts (seconds) and how large it is. `key` is the scene's key (MIDI); `rand` gives 0–1.
export function moteFor(note, th, { key, rand = Math.random }) {
  const d = th.dir;
  // Level, across the line of sight: the way time runs for this thing's notes.
  const flat = Math.hypot(d.x, d.z) || 1;
  const across = { x: -d.z / flat, z: d.x / flat };
  // Where on the thing it starts: a little scatter within its radius.
  const spread = Math.tan((th.def.r * Math.PI) / 180) * DISTANCE * 0.35;
  const side = (rand() - 0.5) * 2 * spread;
  const lift = (rand() - 0.5) * spread;
  // An octave above the thing's own register rises about three times as fast as its lowest notes.
  const base = key + 12 * (th.def.octave || 0);
  const height = Math.max(0, Math.min(1.6, (note.midi - base + 5) / 12));
  return {
    start: { x: d.x * DISTANCE + across.x * side, y: EYE + d.y * DISTANCE + lift, z: d.z * DISTANCE + across.z * side },
    velocity: { x: across.x * 0.55, y: 0.35 + 0.75 * height, z: across.z * 0.55 },
    life: 6 + 3 * rand(),
    size: 0.5 + 0.9 * Math.min(1, note.velocity),
  };
}

// ---------- drawing: colour ----------

const MAX_THINGS = 5;

// Adds the colour layer to the video sphere's own material (a MeshBasicMaterial showing the video),
// keeping everything else that material does (the video's colour handling in particular).
export class Colour {
  constructor(THREE, material, { strength = 1, nadir = 0 } = {}) {
    this.material = material;
    this.wake = new Array(MAX_THINGS).fill(0);
    this.place = 0;
    this.uniforms = {
      uEmuDirs: { value: Array.from({ length: MAX_THINGS }, () => new THREE.Vector3(0, -1, 0)) },
      uEmuCos: { value: Array.from({ length: MAX_THINGS }, () => new THREE.Vector2(1, 1)) },
      uEmuWake: { value: new Array(MAX_THINGS).fill(0) },
      uEmuPlace: { value: 0 },
      uEmuStrength: { value: strength },
      uEmuNadir: { value: nadir },
    };
    const uniforms = this.uniforms;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vEmuDir;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmuDir = normalize((modelMatrix * vec4(position, 1.0)).xyz);');
      // Around `uEmuNadir` (a height on the frame, 0 at the very bottom) the picture fades to a
      // dark patch (veilAt above): what stands under the camera is not shown. Below that height
      // the picture is not even read (the row at that height is, instead), so nothing of it can
      // show through the patch's soft edge. All of this needs the picture (USE_MAP): the sphere
      // is compiled once before its video arrives.
      const sample = THREE.ShaderChunk.map_fragment.replace(/vMapUv/g, 'emuUv');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vEmuDir;
          uniform vec3 uEmuDirs[${MAX_THINGS}];
          uniform vec2 uEmuCos[${MAX_THINGS}];
          uniform float uEmuWake[${MAX_THINGS}];
          uniform float uEmuPlace;
          uniform float uEmuStrength;
          uniform float uEmuNadir;`)
        .replace('#include <map_fragment>', `
#ifdef USE_MAP
          vec2 emuUv = vMapUv;
          float emuVeil = 0.0;
          if (uEmuNadir > 0.0) {
            emuVeil = 1.0 - smoothstep(uEmuNadir - ${VEIL.below.toFixed(3)}, uEmuNadir + ${VEIL.above.toFixed(3)}, vMapUv.y);
            emuUv.y = max(vMapUv.y, uEmuNadir);
          }
${sample}
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${VEIL.dark.join(', ')}), emuVeil);
          if (uEmuStrength > 0.0) {
            vec3 emuD = normalize(vEmuDir);
            float emuW = uEmuPlace;
            for (int i = 0; i < ${MAX_THINGS}; i++) {
              emuW += uEmuWake[i] * smoothstep(uEmuCos[i].y, uEmuCos[i].x, dot(emuD, uEmuDirs[i]));
            }
            emuW = clamp(emuW, 0.0, 1.0);
            float emuLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
            float emuSat = mix(1.0 - 0.36 * uEmuStrength, 1.0 + 0.06 * uEmuStrength, emuW);
            float emuGain = mix(1.0 - 0.14 * uEmuStrength, 1.0 + 0.03 * uEmuStrength, emuW);
            diffuseColor.rgb = mix(vec3(emuLuma), diffuseColor.rgb, emuSat) * emuGain;
          }
#endif`);
    };
    // Its own program: the plain sphere of the start screen must not share this one.
    material.customProgramCacheKey = () => 'emusion-colour';
    material.needsUpdate = true;
  }

  // The things of the session (or of the node just walked into): where colour gathers.
  setThings(things) {
    this.wake.fill(0);
    for (let i = 0; i < MAX_THINGS; i++) {
      const th = things[i];
      if (th) {
        this.uniforms.uEmuDirs.value[i].set(th.dir.x, th.dir.y, th.dir.z);
        // Full colour within the thing's radius, fading over the 30° beyond it.
        const r = (th.def.r * Math.PI) / 180;
        this.uniforms.uEmuCos.value[i].set(Math.cos(r), Math.cos(r + Math.PI / 6));
      } else {
        this.uniforms.uEmuCos.value[i].set(2, 2); // never reached
      }
      this.uniforms.uEmuWake.value[i] = 0;
    }
  }

  update(things, phase, dt) {
    things.slice(0, MAX_THINGS).forEach((th, i) => {
      this.wake[i] = wakeStep(this.wake[i], th, dt);
      this.uniforms.uEmuWake.value[i] = this.wake[i];
    });
    this.place += (placeWake(things, phase) - this.place) * (1 - Math.exp(-dt / 6));
    this.uniforms.uEmuPlace.value = this.place;
  }

  setNadir(height) {
    this.uniforms.uEmuNadir.value = height;
  }

  // Back to the plain picture (the material itself is kept: it belongs to the sphere).
  clear() {
    this.uniforms.uEmuStrength.value = 0;
    this.uniforms.uEmuNadir.value = 0;
  }
}

// ---------- drawing: motes ----------

const MOTES = 500;

const MOTE_VERTEX = `
  attribute vec3 aVelocity;
  attribute vec3 aLife; // born (seconds), lasts (seconds), size
  uniform float uTime;
  uniform float uScale;
  varying float vAlpha;
  void main() {
    float age = uTime - aLife.x;
    float alive = step(0.0, age) * step(age, aLife.y);
    // A slow sway, different for each mote, so that the line they leave is not ruled.
    vec3 p = position + aVelocity * age + vec3(sin(age * 0.9 + aLife.x * 3.1), 0.0, cos(age * 0.7 + aLife.x * 1.7)) * 0.25;
    vAlpha = alive * smoothstep(0.0, 0.5, age) * (1.0 - smoothstep(0.5 * aLife.y, aLife.y, age));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = alive * aLife.z * uScale / max(1.0, -mv.z);
  }`;

const MOTE_FRAGMENT = `
  uniform float uLevel;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float soft = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vec3(1.0, 0.95, 0.82) * soft * soft * vAlpha * uLevel, 1.0);
  }`;

export class Motes {
  constructor(THREE, root, { level = 1 } = {}) {
    this.root = root;
    this.next = 0;
    this.amount = level;
    const geometry = new THREE.BufferGeometry();
    this.start = new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3);
    this.velocity = new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3);
    this.life = new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3);
    for (let i = 0; i < MOTES; i++) this.life.setXYZ(i, -100, 1, 0); // long gone
    geometry.setAttribute('position', this.start);
    geometry.setAttribute('aVelocity', this.velocity);
    geometry.setAttribute('aLife', this.life);
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, EYE, 0), 200);
    this.material = new THREE.ShaderMaterial({
      vertexShader: MOTE_VERTEX,
      fragmentShader: MOTE_FRAGMENT,
      uniforms: { uTime: { value: 0 }, uScale: { value: 300 }, uLevel: { value: 0.75 } },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.points = new THREE.Points(geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    root.add(this.points);
  }

  // One note of a thing, sounding now (`t`: session time): a bright mote and, for a firm note,
  // a fainter companion or two.
  note(note, th, key, t) {
    const count = Math.max(1, Math.round((1 + 2 * Math.min(1, note.velocity)) * this.amount));
    for (let k = 0; k < count; k++) {
      const m = moteFor(note, th, { key });
      const i = this.next;
      this.next = (this.next + 1) % MOTES;
      this.start.setXYZ(i, m.start.x, m.start.y, m.start.z);
      this.velocity.setXYZ(i, m.velocity.x, m.velocity.y * (k ? 0.8 : 1), m.velocity.z);
      this.life.setXYZ(i, t + k * 0.12, m.life, m.size * (k ? 0.55 : 1));
    }
    this.start.needsUpdate = true;
    this.velocity.needsUpdate = true;
    this.life.needsUpdate = true;
  }

  // `height`: the height of the drawing in pixels, so motes keep their size on any screen.
  update(t, height) {
    this.material.uniforms.uTime.value = t;
    this.material.uniforms.uScale.value = height * 0.9;
  }

  dispose() {
    this.root.remove(this.points);
    this.points.geometry.dispose();
    this.material.dispose();
  }
}
