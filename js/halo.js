// The light on each thing: where the music is listening.
//
// A woken thing carries a faint ring, so it can be found. Resting the pointer (or the view) on it
// gathers a soft light and fills the ring in the time it takes to make it sing; while it sings the
// light is clear and breathes with the beat; afterwards it fades with the thing's memory. A
// sleeping thing shows only a faint light while it is pointed at.
//
// haloLevels says how much of each (it has no drawing in it, so it can be tested); Halos draws
// them in the scene.

// What one thing shows: glow (the soft light, 0–1), ring (how far round the ring is filled, 0–1)
// and awake (1 once it has woken: the faint ring that marks it).
//   dwell    seconds of attention the level asks before a thing sings
//   beacon   the tutorial is pointing the listener to this thing
//   touched  the thing is being touched (js/feel.js): a clear, steady light under the hand
//   t        session time, for the breathing
export function haloLevels(th, { dwell, beacon = false, touched = false, t = 0 }) {
  if (touched) return { glow: th.state === 'asleep' ? 0.36 : 0.46, ring: 0, awake: th.state === 'asleep' ? 0 : 1 };
  if (th.state === 'asleep') return { glow: 0.12 * th.att, ring: 0, awake: 0 };
  if (th.state === 'singing') {
    return { glow: 0.58 + 0.08 * Math.sin((t * 2 * Math.PI) / 1.25), ring: 1, awake: 1 };
  }
  const progress = Math.max(0, Math.min(1, th.dwell / dwell));
  let glow = 0.1 + 0.26 * progress + 0.1 * th.att;
  if (th.state === 'remembered') glow += 0.12 * th.memory;
  if (beacon) glow += 0.3 + 0.12 * Math.sin((t * 2 * Math.PI) / 3);
  return { glow, ring: progress, awake: 1 };
}

const VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// A soft light, a thin ring (faint all the way round once awake, bright as far as it is filled,
// clockwise from the top), and nothing else: added to the picture, never covering it.
const FRAGMENT = `
  uniform float uGlow;
  uniform float uRing;
  uniform float uAwake;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float glow = exp(-r * r * 2.6) * uGlow * 0.6;
    float a = atan(p.x, p.y);
    float turn = (a < 0.0 ? a + 6.2831853 : a) / 6.2831853;
    float band = smoothstep(0.016, 0.0, abs(r - 0.62));
    float filled = step(turn, uRing) * step(0.002, uRing);
    float ring = band * (0.1 * uAwake + 0.5 * filled);
    float edge = smoothstep(1.0, 0.8, r);
    gl_FragColor = vec4(vec3(1.0, 0.94, 0.82) * (glow + ring) * edge, 1.0);
  }`;

export class Halos {
  // `root` is a THREE.Object3D to draw in (the scene); `things` the session's things (with dir
  // and def.r); `eye` the height of the viewer's eyes.
  constructor(THREE, root, things, { eye = 1.6, distance = 40 } = {}) {
    this.THREE = THREE;
    this.root = root;
    this.items = new Map();
    this.group = new THREE.Group();
    for (const th of things) {
      const size = 2 * Math.tan((th.def.r * Math.PI) / 180) * distance * 1.9;
      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { uGlow: { value: 0 }, uRing: { value: 0 }, uAwake: { value: 0 } },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
      mesh.position.set(th.dir.x * distance, eye + th.dir.y * distance, th.dir.z * distance);
      mesh.lookAt(0, eye, 0);
      mesh.renderOrder = 5;
      this.group.add(mesh);
      this.items.set(th.id, { mesh, glow: 0, ring: 0, awake: 0 });
    }
    root.add(this.group);
  }

  // Moves each halo towards what its thing should show now.
  update(things, options, dt) {
    for (const th of things) {
      const item = this.items.get(th.id);
      if (!item) continue;
      const want = haloLevels(th, { ...options, beacon: options.beacon === th.id, touched: options.touched === th.id });
      const ease = (tau) => 1 - Math.exp(-dt / tau);
      item.glow += (want.glow - item.glow) * ease(0.25);
      item.awake += (want.awake - item.awake) * ease(1.2);
      // The ring fills with the dwell and empties quickly.
      item.ring += (want.ring - item.ring) * ease(want.ring > item.ring ? 0.06 : 0.3);
      const u = item.mesh.material.uniforms;
      u.uGlow.value = item.glow;
      u.uRing.value = item.ring;
      u.uAwake.value = item.awake;
    }
  }

  dispose() {
    this.root.remove(this.group);
    for (const { mesh } of this.items.values()) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.items.clear();
  }
}
