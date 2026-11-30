# Video Room (360° video + music prototype)

A prototype, started 30 November 2026. A real place in 360° video, with music that grows
out of the place's own sound and follows **what happens in the video** and **where the viewer
looks**. The design and the reasons behind it are in
[docs/2026-11-30-360-video-music-design.md](docs/2026-11-30-360-video-music-design.md).

Checked so far: unit tests and an automated run in desktop Chrome (see "Checks"). **Not yet tried
on a headset or a phone, and nobody has listened to it with participants.**

## The experience in one minute

Put on headphones and look around. From the first second the sounds that come from something
visible stay where it is: turn right and the surf moves to your left ear, while the rest of the
place's sound keeps surrounding you; look at the sea, the canopy or the stream and that part of the
recording comes closer. A slow pad breathes with you (one chord per 10-second
breath). After 30 seconds five things in the scene wake one at a time, each calling softly from its
own direction. The moment your gaze lands on one it answers with a short figure (and a faint light
gathers on it); keep looking for about a second and it sings its phrase, close and clear, while the
others recede; keep looking and the melody varies and grows; look away and it drifts back, still
echoing. Each place has its own instruments and style, and a soft accompaniment joins once things
are awake. Waves, bird calls and the colour of the sky answer in the music as they happen. The last
35 seconds settle: the voices retire, the harmony comes home, the picture fades.

## Run it

Needs Node.js 20+, `ffmpeg` and `yt-dlp` (`brew install ffmpeg yt-dlp`).

```sh
tools/prepare-videos.sh      # once: downloads the four clips and makes assets/video, assets/posters
node tools/prepare-samples.mjs   # only if assets/samples is missing: downloads the instruments (CC0)
node serve.mjs               # HTTPS for phones and headsets on the same Wi-Fi
node serve.mjs --http        # or http://localhost:8080/ on this computer only
```

Use headphones: the voices are placed in 3D. On a laptop, drag to look; on a phone, move it around
you; in a headset, choose "Start in the headset". Press E to end early.

### Options (add to the address)

| Option | What it does |
| --- | --- |
| `?interactive=0` | Comparison condition: same music and video, but things sing in turn whatever you look at |
| `?debug=1` | Rings around the five things (grey asleep, white stirring, gold singing, blue remembered) and live values |
| `?glow=0` | Hide the faint light that gathers on a thing while it listens and sings |
| `?arrive=10&gap=6` | Shorter arrive part (default 30 s) and waking gap (default 14 s), for a quick demonstration |
| `?min=3` | Session length in minutes (default 4; the start screen also offers 3–5) |
| `?music=0.8`, `?amb=1.3` | Turn the music or the place's own sound down or up |
| `?q=sd` / `?q=hd` | Force the 2K or 4K video (phones and tablets get 2K by default) |

## The four places

| Scene | Style | Things that wake, in order (instrument) | Accompaniment | What in the video the music follows |
| --- | --- | --- | --- | --- |
| Tropical beach | Island lullaby, swung | sea (folk harp), sun (vibraphone), palms left (kalimba), palms right (ocarina), rocks (marimba) | strumstick figure from the right palms, shaker from the left | breaking waves → folk-harp glissando and ocean drum from the sea |
| Lake at sunrise | Orchestral hymn | sunrise (horn), still water (harp), pier (pizzicato cello), snow (glockenspiel), branches (flute) | string-section bed, harp rolls | the sky's warmth moves the harmony from minor-coloured to a lydian glow; ripples |
| Rainforest | Wood and air | valley (bowed vibraphone), canopy (recorder), sun in the big tree (hand chimes), old trunk (balafon), path (mbira) | slit drum from the trunk, soft shaker | bird calls → the canopy answers on soprano recorder |
| Winter stream | Quiet piano | stream (piano), low sun (glockenspiel), snowy branches (bowed psaltery), old trunk (cello), pines (clarinet) | piano arpeggios | bird calls → the branches answer on plucked psaltery |

Everywhere: the recordings have little left–right information of their own (Beach and Winter are
mono), so most of the place's sound surrounds you unplaced, and only the bands that come from
something visible (surf, stream, leaves, birds) are placed at it, in `listen` in `js/scenes.js`;
the voices are placed with HRTF at their things; the bed's brightness
follows the picture (and the spot you look at); things that move in the video call more often.

The instruments are recordings from two public-domain (CC0) sample libraries, made into
`assets/samples` by `tools/prepare-samples.mjs` (about 12 MB, committed): VSCO 2 Community Edition
(harp, string section, pizzicato cello, horn, flute, clarinet, glockenspiel) and the Versilian
Community Sample Library (folk harp, strumstick, kalimba, mbira, marimba, vibraphone, balafon,
ocarina, recorders, psaltery, upright piano, hand chimes, ocean drum, shaker, slit drum). If an
instrument has not loaded, a synthesised stand-in plays.

The scores live in [`js/scenes.js`](js/scenes.js): key, chords, where each thing is on the frame,
its instrument, motif and waking order, and which events it answers. Change the music there.

## Videos and rights

The four clips are YouTube videos, used **only for internal demonstration** (owner's
decision, 30 November 2026). They are not in Git (`.gitignore`), and must not be published or
shown publicly. Replace them with licensed or our own footage first.

| Scene | Source |
| --- | --- |
| Tropical beach | Naturescapes VR, [8K 360° VR Seychelles Beach](https://www.youtube.com/watch?v=zPBPOJfdSoU), 10–220 s |
| Lake at sunrise | VR Virtual Vacation, [8K 360° Lake Tahoe Sunrise](https://www.youtube.com/watch?v=O4y8F_T9LE8), 3–268 s |
| Rainforest | Tranquil Earth VR, [Mānoa Falls Jungle Serenity](https://www.youtube.com/watch?v=gkQ9CO_RsbE), 2–140 s |
| Winter stream | Nature Sounds Therapy, [Winter Forest Stream](https://www.youtube.com/watch?v=SvWqY-m9lY4), 600–840 s |

All four are fixed-camera, real-time, monoscopic equirectangular. Looping scenes are encoded with a
2-second crossfade from end to start, so the loop has no seam. The downloaded sections' sound
starts later than their picture and, for Dawn and Rainforest, stops early, so only the stretch
with both is used (about 3 min 26 s for the beach, 1 min 45 s for the rainforest loop, 4 min for
the winter stream). Dawn does not loop (the sky would jump back to dark), so a Dawn session lasts
at most its clip, about 3 min 25 s, whatever length is chosen.

To use other footage: put the file through `tools/prepare-videos.sh` (add a line to `SCENES`), then
read positions off a frame and write a new entry in `js/scenes.js`.

## Running test sessions

Open "For the facilitator", type the participant code, start. Each session is saved on that device
(time looking at each thing, when each one sang, video events heard, every state change) and
"Download sessions" exports them as JSON. Nothing leaves the device.

## Checks

```sh
npm test                                   # unit tests: geometry, theory, score, detection, scenes
node serve.mjs --http & node tools/browser-check.mjs 0 /tmp/shot.png
```

The browser check opens the page in Chrome and checks that the instruments load, that sounds from
all around (above 3 kHz) do not swing to one side when turning 90°, that a placed source (the sea,
the water, the valley, the stream) is centred when faced and in the left ear when it is on your left, that the first thing wakes, answers within half a
second of being looked at, sings within about a second and a half, is brought close while looked
at, lets go when the view turns away, that the picture and sound are analysed and that sound comes
out. Pass a scene number (0–3) to check another scene.

## Files

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | The page: start screen, the 360° scene, end screen, debug panel |
| `js/app.js` | Session flow, gaze and attention, analysis loop, log |
| `js/scenes.js` | The four scores |
| `js/engine.js` | The music: clock, bed, voices in 3D, events |
| `js/sampler.js` | Plays the recorded instruments (nearest sample, re-pitched; long notes by overlapping copies) |
| `js/synth.js` | Synthesised stand-ins and the pad |
| `js/theory.js` | Clock, pentatonic, chords, motif variations |
| `js/score.js` | Session parts and each thing's states |
| `js/geometry.js` | Frame positions ↔ directions, attention |
| `js/analysis.js`, `js/detect.js` | Reading the picture and the sound; finding waves and bird calls |
| `js/log.js` | Sessions saved on the device |
| `serve.mjs` | Local HTTPS server with video ranges |
| `tools/prepare-videos.sh` | Downloads and encodes the clips |
| `tools/prepare-samples.mjs` | Downloads and encodes the instrument samples, writes their manifest |
| `assets/samples/` | The instrument samples (CC0) and `manifest.json` |
| `tools/browser-check.mjs` | Automated check in Chrome |
| `vendor/` | A-Frame 1.8.0 (MIT licence) |
