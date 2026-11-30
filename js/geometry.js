// Directions in the 360° scene.
//
// Things in a scene are placed by where they appear on the equirectangular video frame:
//   u  0–1 across the frame from its left edge
//   v  0–1 down the frame from its top edge
// The page shows the video on an A-Frame <a-videosphere> (a THREE.SphereGeometry seen from the
// inside, scaled -1 on x) turned by VIDEO_YAW degrees, which puts the frame's centre (u = 0.5)
// straight ahead (-z) and u = 0.75 to the right (+x).

export const VIDEO_YAW = -90;
const DEG = Math.PI / 180;

// The point on a unit THREE.SphereGeometry for texture position (u, v), before any transform.
function sphereLocal(u, v) {
  const phi = u * 2 * Math.PI;
  const theta = v * Math.PI;
  return {
    x: -Math.cos(phi) * Math.sin(theta),
    y: Math.cos(theta),
    z: Math.sin(phi) * Math.sin(theta),
  };
}

// World direction (unit vector) of frame position (u, v) on the videosphere.
export function uvToDirection(u, v, yawDeg = VIDEO_YAW) {
  const p = sphereLocal(u, v);
  p.x = -p.x; // the videosphere's scale of -1 on x
  const c = Math.cos(yawDeg * DEG);
  const s = Math.sin(yawDeg * DEG);
  return { x: p.x * c + p.z * s, y: p.y, z: -p.x * s + p.z * c };
}

// Frame position (u, v) seen in world direction d (the inverse of uvToDirection).
export function directionToUv(d, yawDeg = VIDEO_YAW) {
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  const x = d.x / len;
  const y = d.y / len;
  const z = d.z / len;
  const c = Math.cos(-yawDeg * DEG);
  const s = Math.sin(-yawDeg * DEG);
  const lx = -(x * c + z * s); // undo the rotation, then the -1 scale
  const lz = -x * s + z * c;
  const theta = Math.acos(Math.max(-1, Math.min(1, y)));
  let phi = Math.atan2(lz, -lx);
  if (phi < 0) phi += 2 * Math.PI;
  return { u: phi / (2 * Math.PI), v: theta / Math.PI };
}

// Angle between two directions, in degrees.
export function angleBetween(a, b) {
  const la = Math.hypot(a.x, a.y, a.z) || 1;
  const lb = Math.hypot(b.x, b.y, b.z) || 1;
  const dot = (a.x * b.x + a.y * b.y + a.z * b.z) / (la * lb);
  return Math.acos(Math.max(-1, Math.min(1, dot))) / DEG;
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// How much a thing is attended to: 1 while the centre of view is within its radius,
// easing to 0 at `falloff` degrees beyond it.
export function attentionFor(angleDeg, radiusDeg, falloffDeg = 25) {
  return 1 - smoothstep(radiusDeg, radiusDeg + falloffDeg, angleDeg);
}
