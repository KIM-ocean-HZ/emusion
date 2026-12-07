import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wakeStep, placeWake, moteFor, Colour, veilAt, VEIL } from '../js/layers.js';

const thing = (over) => ({ state: 'stirring', att: 0, memory: 0, sungAt: [], ...over });
const settle = (wake, th, seconds) => {
  let w = wake;
  for (let t = 0; t < seconds; t += 0.05) w = wakeStep(w, th, 0.05);
  return w;
};

test('colour comes fully to a thing while it sings, within a few seconds', () => {
  assert.ok(settle(0, thing({ state: 'singing', att: 1, sungAt: [40] }), 5) > 0.9);
});

test('pointing at a thing brings some colour at once, less than singing does', () => {
  const pointed = settle(0, thing({ att: 1 }), 3);
  assert.ok(pointed > 0.3 && pointed < 0.75, `pointed at: ${pointed.toFixed(2)}`);
  assert.equal(settle(0, thing(), 3), 0, 'a thing left alone that has never sung stays as muted as the rest');
});

test('a thing that has sung keeps part of its colour, and it leaves slowly', () => {
  const sung = thing({ state: 'stirring', sungAt: [40] });
  const soon = settle(1, sung, 2);
  const later = settle(1, sung, 60);
  assert.ok(soon > 0.7, `two seconds after: ${soon.toFixed(2)}`);
  assert.ok(later >= 0.35 && later <= 0.5, `a minute after: ${later.toFixed(2)}`);
});

test('the whole place warms as more of it has sung, and is awake at the end', () => {
  const none = [thing(), thing(), thing(), thing()];
  const half = [thing({ sungAt: [1] }), thing({ sungAt: [2] }), thing(), thing()];
  const all = none.map(() => thing({ sungAt: [1] }));
  assert.equal(placeWake(none, 'awaken'), 0);
  assert.equal(placeWake(half, 'awaken'), 0.5);
  assert.equal(placeWake(all, 'awaken'), 1);
  assert.equal(placeWake(none, 'arrive'), 0);
  assert.ok(placeWake(half, 'settle') >= 0.85, 'by the settle part the place is awake whatever was sung');
});

// A thing straight ahead, at eye level.
const ahead = { dir: { x: 0, y: 0, z: -1 }, def: { r: 12, octave: 0 } };
const fixed = () => 0.5;

test('a note rises from its thing as a mote: higher notes rise faster, so a phrase leaves its contour', () => {
  const low = moteFor({ midi: 62, velocity: 0.6 }, ahead, { key: 62, rand: fixed });
  const high = moteFor({ midi: 74, velocity: 0.6 }, ahead, { key: 62, rand: fixed });
  assert.ok(low.velocity.y > 0, 'it rises');
  assert.ok(high.velocity.y > low.velocity.y + 0.3, `an octave higher rises faster (${low.velocity.y.toFixed(2)} → ${high.velocity.y.toFixed(2)})`);
});

test('motes drift sideways along the thing, level, so that time runs along the line they leave', () => {
  const m = moteFor({ midi: 66, velocity: 0.6 }, ahead, { key: 62, rand: fixed });
  const sideways = Math.hypot(m.velocity.x, m.velocity.z);
  assert.ok(sideways > 0.2, 'it drifts');
  assert.ok(Math.abs(m.velocity.z) < 1e-9, 'across the line of sight, not towards the listener');
  const other = moteFor({ midi: 70, velocity: 0.6 }, ahead, { key: 62, rand: fixed });
  assert.ok(Math.sign(other.velocity.x) === Math.sign(m.velocity.x), 'always the same way for one thing');
});

test('a mote starts at its thing, a louder note makes a larger one, and each lasts a few seconds', () => {
  const soft = moteFor({ midi: 66, velocity: 0.2 }, ahead, { key: 62, rand: fixed });
  const loud = moteFor({ midi: 66, velocity: 0.9 }, ahead, { key: 62, rand: fixed });
  assert.ok(loud.size > soft.size);
  assert.ok(soft.life >= 5 && soft.life <= 10 && loud.life >= 5 && loud.life <= 10);
  const d = Math.hypot(soft.start.x, soft.start.y - 1.6, soft.start.z);
  assert.ok(d > 30 && d < 45, `it starts at the thing's distance (${d.toFixed(0)})`);
  assert.ok(soft.start.z < -30, 'in the thing\'s direction');
});

// ---- the colour layer's lines in the video sphere's shader ----

const fakeThree = {
  Vector3: class { set() { return this; } },
  Vector2: class { set() { return this; } },
  ShaderChunk: { map_fragment: '#ifdef USE_MAP\n\tvec4 sampledDiffuseColor = texture2D( map, vMapUv );\n\t#ifdef DECODE_VIDEO_TEXTURE\n\t\tsampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );\n\t#endif\n\tdiffuseColor *= sampledDiffuseColor;\n#endif' },
};
const compiled = (options) => {
  const material = {};
  const colour = new Colour(fakeThree, material, options);
  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}',
    fragmentShader: '#include <common>\nvoid main() {\n#include <map_fragment>\n}',
  };
  material.onBeforeCompile(shader);
  return { colour, material, shader };
};

test('the colour layer compiles on a sphere that has no picture yet: its lines need the video', () => {
  const { shader } = compiled({ strength: 1, nadir: 0.2 });
  const open = [];
  for (const line of shader.fragmentShader.split('void main() {')[1].split('\n')) {
    const m = line.match(/^\s*#if(?:def)?\s+(.*)$/);
    if (m) open.push(m[1].trim());
    else if (/^\s*#endif/.test(line)) open.pop();
    else if (/vMapUv|emuUv|emuVeil|uEmu/.test(line)) assert.ok(open.includes('USE_MAP'), `outside "#ifdef USE_MAP": ${line.trim()}`);
  }
  assert.equal(open.length, 0, 'every #ifdef is closed');
  assert.match(shader.fragmentShader, /texture2D\( map, emuUv \)/, 'the picture is read through the veil');
});

test('the colour layer is set by the level and the place: how strong, and how much is veiled below', () => {
  const { colour, shader, material } = compiled({ strength: 0.5, nadir: 0.2 });
  assert.equal(shader.uniforms.uEmuStrength.value, 0.5);
  assert.equal(shader.uniforms.uEmuNadir.value, 0.2);
  colour.setNadir(0.17);
  assert.equal(shader.uniforms.uEmuNadir.value, 0.17, 'walking to another node changes the veil at once');
  assert.equal(material.customProgramCacheKey(), 'emusion-colour');
});

// ---- the veil over what stands under the camera ----

test('the veil is a soft dark patch: the picture is untouched above it, and gone before the line it must not show below', () => {
  const nadir = 0.2;
  assert.equal(veilAt(nadir + VEIL.above, nadir), 0);
  assert.equal(veilAt(0.5, nadir), 0, 'at the horizon there is no veil');
  assert.ok(veilAt(nadir, nadir) > 0.8, `at the line itself the picture is almost gone (${veilAt(nadir, nadir).toFixed(2)})`);
  assert.equal(veilAt(nadir - VEIL.below, nadir), 1);
  assert.equal(veilAt(0, nadir), 1, 'straight down it is dark');
  for (let y = 0; y < 0.4; y += 0.005) assert.ok(veilAt(y, nadir) >= veilAt(y + 0.005, nadir), 'it only ever deepens downwards');
  assert.equal(veilAt(0, 0), 0, 'a place with nothing to hide has no veil');
  // The shader works in linear light: 0.005 there is about 9% on the screen.
  assert.ok(VEIL.dark.every((c) => c > 0 && c <= 0.006), `a shadow, not a grey patch (${VEIL.dark})`);
});

test('the shader draws the veil the test describes: the same edges, and a fade to dark, not a smear', () => {
  const { shader } = compiled({ strength: 1, nadir: 0.2 });
  const f = shader.fragmentShader;
  assert.ok(f.includes(`1.0 - smoothstep(uEmuNadir - ${VEIL.below.toFixed(3)}, uEmuNadir + ${VEIL.above.toFixed(3)}, vMapUv.y)`), 'the same edges');
  assert.match(f, /diffuseColor\.rgb = mix\(diffuseColor\.rgb, vec3\([\d., ]+\), emuVeil\);/);
});
