# Emusion (360° video + music prototype)

A prototype, started 30 November 2026. A real place in 360° video, with music that grows
out of the place's own sound and follows **what happens in the video** and **where the viewer
looks**. The design and the reasons behind it are in
[docs/2026-11-30-360-video-music-design.md](docs/2026-11-30-360-video-music-design.md).

From 3 December 2026 this prototype is called **Emusion** (owner's choice). It was called the
Video Room. To share it as a website from this computer, see
[Share it from this computer](#share-it-from-this-computer).

A test page, [`live.html`](#live-the-world-right-now-livehtml), puts six live cameras around
the viewer instead of a recorded place, with the same music engine following the world clock, each
place's time of day and its weather. It is a test only, not part of the shared site.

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

Get the project and set it up with one command:

```sh
git clone https://github.com/KIM-ocean-HZ/emusion.git
cd emusion
npm run setup                # once: about 10 GB; or npm run setup -- --small for 2K only (2.5 GB)
node serve.mjs --http        # then open http://localhost:8080/ in Chrome
```

`npm run setup` needs Node.js 20 or later. It installs `ffmpeg` and `yt-dlp` if they are missing
(with Homebrew on a Mac; on Windows and Linux it prints the commands to run), downloads the ten
clips from YouTube and encodes them (a few minutes a place), and downloads the nature recordings.
Running it again skips whatever is already made, so an interrupted setup simply continues. The
instrument samples are already in Git.

| Setup | Videos made | Disk | For |
| --- | --- | --- | --- |
| `npm run setup` | 4K and 2K | about 10 GB | Laptops and headsets |
| `npm run setup -- --small` | 2K | about 2.5 GB | A quick look, phones, the shared link |
| `npm run setup -- --uhd` | 5.7K HEVC as well, where the source is 8K | about 16 GB, much larger downloads | Computers that decode HEVC |

The page plays the largest size the copy has. The video step on its own is
`node tools/prepare-videos.mjs` (options `--only=beach,dawn`, `--keep-sources`, `--software`;
see the top of the file), and the nature recordings `node tools/prepare-ambience.mjs`.

Other ways to open it:

```sh
node serve.mjs               # HTTPS for phones and headsets on the same Wi-Fi
npm run share                # a public link anyone can open (see below)
```

Use headphones: the voices are placed in 3D. On a laptop, drag, swipe or use the arrow keys, or let
the guide move the view (see "Looking around"); on a phone, move it around you; in a headset,
choose "Start in the headset". Press E to end early. For smooth playback, do not run the setup
(or any other video encoding) at the same time: the encoder and the player share the computer's
media engine.

### Share it from this computer

```sh
brew install cloudflared     # once
npm run share                # prints https://….trycloudflare.com/; Ctrl+C stops sharing
```

This computer is the server. `npm run share` starts the server in site mode and opens a
[Cloudflare quick tunnel](https://try.cloudflare.com/)
to it. Anyone with the printed link can open Emusion over HTTPS, from any network, on a computer,
a phone (motion sensors work, because the link is HTTPS) or a headset. Nobody needs an account.

- **What it shares.** Only the page, its code and its media ([`site.mjs`](site.mjs) lists them).
  The Live test page, the tests, the tools and these notes are not served. The link asks search
  engines not to index it, because the footage is credited for a presentation, not published.
- **How long it works.** The link works while the command runs and this computer is awake and
  online. It keeps the computer from sleeping while sharing, but closing a laptop's lid still sleeps
  it. The link changes every time. A fixed address would need a Cloudflare account and a domain.
- **Quality.** Viewers elsewhere get the 2K videos, about 10 Mbit/s each, from this computer's
  upload. On 3 December the upload here measured 240–290 Mbit/s, enough for many viewers at once.
  A home connection may manage only a few.
- **Networks that block it.** The tunnel reaches Cloudflare on port 7844, over UDP or TCP. The
  command tests TCP first and uses it when it gets through, because many networks block only UDP.
  If a network blocks both, the command says so: share from home Wi-Fi or a phone hotspot, or give
  people in the same room the Wi-Fi address from `node serve.mjs`.
- **Test sessions.** A session's log stays in the viewer's own browser. To collect it, ask them to
  use "Download sessions" (see "Running test sessions") and send you the file.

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

## Live: the world right now (`live.html`)

Added 2 December 2026 (owner's choice; the design and the options considered are iteration 6 of the
[design record](docs/2026-11-30-360-video-music-design.md)). Six live cameras stand
around you as windows, placed by longitude: to your right it is already later in the day, to your
left earlier, and the date line is behind you, so turning round moves through the day as it is
now. The music engine and the "settle, then awaken" interaction are the Video Room's; what the
music listens to is different.

Open `http://localhost:8080/live.html` from the same server (an internet connection is needed), or
follow the link on the Video Room's start screen. **Before a session**, run
`node tools/live-check.mjs --frames /tmp/live.png` and look at the frames: live video IDs change when
a channel restarts its stream, and a channel may show recorded highlights while its camera is down
(explore.org's Brooks Falls marks them HIGHLIGHT; it was dropped for that reason). A daylight
picture where the label says night means the place should be swapped for a spare.

| The music follows | How |
| --- | --- |
| The world clock | The tempo stays at 48 bpm and two-bar phrases are numbered from 1 January 1970 (UTC), so the chord changes every 20 seconds at the same moment for everyone listening, on any computer whose clock sets itself. The pill at the top shows the shared chord and breathes with the phrase. The stress level only voices it more or less simply. |
| Each place's time of day | The sun's altitude there, worked out on the page: by day the place sings on its day instrument; at dawn and dusk a little softer; at night on a softer, lower instrument, with only the downbeats of its motif. The sky behind the windows and the brightness of the pad follow the places you look at. |
| Each place's weather | [Open-Meteo](https://open-meteo.com/), every 15 minutes, at the camera's own elevation: rain or snow there sends falling notes (plucked psaltery, glockenspiel) from its window; wind makes a waiting place call more often; cloud dims it a little. A thunderstorm is only rain: nothing may startle. |
| Where you look | As in the Video Room: the place you face answers, sings after a moment's attention, and recedes when you look away. Its own live sound comes up to full while the others murmur at a tenth. At "Very stressed" only the three places nearest to where you start wake; at the other levels all six do. |

| Place | Camera (YouTube) | Day / night voice |
| --- | --- | --- |
| Hjørundfjorden, Norway | Live Norway, [Hjørundfjorden Live](https://www.youtube.com/watch?v=NKaFizWO6w0) (no sound) | harp / horn |
| Namib Desert, Namibia | NamibiaCam, Gondwana Collection, [Live stream in the Namib Desert](https://www.youtube.com/watch?v=ydYDqZQpim8) | marimba / flute |
| Mount Mamaon, Philippines | explore.org, [Philippine Eagle Wild Nest](https://www.youtube.com/watch?v=m20bKZNdi98) (black at night) | vibraphone / clarinet |
| Taiaroa Head, New Zealand | Cornell Lab and NZ DOC, [Royal Albatross Cam](https://www.youtube.com/watch?v=Mm_zVDDUeNA) (loud wind: played at 8%) | folk harp / cello |
| Decorah, Iowa, USA | explore.org, [Decorah Eagles North Nest](https://www.youtube.com/watch?v=GGIE1E-kaMQ) | piano / bowed psaltery |
| Isla Tova, Argentina | explore.org, [Magellanic Penguin Colony](https://www.youtube.com/watch?v=mrJ4JF2MovU) | kalimba / bowed vibraphone |

Chosen on 2 December 2026 from 23 screened streams: live, embeddable, the place's own sound (or
none) without added music, no identifiable people, and a frame from the live edge that matched the
local time. Spares are listed in `js/live-places.js`; swapping one in means copying its fields into
a place (and giving it instruments and a motif).

How it differs from the Video Room, because the streams play in YouTube's own embedded player:

- **Windows, not immersion.** Live 360° streams are rare and unreliable, so the places are flat.
- **No headset.** An embedded player cannot be drawn inside WebXR. Laptop and phone only.
- **The page cannot read the streams.** It can set a player's volume, but cannot place its sound in
  3D or analyse its picture or sound, so nothing on camera (an animal arriving) makes music; time of
  day and weather stand in. Relaying the streams through this computer would allow all of this; it
  was considered and deferred (design record, iteration 6).
- **No guide yet**, and no nature recordings: each place brings its own sound.

Players that start behind their live edge (two started an hour behind on 2 December) are moved up
to it, and checked every 20 seconds. A stream that stops shows "not streaming right now" in its
window; its music carries on.

Options: `?interactive=0`, `?debug=1` (H hides the values), `?arrive=10&gap=6`, `?min=`, `?music=`
as in the Video Room; `?amb=0.5` scales the streams' volume; `?lon=-1.15` sets your longitude (by
default it is guessed from the computer's time zone, which puts the United Kingdom at 0°).

Privacy and credits: the players use YouTube's privacy-enhanced embed (`youtube-nocookie.com`);
each window names its camera and links to the stream. Weather data by Open-Meteo.com (CC BY 4.0,
free for non-commercial use); the page sends Open-Meteo only the six cameras' positions. Nothing
about the viewer leaves the computer, and sessions are logged on the device as in the Video Room
(`app: "video-room-live"`, with each place's local time, sun, weather and stream state at the start).

## Videos and rights

The clips are YouTube videos, used for the presentation with their sources credited (decided
2 December 2026; the start screen shows the credit of the chosen place). They are not
in Git: every file is far too large, so `npm run setup`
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

To use other footage: add its clip to `SOURCES` in `tools/prepare-videos.mjs` and run it, then
read positions off a frame and write a new entry in `js/scenes.js`.

## Running test sessions

Open "For the facilitator", type the participant code, start. Each session is saved on that device
(time looking at each thing, when each one sang, video events heard, every state change, whether
the view started guided and how many seconds the guide moved it) and
"Download sessions" exports them as JSON. Nothing leaves the device.

## Checks

```sh
npm test                                   # unit tests: geometry, theory, score, detection, scenes, live, shared site
node serve.mjs --http & node tools/browser-check.mjs 0 /tmp/shot.png
node tools/live-check.mjs --frames /tmp/live.png        # are the six cameras live, and do they look it?
node tools/live-browser-check.mjs /tmp/live             # the live page in Chrome (server running)
```

The live browser check opens `live.html` in Chrome against the real streams and weather and checks
that at least four of the six streams play, the weather arrives for all six, the music follows the
world clock, the players are unmuted by Start, every player is at its live edge, the first place
sings while looked at with its own sound louder than the others, and lets go when the view turns
away.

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
| `js/theory.js` | Clock (and the shared world clock), pentatonic, chords, motif variations |
| `js/score.js` | Session parts and each thing's states |
| `js/geometry.js` | Frame positions ↔ directions, attention |
| `js/explore.js` | Looking around on a screen: the guide and the smoothed hand controls |
| `js/analysis.js`, `js/detect.js` | Reading the picture and the sound; finding waves and bird calls |
| `js/log.js` | Sessions saved on the device |
| `serve.mjs` | Local HTTPS server with video ranges; `--site` serves only the shared site, for the tunnel |
| `site.mjs` | What the shared site serves: the page, the modules it imports, the media |
| `tools/share.mjs` | `npm run share`: site-mode server, Cloudflare quick tunnel, keeps the computer awake, prints the link |
| `tools/setup.mjs` | `npm run setup`: installs ffmpeg and yt-dlp if needed, then makes the videos and the nature recordings |
| `tools/prepare-videos.mjs` | Downloads and encodes the clips (macOS hardware encoder, or x264/x265 elsewhere) |
| `tools/prepare-ambience.mjs` | Downloads and encodes the nature recordings (BBC, RemArc licence; not committed) |
| `tools/prepare-samples.mjs` | Downloads and encodes the instrument samples, writes their manifest |
| `assets/samples/` | The instrument samples (CC0) and `manifest.json` |
| `tools/browser-check.mjs` | Automated check in Chrome |
| `tools/perf-check.mjs` | Several minutes in Chrome, measuring what could make it stutter |
| `vendor/` | A-Frame 1.8.0 (MIT licence) |
| `live.html`, `live.css`, `js/live.js` | The live page: six windows by longitude, the YouTube players, weather, the shared clock |
| `js/live-places.js` | The live page's score: the six places, their voices and motifs, and spare cameras |
| `js/world.js` | The sun's altitude, local time, weather words and what weather does to the music, the ring by longitude |
| `tools/live-check.mjs` | Checks with yt-dlp that the six cameras are live, and makes a sheet of frames from their live edge |
| `tools/live-browser-check.mjs` | Automated check of the live page in Chrome |
