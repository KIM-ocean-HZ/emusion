// The lights on the path: where a place that can be walked through leads on (js/walks.js).
//
// A small soft light lies on the path at each way on and sends out a slow ripple, so that it can
// be found without calling for attention. Pointed at, it clears and holds still under a steady
// ring, and its label says where it leads; a click or tap walks there. In a headset, looking at
// it fills the ring, and the walk begins when it is full.
//
// waymarkLevels says how much of each (no drawing, so it can be tested); Waymarks draws them.

export const WAYMARK = {
  period: 4, // seconds between ripples
  size: 5.5, // degrees from the light's centre that a ripple reaches
};

const clamp01 = (x) => Math.max(0, Math.min(1, x));

// What one light shows at session time `t`.
//   shown     0–1: the lights appear a little after arriving at a node, and go as a walk begins
//   pointed   0–1: how much the pointer (or the view) is on it
//   gaze      0–1: in a headset, how far the look that walks on has got
// Returns glow (the soft light), ripple (how strong the moving ring is), phase (how far out it
// has got, 0–1), ring (the steady ring) and progress (how far round it is filled).
export function waymarkLevels({ t, shown = 1, pointed = 0, gaze = 0 }) {
  const idle = 0.34 + 0.08 * Math.sin((t * 2 * Math.PI) / WAYMARK.period);
  const phase = (((t % WAYMARK.period) + WAYMARK.period) % WAYMARK.period) / WAYMARK.period;
  return {
    glow: shown * (idle + (0.86 - idle) * pointed),
    ripple: shown * (1 - pointed),
    phase,
    ring: shown * pointed,
    progress: clamp01(gaze),
  };
}

const VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// A soft core, a ripple that widens and fades as it goes, a steady ring when pointed at (bright
// as far as the look that walks on has got), and nothing else: added to the picture.
const FRAGMENT = `
  uniform float uGlow;
  uniform float uRipple;
  uniform float uPhase;
  uniform float uRing;
  uniform float uProgress;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float core = exp(-r * r * 22.0) * uGlow;
    float halo = exp(-r * r * 4.5) * uGlow * 0.22;
    float at = 0.2 + 0.7 * uPhase;
    float ripple = smoothstep(0.045, 0.0, abs(r - at)) * (1.0 - uPhase) * (1.0 - uPhase) * 0.5 * uRipple;
    float a = atan(p.x, p.y);
    float turn = (a < 0.0 ? a + 6.2831853 : a) / 6.2831853;
    float band = smoothstep(0.03, 0.0, abs(r - 0.5));
    float ring = band * uRing * (0.35 + 0.55 * step(turn, uProgress) * step(0.002, uProgress));
    float edge = smoothstep(1.0, 0.85, r);
    gl_FragColor = vec4(vec3(1.0, 0.95, 0.84) * (core + halo + ripple + ring) * edge, 1.0);
  }`;

export class Waymarks {
  // `root` is a THREE.Object3D to draw in (the scene); `links` the node's ways on, each with its
  // direction (`dir`) from the viewer; `eye` the height of the viewer's eyes.
  constructor(THREE, root, links, { eye = 1.6, distance = 40 } = {}) {
    this.root = root;
    this.items = new Map();
    this.group = new THREE.Group();
    this.shown = 0;
    const size = 2 * Math.tan((WAYMARK.size * Math.PI) / 180) * distance;
    for (const link of links) {
      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { uGlow: { value: 0 }, uRipple: { value: 0 }, uPhase: { value: 0 }, uRing: { value: 0 }, uProgress: { value: 0 } },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
      mesh.position.set(link.dir.x * distance, eye + link.dir.y * distance, link.dir.z * distance);
      mesh.lookAt(0, eye, 0);
      mesh.renderOrder = 5;
      this.group.add(mesh);
      this.items.set(link.to, { mesh, pointed: 0 });
    }
    root.add(this.group);
  }

  // `show`: whether the lights are there at all (they fade in and out); `pointed`: the `to` of the
  // link being pointed at, or null; `gaze`: how far the look that walks on has got (0–1).
  update({ t, show, pointed = null, gaze = 0 }, dt) {
    const ease = (tau) => 1 - Math.exp(-dt / tau);
    this.shown += ((show ? 1 : 0) - this.shown) * ease(show ? 1.2 : 0.3);
    for (const [to, item] of this.items) {
      item.pointed += ((to === pointed ? 1 : 0) - item.pointed) * ease(0.18);
      const l = waymarkLevels({ t, shown: this.shown, pointed: item.pointed, gaze: to === pointed ? gaze : 0 });
      const u = item.mesh.material.uniforms;
      u.uGlow.value = l.glow;
      u.uRipple.value = l.ripple;
      u.uPhase.value = l.phase;
      u.uRing.value = l.ring;
      u.uProgress.value = l.progress;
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
