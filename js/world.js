// The world right now, for the live scene: where the sun is at each place, its local time, what
// its weather does to the music, and where each place stands around the viewer.
// Pure functions only, so they can be tested without a browser.

const RAD = Math.PI / 180;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// The sun's altitude in degrees above the horizon at (lat, lon) at `date` (negative below it).
// A standard low-precision solar position (accurate to well under a degree), enough to tell day,
// dawn, dusk and night apart.
export function sunAltitude(lat, lon, date = new Date()) {
  const n = date.getTime() / 86400000 + 2440587.5 - 2451545.0; // days since J2000.0
  const L = (280.46 + 0.9856474 * n) % 360; // mean longitude
  const g = ((357.528 + 0.9856003 * n) % 360) * RAD; // mean anomaly
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD; // ecliptic longitude
  const eps = (23.439 - 0.0000004 * n) * RAD; // obliquity of the ecliptic
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) / RAD;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmst = (280.46061837 + 360.98564736629 * n) % 360; // degrees
  const hourAngle = (gmst + lon - ra) * RAD;
  const phi = lat * RAD;
  const sinAlt = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(hourAngle);
  return Math.asin(Math.max(-1, Math.min(1, sinAlt))) / RAD;
}

// 'day' (sun more than 6° up), 'night' (more than 6° down), or 'dawn' / 'dusk' in between,
// depending on whether the sun is rising.
export function moodAt(lat, lon, date = new Date()) {
  const alt = sunAltitude(lat, lon, date);
  if (alt > 6) return 'day';
  if (alt < -6) return 'night';
  const later = sunAltitude(lat, lon, new Date(date.getTime() + 10 * 60000));
  return later >= alt ? 'dawn' : 'dusk';
}

// How much daylight, 0 (deep night) to 1 (sun well up), from the sun's altitude.
export function daylight(alt) {
  const t = clamp01((alt + 10) / 25);
  return t * t * (3 - 2 * t);
}

// Local clock time at an IANA time zone, e.g. '13:52' (or '13:52:07' with seconds).
export function localTime(timeZone, date = new Date(), seconds = false) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    ...(seconds ? { second: '2-digit' } : {}),
    hourCycle: 'h23',
  }).format(date);
}

// Words for WMO weather codes, as reported by Open-Meteo.
const WEATHER_WORDS = [
  [[0], 'clear'],
  [[1], 'mainly clear'],
  [[2], 'partly cloudy'],
  [[3], 'overcast'],
  [[45, 48], 'fog'],
  [[51, 53, 55, 56, 57], 'drizzle'],
  [[61, 63, 65, 66, 67], 'rain'],
  [[71, 73, 75, 77], 'snow'],
  [[80, 81, 82], 'showers'],
  [[85, 86], 'snow showers'],
  [[95, 96, 99], 'thunderstorm'],
];

export function weatherWord(code) {
  const hit = WEATHER_WORDS.find(([codes]) => codes.includes(code));
  return hit ? hit[1] : '';
}

const SNOW_CODES = [71, 73, 75, 77, 85, 86];
const RAIN_CODES = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];

// What a place's current weather does to its music (Open-Meteo `current` fields):
//   wet        'rain', 'snow' or null: falling drops answer from the place's window
//   intensity  0.3–1 when wet, from the amount falling; 0 otherwise
//   wind       0–1: a windy place calls more often while it waits to be looked at
//   cloud      0–1: a cloudy place is a little darker
// A thunderstorm is only rain here: nothing in the music may startle.
export function weatherEffects(current) {
  if (!current) return { wet: null, intensity: 0, wind: 0, cloud: 0 };
  const code = current.weather_code;
  const snow = (current.snowfall || 0) > 0 || SNOW_CODES.includes(code);
  const rain = !snow && ((current.precipitation || 0) > 0 || RAIN_CODES.includes(code));
  const wet = snow ? 'snow' : rain ? 'rain' : null;
  const amount = snow ? (current.snowfall || 0) * 2 : current.precipitation || 0;
  return {
    wet,
    intensity: wet ? 0.3 + 0.7 * clamp01(amount / 2) : 0,
    wind: clamp01(((current.wind_speed_10m || 0) - 5) / 35),
    cloud: clamp01((current.cloud_cover || 0) / 100),
  };
}

// Angle from `from` to `to` in degrees, wrapped to (-180, 180].
export function wrapDegrees(d) {
  const w = ((d % 360) + 360) % 360;
  return w > 180 ? w - 360 : w;
}

// Where each place stands around the viewer: by longitude, relative to the viewer's own, so that
// east (where it is already later) is to the right and west (earlier) to the left, and the date
// line is behind. Places closer than `minGap` degrees are eased apart, keeping their order.
// Returns an angle per place in degrees, positive to the right, in (-180, 180].
export function ringLayout(longitudes, homeLon, minGap = 52) {
  const n = longitudes.length;
  if (!n) return [];
  const rel = longitudes.map((lon) => wrapDegrees(lon - homeLon));
  const order = rel.map((r, i) => i).sort((a, b) => rel[a] - rel[b]);
  const gap = Math.min(minGap, 360 / n);
  const target = order.map((i) => rel[i]);
  const p = target.slice();
  for (let iter = 0; iter < 600; iter++) {
    const pull = iter < 400 ? 0.02 : 0; // towards the true longitude, then separation alone
    for (let k = 0; k < n; k++) p[k] += pull * (target[k] - p[k]);
    for (let k = 0; k < n; k++) {
      if (n < 2) break;
      const j = (k + 1) % n;
      const next = j === 0 ? p[0] + 360 : p[j];
      const d = next - p[k];
      if (d < gap) {
        const push = (gap - d) / 2;
        p[k] -= push;
        p[j] += push;
      }
    }
  }
  const out = new Array(n);
  order.forEach((i, k) => { out[i] = wrapDegrees(p[k]); });
  return out;
}

// The viewer's approximate longitude from their time zone (15° per hour), so no location is asked for.
export function homeLongitude(date = new Date()) {
  return wrapDegrees(-date.getTimezoneOffset() / 4);
}

// A sky colour for a place: deep blue at night, a dusky violet at dawn and dusk, a soft blue by day,
// greyed by cloud. Returns [r, g, b].
export function skyColour(light, cloud = 0) {
  const night = [8, 11, 20];
  const twilight = [58, 40, 66];
  const day = [46, 78, 110];
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const base = light < 0.5 ? mix(night, twilight, light * 2) : mix(twilight, day, (light - 0.5) * 2);
  const grey = (base[0] + base[1] + base[2]) / 3;
  return base.map((x) => Math.round(x + (grey - x) * 0.6 * cloud));
}

// A sparser motif for night: only the notes on the beat at the start of each half bar survive,
// and at least one note always does.
export function nightMotif(motif) {
  const out = motif.map((d, i) => (d != null && i % 4 === 0 ? d : null));
  if (out.every((d) => d == null)) {
    const i = motif.findIndex((d) => d != null);
    if (i >= 0) out[i] = motif[i];
  }
  return out;
}
