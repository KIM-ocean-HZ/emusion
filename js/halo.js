// The light on each thing: where the music is listening.
//
// Only light, gathered in the picture, and only where something is happening: there are no rings
// to fill and nothing that stays on things nobody looks at (the owner found, on 10 December, that
// rings closing and opening over the scenery all the time spoiled being in the place). Resting the
// pointer (or the view) on a thing gathers a soft light as it comes to sing; while it sings it
// glows and breathes with the beat, clearly while it is looked at and faintly when not; afterwards
// it fades with the thing's memory. A sleeping thing shows only a faint light while it is pointed
// at. What the music does is also shown by the picture's colour and its motes (js/layers.js).
//
// haloLevels says how much (it has no drawing in it, so it can be tested); Halos draws it in the
// scene.

// How much light one thing shows (0–1).
//   dwell    seconds of attention the level asks before a thing sings
//   beacon   the tutorial is pointing the listener to this thing
//   touched  the thing has come close (js/feel.js): a clear, steady light
//   t        session time, for the breathing
export function haloLevels(th, { dwell, beacon = false, touched = false, t = 0 }) {
  if (touched) return { glow: th.state === 'asleep' ? 0.36 : 0.46 };
  if (th.state === 'asleep') return { glow: 0.12 * th.att };
  if (th.state === 'singing') return { glow: 0.14 + 0.38 * th.att + 0.05 * Math.sin((t * 2 * Math.PI) / 1.25) };
  const progress = Math.max(0, Math.min(1, th.dwell / dwell));
  let glow = 0.3 * progress + 0.1 * th.att;
  if (th.state === 'remembered') glow += 0.08 * th.memory;
  if (beacon) glow += 0.3 + 0.12 * Math.sin((t * 2 * Math.PI) / 3);
  return { glow };
}

const VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// A soft light and nothing else: added to the picture, never covering it.
const FRAGMENT = `
  uniform float uGlow;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float glow = exp(-r * r * 2.6) * uGlow * 0.6;
    float edge = smoothstep(1.0, 0.8, r);
    gl_FragColor = vec4(vec3(1.0, 0.94, 0.82) * glow * edge, 1.0);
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
        uniforms: { uGlow: { value: 0 } },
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
      this.items.set(th.id, { mesh, glow: 0 });
    }
    root.add(this.group);
  }

  // Moves each halo towards what its thing should show now.
  update(things, options, dt) {
    for (const th of things) {
      const item = this.items.get(th.id);
      if (!item) continue;
      const want = haloLevels(th, { ...options, beacon: options.beacon === th.id, touched: options.touched === th.id });
      item.glow += (want.glow - item.glow) * (1 - Math.exp(-dt / 0.25));
      item.mesh.material.uniforms.uGlow.value = item.glow;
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
