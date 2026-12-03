import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  sunAltitude, moodAt, daylight, localTime, weatherWord, weatherEffects, ringLayout, wrapDegrees,
  skyColour, nightMotif,
} from '../js/world.js';

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} not within ${tol} of ${b}`);

test('the sun: high at noon on the equator at the equinox, below the horizon at midnight', () => {
  const noon = new Date(Date.UTC(2026, 2, 20, 12, 7)); // near the March equinox, solar noon at 0° longitude
  near(sunAltitude(0, 0, noon), 90, 3, 'equator at noon');
  near(sunAltitude(0, 0, new Date(Date.UTC(2026, 2, 20, 0, 7))), -90, 3, 'equator at midnight');
});

test('the sun: London at midsummer noon, and polar night in northern Norway in December', () => {
  near(sunAltitude(51.5, -0.13, new Date(Date.UTC(2026, 5, 21, 12, 2))), 62, 1.5, 'London midsummer noon');
  assert.ok(sunAltitude(69.65, 18.96, new Date(Date.UTC(2026, 11, 21, 11, 0))) < 0, 'Tromsø stays below the horizon at noon');
});

test('moods: day, night, and dawn or dusk depending on whether the sun is rising', () => {
  assert.equal(moodAt(51.5, -0.13, new Date(Date.UTC(2026, 5, 21, 12, 0))), 'day');
  assert.equal(moodAt(51.5, -0.13, new Date(Date.UTC(2026, 11, 21, 0, 0))), 'night');
  // Sunrise in London on 21 December is about 08:04 UTC, sunset about 15:53.
  assert.equal(moodAt(51.5, -0.13, new Date(Date.UTC(2026, 11, 21, 8, 0))), 'dawn');
  assert.equal(moodAt(51.5, -0.13, new Date(Date.UTC(2026, 11, 21, 16, 0))), 'dusk');
});

test('daylight runs from 0 in deep night to 1 with the sun well up', () => {
  assert.equal(daylight(-20), 0);
  assert.equal(daylight(30), 1);
  assert.ok(daylight(-2) > 0 && daylight(-2) < daylight(5) && daylight(5) < 1);
});

test('local time at a place', () => {
  const t = new Date(Date.UTC(2026, 11, 2, 10, 52, 7));
  assert.equal(localTime('Africa/Windhoek', t), '12:52');
  assert.equal(localTime('Pacific/Auckland', t, true), '23:52:07');
  assert.equal(localTime('America/Anchorage', t), '01:52');
});

test('weather: words, and what rain, snow, wind and cloud do to the music', () => {
  assert.equal(weatherWord(3), 'overcast');
  assert.equal(weatherWord(63), 'rain');
  assert.equal(weatherWord(999), '');
  const dry = weatherEffects({ weather_code: 1, precipitation: 0, snowfall: 0, cloud_cover: 40, wind_speed_10m: 5 });
  assert.deepEqual(dry, { wet: null, intensity: 0, wind: 0, cloud: 0.4 });
  const rain = weatherEffects({ weather_code: 61, precipitation: 0.4, snowfall: 0, cloud_cover: 100, wind_speed_10m: 40 });
  assert.equal(rain.wet, 'rain');
  assert.ok(rain.intensity >= 0.3 && rain.intensity <= 1);
  assert.equal(rain.wind, 1);
  assert.equal(weatherEffects({ weather_code: 73, precipitation: 0.2, snowfall: 0.3, cloud_cover: 100 }).wet, 'snow');
  assert.equal(weatherEffects({ weather_code: 95, precipitation: 3 }).wet, 'rain', 'a thunderstorm is only rain');
  assert.equal(weatherEffects(null).wet, null);
});

test('the ring keeps east to the right, keeps the order and spaces the places out', () => {
  const lons = [6.35, 15.87, 125.2, 170.73, -155.78, -66.0];
  const angles = ringLayout(lons, -1.15);
  // Order around the circle follows longitude.
  const byLon = lons.map((l, i) => i).sort((a, b) => wrapDegrees(lons[a] + 1.15) - wrapDegrees(lons[b] + 1.15));
  const byAngle = angles.map((a, i) => i).sort((a, b) => angles[a] - angles[b]);
  assert.deepEqual(byAngle, byLon);
  // Neighbours at least 52° apart (with a little slack), including across the back.
  const sorted = angles.slice().sort((a, b) => a - b);
  for (let k = 0; k < sorted.length; k++) {
    const gap = k + 1 < sorted.length ? sorted[k + 1] - sorted[k] : sorted[0] + 360 - sorted[k];
    assert.ok(gap >= 51, `gap ${gap.toFixed(1)}° between neighbours`);
  }
  // Places in the east stand to the right, in the west to the left.
  assert.ok(angles[1] > 0, 'Namibia to the right');
  assert.ok(angles[5] < 0, 'Argentina to the left');
  assert.deepEqual(ringLayout([], 0), []);
  assert.equal(ringLayout([10], 0)[0], 10);
});

test('wrapDegrees', () => {
  assert.equal(wrapDegrees(190), -170);
  assert.equal(wrapDegrees(-190), 170);
  assert.equal(wrapDegrees(180), 180);
});

test('sky colours: dark at night, lighter by day, greyed by cloud', () => {
  const night = skyColour(0);
  const day = skyColour(1);
  assert.ok(day.reduce((a, b) => a + b) > night.reduce((a, b) => a + b));
  const cloudy = skyColour(1, 1);
  const spread = (c) => Math.max(...c) - Math.min(...c);
  assert.ok(spread(cloudy) < spread(day));
});

test('night motifs keep only half-bar downbeats, and never fall silent', () => {
  const _ = null;
  assert.deepEqual(nightMotif([0, 1, 2, _, 4, _, 2, _, 1, _, 0, _, _, _, _, _]), [0, _, _, _, 4, _, _, _, 1, _, _, _, _, _, _, _]);
  assert.deepEqual(nightMotif([_, 5, _, _, _, _, _, _, _, _, _, _, _, _, _, _]), [_, 5, _, _, _, _, _, _, _, _, _, _, _, _, _, _]);
});
