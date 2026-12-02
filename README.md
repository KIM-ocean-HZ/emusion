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
tools/prepare-videos.sh          # once: downloads the ten clips and makes assets/video, assets/posters
node tools/prepare-ambience.mjs  # once: downloads the nature recordings into assets/ambience
node tools/prepare-samples.mjs   # only if assets/samples is missing: downloads the instruments (CC0)
node serve.mjs               # HTTPS for phones and headsets on the same Wi-Fi
node serve.mjs --http        # or http://localhost:8080/ on this computer only
```

Use headphones: the voices are placed in 3D. On a laptop, drag, swipe or use the arrow keys, or let
the guide move the view (see "Looking around"); on a phone, move it around you; in a headset,
choose "Start in the headset". Press E to end early. For smooth playback, do not run
`prepare-videos.sh` (or any other video encoding) at the same time: the encoder and the player
share the computer's media engine.

### Options (add to the address)

| Option | What it does |
| --- | --- |
| `?interactive=0` | Comparison condition: same music and video, but things sing in turn whatever you look at |
| `?debug=1` | Rings around the five things (grey asleep, white stirring, gold singing, blue remembered) and live values (H hides them) |
| `?glow=0` | Hide the faint light that gathers on a thing while it listens and sings |
| `?arrive=10&gap=6` | Shorter arrive part (default 30 s) and waking gap (default 14 s), for a quick demonstration |
| `?min=3` | Session length in minutes (default 4; the start screen also offers 3–5) |
| `?music=0.8`, `?amb=1.3` | Turn the music or the place's own sound down or up |
| `?q=uhd` / `?q=hd` / `?q=sd` | Force the 5.7K HEVC, 4K H.264 or 2K video. By default a computer that decodes HEVC gets 5.7K (Beach, Dawn, Rainforest; Winter's source is 4K), other computers 4K, phones, tablets and any address other than this computer or its network 2K |

## Stress levels

The start screen asks "How do you feel right now?". The answer sets three things together; the
video stays the same. The details are in [`js/levels.js`](js/levels.js).

| | Very stressed | A bit tense (default) | Fairly calm, curious |
| --- | --- | --- | --- |
| Music | 46 → 40 bpm; a chord every two breaths, open fifths and suspensions; sparse melodies; no pulse; three background loops; nature forward | 48 → 44 bpm; full chords, Dawn brightens with the sky; most notes; a soft pulse; four loops and occasional fragments | 52 → 48 bpm; every note; the pulse; five loops and fragments; music forward |
| Effects | Video moments only swell the bed; things rarely call | Gentle answers to waves and birds | Full answers |
| Interaction | Two things wake, 45 s then every 24 s; 1.5 s of gaze to sing; one at a time; no answer to a glance; no glow | Four things, 30 s then every 16 s; 0.9 s; two at a time; glances answered; glow | Five things, 20 s then every 11 s; 0.6 s; three at a time; glances answered; glow |
| Looking around | The guide moves the view | The listener looks | The listener looks |

## Looking around

Dragging to look worked, but kept the listener's hand busy and the picture jumped with every
movement of the mouse. On a screen the view now moves in two ways, both smoothed so that the picture
glides ([`js/explore.js`](js/explore.js)); in a headset the head turns the view and neither runs.

**The guide** drifts slowly round the place on its own (3.2° a second, never faster), slows evenly
as it reaches a thing that has woken, stays while it sings (about 14 s, swaying gently by 2° so
the picture never freezes) and moves on; a thing high in the sky or low in the water is looked up
or down to, slowly. A guided session opens far enough before the first thing that the drift
reaches it just as it wakes, so the opening is a slow tour of the place. When the next woken thing
is much nearer the other way, the guide turns back while it is still. Dragging, swiping or a key
takes over at once; after nine seconds of resting hands the guide carries on from wherever the
listener left it. It is on from the start for "Very stressed" (the start screen's "Looking around"
follows the level until the listener picks one) and the Guide button switches it during a session.
Because the music follows the view, the guide also plays the music: every woken thing gets to sing
(checked for all ten places by `tests/explore.test.mjs`).

**Hand controls**, all eased, never jumping:

| Control | What it does |
| --- | --- |
| Drag | Look around; the view glides briefly after letting go |
| Pointer near the left or right edge | Turn slowly that way (up to 22° a second, faster nearer the edge). The middle 60% of the screen and the bottom strip with the buttons do nothing, so the pointer can go anywhere and the buttons can be clicked |
| Two-finger swipe, wheel | Turn and tilt (the picture follows the fingers) |
| Arrow keys, W A S D | Turn and tilt |

Considered and not used: the view following the pointer directly (too sensitive, and the pointer
could not reach a button without turning the view: the edge glide keeps the idea without either
problem); walking with W A S D (a 360° video is filmed from one spot, so there is nowhere to walk:
the keys only turn); pointer lock, as in games (hides the pointer, so the Sounds button needs a
key); turning with the head in front of a webcam (asks for the camera and costs processing the
page needs for smooth video).

## Nature sounds

Eight recordings from the BBC Natural History Unit (BBC Sound Effects, RemArc licence: personal,
educational or research use, so they are downloaded by `tools/prepare-ambience.mjs` and never
committed): gentle waves, rainforest, light rain on leaves, a mountain stream, a breeze in the
trees, an English dawn chorus, night crickets and a lake shore. Each place starts with its own mix
(the Beach with waves and breeze, and so on), which the start screen's "Nature sounds" sliders
change; the Sounds button changes it during a session. The video's own sound is there too (off by
default: it is a 128 kbit/s YouTube track, and two of the four are mono).

The recordings surround the listener. The band of each place's main recording that belongs to a
visible source (the surf, the lake's lapping, the canopy's birds, the stream) is split off with a
Linkwitz–Riley crossover and placed at that source, so it stays there as you turn, and comes
forward when you look at it. Nothing is doubled, so there is no phasing.

Each recording is downloaded whole (6–13 MB, still compressed) and played from memory: streamed,
every playing recording held a connection to the server, and with four or five of them the
browser's limit of six connections per server starved the video, which stalled.

## The music

After listening to how ambient records that sit well with nature sound are made (Brian Eno's
Music for Airports and Thursday Afternoon, Hiroshi Yoshimura's Green, Marconi Union's Weightless):

- **Bed:** a warm pad (two detuned saws, low-passed, over a sine; 4 s attack, 7 s release) widened
  by a slow chorus, voiced open (bass, fifth, added ninth), changing chord once per breath or more
  slowly; on Dawn a sampled string section underneath.
- **Loops:** Eno's tape-loop idea. A few single held notes (bowed vibraphone, horn, recorder,
  psaltery…), each repeating on its own period (19.7, 23.5, 25.9, 29.9, 31.3 s), so their
  combinations never repeat; each comes from its own place around you.
- **Fragments:** Yoshimura-like: every 33–48 s a two- to four-note figure on an FM bell (DX7
  style), harp, kalimba or piano, with uneven, rubato spacing.
- **Space:** a 7-second dark reverb (high frequencies die first) and a tape echo on a dotted
  quarter whose repeats darken and waver.
- **Tempo:** eases down across the session, as Weightless slows from about 60 to 50 bpm.
- The things' voices, events and accompaniment work as before, scaled by the stress level.

## The ten places

| Scene | Style | Things that wake, in order (instrument) | Accompaniment | What in the video the music follows |
| --- | --- | --- | --- | --- |
| Tropical beach | Island lullaby, swung | sea (folk harp), sun (vibraphone), palms left (kalimba), palms right (ocarina), rocks (marimba) | strumstick from the right palms, shaker from the left | breaking waves → folk-harp glissando and ocean drum from the sea |
| Lake at sunrise | Orchestral hymn | sunrise (horn), still water (harp), pier (pizzicato cello), snow (glockenspiel), branches (flute) | string-section bed, harp rolls | the sky's warmth moves the harmony from minor-coloured to a lydian glow; ripples |
| Rainforest | Wood and air | valley (bowed vibraphone), canopy (recorder), sun in the big tree (hand chimes), old trunk (balafon), path (mbira) | slit drum from the trunk, soft shaker | bird calls → the canopy answers on soprano recorder |
| Winter stream | Quiet piano | stream (piano), low sun (glockenspiel), snowy branches (bowed psaltery), old trunk (cello), pines (clarinet) | piano arpeggios | bird calls → the branches answer on plucked psaltery |
| Jungle waterfall | Sparkle and flow | waterfall (harp), pool (hand chimes), mossy cliff (violas), sunlit trees (flute), boulder (mbira) | none | bird calls → the trees answer on soprano recorder |
| Mountain lake in snow | Still, in D minor | lake (grand piano), peak (tubular bells), mist (solo violin), pines (cello), snow (glockenspiel) | string-section bed | ripples → grand piano |
| Autumn forest | Pastoral | fallen leaves (marimba), canopy (oboe), arching trunk (strumstick), old trunk (pizzicato cello), clearing (clarinet) | fingerpicked strumstick | bird calls → the canopy answers |
| Desert at dusk | Western | yucca (harmonica), Joshua tree (muted trumpet), afterglow (bowed vibraphone), boulders (plucked psaltery), flowers (kalimba) | none | the picture's brightness; crickets placed at the boulders |
| Rocky coast | Sunlit swell | surf (folk harp), sun (glockenspiel), cliff (horn), rocks (violas), foam (kalimba) | none | breaking waves → folk-harp glissando and ocean drum |
| Japanese garden | Zen, yo scale, no thirds | gate (tubular bells), koi pond (đàn tranh), bamboo fence (flute), maples (bowed psaltery), stones (balafon) | none | bird calls → the bamboo answers on flute |

Everywhere: most of the nature sound surrounds you unplaced, and the band of each place's main
recording that comes from something visible (`anchor` in `js/scenes.js`) is placed at it; the
voices are placed with HRTF at their things; the bed's brightness follows the picture (and the spot
you look at); things that move in the video call more often.

The instruments are recordings from two public-domain (CC0) sample libraries, made into
`assets/samples` by `tools/prepare-samples.mjs` (about 18 MB, committed): VSCO 2 Community Edition
(harp, string section, solo violin, pizzicato cello, horn, muted trumpet, flute, oboe, clarinet,
glockenspiel) and the Versilian Community Sample Library (folk harp, strumstick, kalimba, mbira,
marimba, vibraphone, balafon, ocarina, recorders, psaltery, đàn tranh, upright and grand piano,
hand chimes, tubular bells, harmonica, ocean drum, shaker, slit drum). If an instrument has not
loaded, a synthesised stand-in plays.

The scores live in [`js/scenes.js`](js/scenes.js): key (and scale, if not the major pentatonic),
chords, where each thing is on the frame, its instrument, motif and waking order, which events it
answers, the default nature mix and the background loops. Change the music there.

## Videos and rights

The clips are YouTube videos, used for the presentation with their sources credited (decided
2 December 2026; the start screen shows the credit of the chosen place). They are not
in Git: every file is far too large, so `tools/prepare-videos.sh`
downloads and encodes them on each computer.

| Scene | Source | Section used |
| --- | --- | --- |
| Tropical beach | Naturescapes VR, [8K 360° VR Seychelles Beach](https://www.youtube.com/watch?v=zPBPOJfdSoU) | 10–220 s |
| Lake at sunrise | VR Virtual Vacation, [8K 360° Lake Tahoe Sunrise](https://www.youtube.com/watch?v=O4y8F_T9LE8) | 3–268 s |
| Rainforest | Tranquil Earth VR, [Mānoa Falls Jungle Serenity](https://www.youtube.com/watch?v=gkQ9CO_RsbE) | 2–140 s |
| Winter stream | Nature Sounds Therapy, [Winter Forest Stream](https://www.youtube.com/watch?v=SvWqY-m9lY4) | 600–840 s |
| Jungle waterfall | Naturescapes VR, [8K 360° VR Philippines Jungle Waterfall](https://www.youtube.com/watch?v=IyV7mUSlNas) | 20–260 s |
| Mountain lake in snow | Naturescapes VR, [8K 360° VR Snowy Mountain Lake Solitude](https://www.youtube.com/watch?v=l1_N190Zrw8) | 20–260 s |
| Autumn forest | 360 VR Explore, [8K 360° VR Autumn Forest](https://www.youtube.com/watch?v=ygqgcIucAUE) | 900–1140 s (after the title) |
| Desert at dusk | Tranquil Earth VR, [Twilight Among the Joshua Trees](https://www.youtube.com/watch?v=DGIhoA9suP8) | 300–540 s |
| Rocky coast | Tranquil Earth VR, [Baja Ocean & Coastal Rocks](https://www.youtube.com/watch?v=R0ZithbJtuI) | 30–270 s |
| Japanese garden | White Noise Sleep Sounds by TMSOFT, [Soothing Japanese Garden in 360 VR](https://www.youtube.com/watch?v=5uzrt2R1_HY) | 60–300 s |

All are fixed-camera, real-time, monoscopic equirectangular. Looping scenes are encoded with a
2-second crossfade from end to start, so the loop has no seam; only the stretch where a download
has both picture and sound is used. Dawn does not loop (the sky would jump back to dark), so a
Dawn session lasts at most its clip, whatever length is chosen. Where the source is 8K there is a
5.7K HEVC file as well as 4K and 2K (Desert, Winter and the garden are 4K sources).

To use other footage: put the file through `tools/prepare-videos.sh` (add a line to `SCENES`), then
read positions off a frame and write a new entry in `js/scenes.js`.

## Running test sessions

Open "For the facilitator", type the participant code, start. Each session is saved on that device
(time looking at each thing, when each one sang, video events heard, every state change, whether
the view started guided and how many seconds the guide moved it) and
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
out. Pass a scene number (0–9) to check another scene.

`tools/perf-check.mjs [scene] [minutes] [extra sounds]` plays a scene in a visible Chrome window
for several minutes, switching on extra nature sounds halfway, and reports every 30 seconds the
animation frames (and how many took over 50 ms), frames the video dropped or stalls, the longest
gap between two audio render calls, the Web Audio nodes alive and the memory in use. Close other
heavy work first (a video encode running alongside makes everything stutter).

## Files

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | The page: start screen, the 360° scene, end screen, debug panel |
| `js/app.js` | Session flow, gaze and attention, analysis loop, log |
| `js/scenes.js` | The ten scores |
| `js/engine.js` | The music: clock, bed, voices in 3D, events |
| `js/levels.js` | The three stress levels |
| `js/sampler.js` | Plays the recorded instruments (nearest sample, re-pitched; long notes by overlapping copies) |
| `js/synth.js` | Synthesised stand-ins and the pad |
| `js/theory.js` | Clock, pentatonic, chords, motif variations |
| `js/score.js` | Session parts and each thing's states |
| `js/geometry.js` | Frame positions ↔ directions, attention |
| `js/explore.js` | Looking around on a screen: the guide and the smoothed hand controls |
| `js/analysis.js`, `js/detect.js` | Reading the picture and the sound; finding waves and bird calls |
| `js/log.js` | Sessions saved on the device |
| `serve.mjs` | Local HTTPS server with video ranges |
| `tools/prepare-videos.sh` | Downloads and encodes the clips |
| `tools/prepare-ambience.mjs` | Downloads and encodes the nature recordings (BBC, RemArc licence; not committed) |
| `tools/prepare-samples.mjs` | Downloads and encodes the instrument samples, writes their manifest |
| `assets/samples/` | The instrument samples (CC0) and `manifest.json` |
| `tools/browser-check.mjs` | Automated check in Chrome |
| `tools/perf-check.mjs` | Several minutes in Chrome, measuring what could make it stutter |
| `vendor/` | A-Frame 1.8.0 (MIT licence) |
