# 360° video with gaze- and content-led music: design

Prepared 30 November 2026. Status: the interaction model and everything below it are
**owner's choices** (30 November), built as a prototype to try. Nothing here has
been tested with participants yet.

## Intent

A short break that takes a student somewhere calmer than their desk. They sit, put on headphones
(and a headset if one is available) and find themselves inside a real 360° place: a tropical beach,
a lake at sunrise, a rainforest, a snowy stream. The place's own sound is there, and a piece of music
grows out of it. The music listens to two things: **what happens in the video** (waves breaking,
birds calling, the sky warming) and **where the viewer looks**. Looking at something for a moment
lets it join the music; the viewer ends up arranging the piece without being asked to do anything.

Why this shape, from our own evidence:

- In the 19 November walk test (3 people) two of three found ambient music or environmental sound
  more restful than their own music; comments asked to be "transported somewhere even nicer like the
  rainforest", for smoother "audio blending", and for music that "surprises me but does not clash
  with my mood". See `docs/research/2026-11-19-wanderwalk-walk-test/`.
- An early review (2 November) found performing music interesting and noted listening may
  suit others. The design keeps a performing element but never requires it.
- Published evidence on music and stress recovery is mixed (Adiasto et al. 2022). We describe the
  experience as a welcome break, not as a treatment, and do not claim it reduces stress.

## Goals, non-goals, anti-goals

Goals
- Feel transported within seconds: full 360° video, the place's own sound, nothing on screen.
- Music that is always consonant, slow and smooth, yet audibly responds to the scene and the gaze.
- A viewer who never "gets" the interaction still has a good, calm experience.
- Runs from one web page on a laptop, a phone (look around by moving it) or a VR headset.
- A record of what happened (time looking at each thing, what joined the music) for evaluation.

Non-goals (for this prototype)
- Moving through the scene, multiple scenes in one session, user accounts, uploads.
- Recorded or professionally mixed music; the music is generated live so it can follow the viewer.
- Final videos: the four clips are stand-ins found online (see "Videos").

Anti-goals: it fails even if it works technically when
- it feels like a game or a task (hunting for things, scores, prompts, failure states);
- anything startles: sudden loud events, dissonance, abrupt cuts;
- the music drowns the place, or the place makes the music pointless;
- the camera moves (motion sickness defeats the purpose).

## Interaction: options considered

| Option | What the viewer experiences | Gains | Costs |
| --- | --- | --- | --- |
| A. Gentle follow | Music stays steady; looking around only tilts the mix slightly (as in the Memory Room prototype) | Most restful; nothing to learn | Most people never notice they shape the music; weak musical experience and weak "digital score" argument |
| B. Look to play | Every visible thing is an instrument; whatever you look at sounds, and holding your gaze develops its melody | Strongest agency and musical experience; closest to what the reviewers enjoyed about performing | Turns rest into a search task; constant gaze-driven change is restless; a viewer who looks at the sky "plays" the sky whether they want to or not |
| **C. Settle, then awaken (chosen)** | For the first minute the music only breathes with the place. Then things in the scene wake one at a time, each announcing itself with a faint sound from its direction. A moment of looking lets it sing a phrase; looking away lets it fade into the background, where it keeps echoing | Keeps rest first and still gives a sense of authorship; the piece that results is personal | More to design and tune; the waking order and timing become part of the composition |

**Why not B.** B was the most exciting option on paper and kept what the reviewers liked. We
rejected it because it reverses the purpose: when every glance makes a sound, attention turns to
controlling the music, and the walk-test comments asked for exactly the opposite (smoothness, no
clashes, being taken out of oneself). C keeps B's best idea, that looking can make something sing,
but only after the viewer has settled, only after a deliberate pause (just under a second of
attention), and never as something they must do. This choice should be tested: a version without gaze
(`?interactive=0`) exists for comparison.

## Videos

Criteria: fixed camera (tripod), real time (no timelapse, no cuts), monoscopic equirectangular 2:1,
at least 4K, natural sound without music or narration, and several distinct things in different
directions that can each carry a voice. Searched 30 November: Wikimedia Commons, Pixabay, Pexels and
Vecteezy had nothing that met these and was freely licensed (Commons clips were under 45 s or moving;
the one good Vecteezy clip is paid). The four stand-ins are YouTube videos, used **only for internal
demonstration** by owner's decision; they are not committed to Git and must be replaced or licensed
before anything is shown publicly. See `README.md` for sources.

| Scene | Source | What is where | Content the music follows |
| --- | --- | --- | --- |
| Beach | Seychelles, 8K, Naturescapes VR | Sea ahead, palms left and right, sun overhead, rocks on the left shore | Wave energy in the recorded sound |
| Dawn | Lake Tahoe sunrise, 8K, VR Virtual Vacation | Sunrise over the lake ahead, pier on the right, snowy rocks left, bare bush right | Warmth and brightness of the sky over the session |
| Rainforest | Mānoa Falls trail, 8K, Tranquil Earth VR | Vine wall left, valley and mountains ahead, big canopy right, clouds above, ferns below | Bird calls in the recorded sound; light |
| Winter stream | Winter forest stream, 4K, Nature Sounds Therapy | Stream ahead, low sun through trees, old trunk left, pines right, snow slope | Bird calls; the brightness of the sun area |

## Music system

All four scenes share one clock: **48 beats per minute, so two bars last 10 seconds**, one slow
breath (about six breaths a minute, the pace used in slow-breathing exercises). Chords change once per
breath and the pad swells for four seconds and falls for six. This is a design choice that invites a
slower breath; we make no claim that it changes anyone's breathing.

Layers, from the ground up:

1. **The place.** The video's own recorded sound, kept natural and always present. Most of it
   surrounds the listener; the bands that come from something visible (the surf, the stream,
   leaves, birds) are placed at that thing and stay there as the head turns. Looking at a sound's
   source brings that band forward (see iteration 2b).
2. **Bed.** A warm pad and a low drone in the scene's key, breathing with the clock. Its brightness
   follows the video: the brighter the frame (and the brighter the spot the viewer is looking at), the
   more the filter opens.
3. **Voices of things.** Each scene has five things, each with a recorded instrument and a two-bar
   motif in the scene's pentatonic scale, and each scene has its own instruments and style (see
   iteration 2). Every voice is placed in 3D at its thing's direction (HRTF), so turning your head
   moves the sound with the world. The thing you look at is louder, brighter and drier; the others
   recede. A soft accompaniment in the scene's style joins once things are awake.
4. **Events from the video.** Detected in real time from the recorded sound and the picture, then
   placed on the beat: a breaking wave sends a harp glissando from the sea; a bird call is answered by
   a short flute phrase from the trees; a warming sky brightens the harmony (in Dawn the chord ladder
   moves from minor-coloured to open major as the sun comes up).

Each thing moves through states:

| State | When | What you hear |
| --- | --- | --- |
| Asleep | Before its waking time | Nothing |
| Stirring | Woken (the score sets the order, about every 14 s after the first 30 s) | Now and then a single soft note from its direction. Things that move in the video stir more often. The moment the gaze lands on it, it answers with the opening of its motif (at most every 4 s) |
| Singing | About 0.9 s of attention while stirring or remembered | Its motif from the next beat; while attention lasts, each phrase varies and grows (more notes, a harmony line, louder) |
| Remembered | Attention moves away | It finishes its phrase, then keeps echoing sparsely and quietly, fading over about 40 s unless revisited |

At most two things sing at once. A session (default 4 minutes) has three parts: **arrive** (about
30 s: the place, then the bed; looking around already moves the place's sound), **awaken** (things
wake and can sing), **settle** (the last 35 s: nothing new wakes, voices retire, the harmony comes
home and the picture fades to dark).

Attention: the angle between the centre of view and a thing's direction. Full attention inside the
thing's own radius, none beyond 25° outside it, smoothed over about half a second. On a laptop the
centre of the view is used, with a small soft dot to show it; on a phone, where the phone points; in
a headset, where the head points (no eye tracking).

## How the score is written

Each scene file (`js/scenes.js`) is the score for that place: its key and chord ladder,
where each thing is (as a position on the 360° image), its instrument, motif, register and waking
order, and which events in the video it answers. Musical intention is written into this file;
the viewer's attention and the video's own events perform it. This is the "digital score" argument:
author → score (scene file) → interpretation (where and how long the viewer looks, what the video does
at that moment) → the audible result, different every time but always within the composed material.

## Evaluation hooks

- Session log per participant (saved on the device, downloadable): scene, mode, length, attention
  time per thing, which things sang and when, number of video events answered.
- `?interactive=0`: the same music and video, but things sing in a fixed order regardless of gaze.
  This is the comparison condition for "does following the gaze add anything?".
- `?debug=1`: shows the things' positions and live values, for tuning and for explaining the system.

## Constraints and risks

- Video size: 4K H.264 for laptops and headsets, 2K for phones; iPhones may struggle with 4K in the
  browser. Videos and posters stay out of Git (copyright).
- Audio analysis needs the video's sound to pass through the Web Audio graph; if a browser refuses,
  the video's sound plays directly and the sound-based events are skipped.
- Not yet tried on a headset or phone. Lab headset still to be requested.
- Copyright: internal demonstration only. Before any public showing, use
  licensed footage or our own.

## Iteration 2: after the owner's first listen (30 November)

The owner tried the first build and reported three problems. Each change below answers one of them;
the browser check now measures the first two.

| What the owner noticed (paraphrased from Chinese) | Why it happened | What changed |
| --- | --- | --- |
| Hard to tell that the music is responding to what they do | For the first 50 s gaze changed only the pad's brightness. A thing sang only after 1.2 s of attention and then waited for the next beat; nothing confirmed the glance itself. Voices barely changed when looked at. | From the first second, looking at the sea, canopy or stream brings that part of the place's sound forward from its direction. A woken thing answers within about 0.3 s of the gaze landing on it, and sings after 0.9 s. The attended voice is clearly closer (up to about +8 dB, brighter, less reverb) and the others recede. Arrive is 30 s and things wake every 14 s. A faint light gathers on a thing while it listens and pulses while it sings (`?glow=0` turns it off). Measured: answer 0.2–0.3 s, singing 1.2 s after the gaze lands. |
| Use the left and right channels: sound should move naturally with the view | The place's sound was ordinary stereo fixed to the head, so turning changed nothing. | Its left and right channels now play from fixed directions in the scene (equal-power panning, so the movement is clear at all frequencies); a little of the original stereo stays fixed to the head for envelopment. Voices are placed with HRTF. Measured: turning 90° right makes the output 6–7 dB louder on the left in three scenes (3 dB in the quiet Dawn recording), with front-facing balance within 0.5 dB. |
| The timbres repeat and the scenes' styles are too alike | All four scenes used the same eight synthesised instruments. | Recorded instruments from two public-domain (CC0) libraries, VSCO 2 Community Edition and the Versilian Community Sample Library, with a different palette and style per place: an island lullaby (folk harp, vibraphone, kalimba, ocarina, marimba, swung strumstick and shaker), an orchestral hymn (string section, horn, harp, pizzicato cello, glockenspiel, flute), wood and air in the rainforest (bowed vibraphone, recorder, hand chimes, balafon, mbira, slit drum) and quiet piano in the snow (piano, glockenspiel, bowed psaltery, cello, clarinet). Synthesis remains only as a stand-in while samples load. |

Trade-off accepted: placing the place's channels 40° either side of the front makes its stereo
image a little narrower when facing forward, in exchange for a clear movement when turning (at 68°
the two channels folded together and turning changed the balance by only 2–3 dB).

Still not done: nobody but the owner has listened; no headset or phone check; the mix levels were
set by measurement, not by ear.

## Iteration 2b: left and right were wrong (30 November)

The owner reported that the left–right mapping felt reversed. Measurements in Chrome and WebKit
showed the head-turn maths was right (turning right put the front of the scene in the left ear, and
every voice came from its own side). The cause was a wrong assumption about the recordings: the
Beach and Winter tracks are mono (their channels correlate at +1.00), Dawn's channels are
uncorrelated, and only the Rainforest is partly stereo. Fixing the two channels 40° either side of
the front therefore turned the *whole* place into one source in front: looking right at the palms
swung everything, the palms' own rustle included, into the left ear, and the soundscape lurched
against every turn.

Fix: most of the place's sound now surrounds the listener unplaced. Only bands of it that come
from something visible are placed at that thing, always (not only when looked at): surf at the
sea, lapping at the water, the stream, leaves and birds in the palms, canopy and branches.
Low bands use equal-power panning so their side is clear; higher bands use HRTF. Looking at a
source still brings it forward. This replaces the 40° loudspeakers and the trade-off described in
iteration 2.

Measured after the fix (Chrome): above 3 kHz, where leaves, birds and spray sit, turning 90° right
changes the left–right balance by 2 dB or less (it was 6–7 dB for everything before); each placed
source is centred when faced and in the left ear when on the left. The whole output still leans
about 5 dB towards the surf on the beach, because the surf really is in front and dominates; in
the other scenes it moves by about 1 dB.

## Iteration 3: levels, nature sound, music and picture (30 November)

The owner asked for six things after iteration 2b. What changed, and why:

| Request (paraphrased from Chinese) | Change |
| --- | --- |
| Let others open it in their own browsers | A temporary link was opened from the owner's computer and later closed at the owner's request. It can be run locally from the README; the videos and nature recordings are downloaded by scripts, never committed |
| Selectable, adjustable natural ambience | Eight BBC Natural History Unit recordings (waves, rainforest, light rain, mountain stream, breeze, dawn chorus, night crickets, lake shore), loudness-matched and looped without a seam; each place has a default mix; sliders on the start screen and a Sounds button during the session. Only switched-on recordings are loaded (browsers allow few media streams at once; with all eight loading, some never started) |
| Stress levels by music, sound effects and interaction complexity (not the video) | Three levels chosen at the start ("How do you feel right now?"); see the table in the README. Rationale: the iso principle (meet the listener's state first); the most stressed level asks least and is slowest, simplest and most nature-led |
| The natural ambience sounds poor | Two causes: the YouTube tracks are 128 kbit/s and partly mono, and iteration 2b placed band-passed copies of the same sound on top of the full sound, which causes comb filtering (hollow, phasing, worse when turning). Now the default sound is the BBC recordings at 256 kbit/s AAC, and the placed band is split off with a Linkwitz–Riley crossover so nothing is doubled; the video's own sound is off by default |
| The ambient music lacks musicality, atmosphere and timbre: learn from popular nature-ambient music and redo it | Studied Eno (Music for Airports: single-note loops of incommensurate lengths; Thursday Afternoon: sine/DX7 tones over a drone), Yoshimura (Green: DX7 bells with field recordings at natural, irregular intervals) and Marconi Union (Weightless: tempo easing from about 60 to 50 bpm, no repeating melody). Rebuilt the bed (chorused saw pad, open voicings, slower harmony), added Eno-style loops placed around the listener, FM-bell/piano fragments with rubato, a long dark reverb and a wavering tape echo, and a tempo that eases down through the session |
| The picture is poor: improve it to the best possible | Was 4K at 16 Mbit/s, shown through A-Frame's default 1920-pixel canvas limit. Now 8K sources where they exist; 5.7K HEVC at 45 Mbit/s for computers that decode HEVC, 4K H.264 at 35 Mbit/s otherwise, 2K at 10 Mbit/s for phones; the canvas renders at the screen's full resolution and the sphere has finer geometry. 8K itself is not used: decoding and uploading 8K frames to WebGL every frame is beyond most laptops and all phones, and Winter's source is only 4K |

Sources consulted for the music (30 November 2026): reverbmachine.com deconstructions of Music for
Airports, Discreet Music and Thursday Afternoon; Wikipedia and Light in the Attic on Yoshimura's
Green; press coverage of Weightless (Mindlab study; its claims are contested and not relied on).

## Iteration 4: ten places (2 December)

**Decision (2 December 2026):** YouTube 360° videos may be used
directly for the presentation, with their sources credited. This supersedes the "internal
demonstration only" restriction above. The files still stay out of Git because of their
size; `tools/prepare-videos.sh` (since 3 December `npm run setup`) downloads them.

Six places were added after screening 17 more candidates (rejected: two that move, a timelapse
aurora, a campfire that is mostly black, a river with parked campers, a dark creek, and a temple
garden with tourists walking past the camera):

| Place | Source | Palette and style |
| --- | --- | --- |
| Jungle waterfall | Naturescapes VR (8K) | Sparkle and flow: harp, hand chimes, violas, flute, mbira |
| Mountain lake in snow | Naturescapes VR (8K) | Still, in D minor (minor pentatonic): grand piano, tubular bells, solo violin, cello, glockenspiel |
| Autumn forest | 360 VR Explore (8K) | Pastoral: oboe, marimba, strumstick, pizzicato cello, clarinet, a fingerpicked figure |
| Desert at dusk | Tranquil Earth VR (4K) | Western: harmonica, muted trumpet, bowed vibraphone, plucked psaltery, kalimba |
| Rocky coast | Tranquil Earth VR (8K) | Sunlit swell: folk harp, horn, violas, glockenspiel, kalimba |
| Japanese garden | TMSOFT (4K) | Zen, in the Japanese yo scale with chords that have no thirds: đàn tranh, tubular bells, flute, bowed psaltery, balafon |

Seven instruments were added from the same CC0 libraries for them (grand piano, đàn tranh, tubular
bells, harmonica, oboe, solo violin, muted trumpet), and a scene may now name its own five-note
scale. No two places share more than two of their five lead instruments.

Picture: in Chrome on the owner's computer (Apple M4 Max) the 5.7K HEVC file played at 60 rendered
frames per second with no dropped video frames, at the screen's full Retina resolution. Two 4K/2K
files of the Beach came out broken because an interrupted encode overlapped a new one; the
preparation script now checks that every file decodes and skips places that are already made.

## Iteration 5: looking around, and smoothness (2 December)

**Owner's feedback (paraphrased):** after long use, or after switching on nature sounds, the
picture and sound stuttered, sometimes badly enough to break immersion. Dragging the mouse to look
did not feel immersive. The owner suggested a camera that drifts slowly on its own to lead the
exploration, on by default for the most stressed level, and asked about two alternatives: the view
following the mouse (likely too sensitive, and the Sounds button could not be clicked) and W A S D.

### Looking around

| Option | Verdict |
| --- | --- |
| **Guide (chosen, default for "Very stressed")** | The view drifts slowly round the place (3.2°/s), slows evenly into each thing that has woken, stays while it sings (about 14 s, swaying by 2°), then moves on. A guided session opens on a slow tour timed to reach the first thing as it wakes. Any hand on the controls takes over at once; after 9 s of rest the guide carries on. Since the music follows the view, the guide also plays the piece: every woken thing gets to sing, in every place (unit-tested). |
| **Edge glide (chosen, replaces "follow the mouse")** | Keeps the owner's idea without its two problems: the middle 60% of the screen does nothing, and the pointer turns the view only when it rests near the left or right edge, slowly (up to 22°/s, easing in). The strip with the buttons never turns the view. |
| **Smoothed drag, two-finger swipe, arrow keys and W A S D (chosen)** | All eased, so the picture glides instead of following every twitch of the hand; a drag glides briefly after letting go. |
| Walking with W A S D | Not possible: a 360° video is filmed from one spot, so the keys can only turn. |
| Pointer lock (game-style mouse look) | Rejected: hides the pointer, so the Sounds button would need a key; feels like a game. |
| Head tracking with the webcam | Rejected: asks for the camera, and its processing competes with smooth video. |

The guide follows the 360° video literature's "auto-pilot" idea (Lin et al., *Tell Me Where to
Look*, CHI 2017, compared an auto-pilot with visual guides for focus in 360° video) but adds what
this project needs: it drifts at a pace meant to calm rather than to show events, and it hands
control back the moment the viewer wants it. Whether stressed viewers prefer being guided is a
question for the user study; the log now records whether a session started guided and how many
seconds the guide moved the view.

### Smoothness

Measured with `tools/perf-check.mjs` (Chrome, Beach at 5.7K, Apple M4 Max), looking for anything
that builds up over a long session or appears when nature sounds are added. No leak: the Web Audio
nodes alive stayed between 60 and 180 and JavaScript memory between 14 and 24 MB over six minutes.
What was found and changed:

| Cause | Effect | Change |
| --- | --- | --- |
| Nature recordings streamed from the server, one connection each | With four or five on, Chrome's limit of six connections per server starved the video, which stalled ("waiting") | Each recording is downloaded whole once (6–13 MB, compressed) and played from memory; on a computer all of them are fetched quietly in the background once a session runs |
| The picture was read back at full size five times a second for brightness and movement | About 10 ms of the page's main thread each time at 5.7K | Shrunk on the graphics card first, then read back at 64 × 32: 2.7 ms |
| The listener's direction was automated at every frame | The browser then works out every panner's direction for every sample (a dozen HRTF panners, 120 frames a second) | Plain values, skipped when the view has hardly moved |
| A video encode running on the same computer during testing | Everything stutters: the encoder and the player share the media engine and the processor | Not a fault of the page: close heavy work before a session (said in the README) |

After the changes, with six nature recordings playing: 120 frames per second, the slowest frame
11 ms, no video frames dropped, no stalls, and no gap between audio render calls longer than
20 ms, for the whole run except the first second (the picture appearing behind the fade from
black, and the measuring probe itself starting).

## Iteration 6: live cameras, the world right now (2 December)

**Owner's idea (paraphrased from Chinese):** many websites show live cameras; could the prototype
pick some, so that the viewer feels in step with the world at this moment, with music to interact
with? Built as a second page, `live.html`, beside the recorded places, not in place of
them: the 360° direction is unchanged. Owner's choice, 2 December 2026. Nobody but the
developer's automated checks has tried it yet.

What "in step with the world" asks of the page, and how it answers:

- **The picture is visibly now.** Each window shows the place's local time to the second, its
  time of day and weather, and a live dot; players that start behind their live edge are moved up.
- **"Now" is different around the world.** The windows stand by longitude, east to the right, so
  day and night are laid out around the viewer. At 11:10 UTC on 2 December: Norway in a winter
  noon twilight and Namibia at midday in front, the Philippines and New Zealand in the night behind
  to the right, Iowa before dawn and Patagonia in the morning to the left.
- **Other people share it.** The music's clock is the world clock (phrases numbered from 1 January
  1970, UTC), so anyone listening now hears the same chord. This holds as far as computers' clocks
  agree, normally to a fraction of a second; whether a listener notices or cares is untested.

### Options considered: getting the streams

| Option | Gains | Costs |
| --- | --- | --- |
| **A. YouTube's own player, embedded (chosen)** | Embedding is what YouTube offers; works from any web page; built in a day | The page cannot read the picture or the sound: nothing on camera can make music, the stream's sound cannot be placed in 3D (volume only), and no headset (an embedded player cannot be drawn in WebXR) |
| B. Relay through this computer: yt-dlp finds each stream's address and `serve.mjs` passes it on from the page's own address | The streams become ordinary video: movement and sound events could make music as in the recorded places, sound placed in 3D, works in a headset | Goes around YouTube's player, a step beyond the decision about credited YouTube videos; runs only on the demonstration computer; breaks whenever YouTube changes before yt-dlp catches up |

Checked before choosing (10:42 UTC): yt-dlp and ffmpeg took a frame and eight seconds of sound from
the Tembe Elephant Park stream (an elephant at the waterhole; natural sound averaging −40 dB), so B
works technically; YouTube's stream addresses carry no permission for other sites to read them,
which is why B needs the relay. **B is deferred, not rejected:** it is the next step if
the headset is wanted, or music that answers what happens on camera.

Other sources looked at: Windy's free webcam API gives only small still images whose addresses
expire after ten minutes and must each link back to Windy; EarthCam and SkylineWebcams offer
embedding only. Nature cameras on YouTube (explore.org, a non-profit, and similar) fit best: fixed
cameras, natural sound, many places, embedding allowed.

### Choosing the cameras

23 streams were screened on 2 December: live, embeddable, six seconds of sound measured, a frame
looked at, the description searched for music. Left out: two that add music (the Homosassa manatee
cam credits a composer; a Lake Kawaguchiko Fuji cam), silent streams where a sounding one covered
the same longitudes (Kilpisjärvi and Reykjavík aurora, Fumotoppara Fuji), a road camera with people
and traffic (Hehuanshan, Taiwan) and an aquarium. A first choice, Brooks Falls in Alaska, was
dropped after its live edge showed bears fishing in summer daylight at 02:00 local time in December:
explore.org was showing recorded highlights (marked HIGHLIGHT) while the stream stayed "live". Any
channel may do this when its camera is down, so `tools/live-check.mjs --frames` makes a sheet of
live-edge frames labelled with each place's local time and time of day, to look at before a session.
Two players (Norway, New Zealand) started an hour behind their live edge; the page now moves them up.
The temperature shown first disagreed with the Norwegian camera's own weather overlay (1 °C against
6 °C) because the weather service placed the camera at 616 m; each place now gives its camera's
elevation, and the two agree (5.5 °C).

### The music

The same engine, with three changes for the live page. The tempo holds at 48 bpm, because a shared
beat cannot slow down across one listener's session as the recorded places do (iteration 3); the
chord changes every two breaths at every stress level, so all levels share the harmony, which the
most stressed level voices as open fifths; and a place's instrument, register and density follow
the sun where it is (night voices are lower, softer and sparser). Rain or snow at a place sends a
few falling notes from its window; wind makes a waiting place call more often. Each place's own
live sound murmurs at a tenth of its level until looked at. Eno-style loops on tubular bells and an
FM bell run on their own periods underneath, as in the recorded places.

### Checked (2 December)

- Unit tests: the sun's altitude (equator at the equinox, London at midsummer, polar night at
  Tromsø), local times, weather words and effects, the ring (longitude order kept, neighbours at
  least 51° apart), the world clock (two listeners who start at different moments hear the same
  chord at the same wall-clock time), and a whole simulated session at each stress level (tempo
  holds at 48 bpm, the woken places sing and the others stay asleep, every breath plays the shared
  chord).
- In Chrome against the real streams (`tools/live-browser-check.mjs`, 11:12 UTC): five of six
  streams playing within 45 s (the sixth was moving to its live edge), weather for all six, players
  unmuted by Start, every playing stream at its live edge, the first place sang when looked at with
  its own sound at full and the others at a tenth, and let go when the view turned away.
- A fault found by looking at screenshots: the "camera offline" cover was always showing and
  darkened every window. Fixed.

### Risks and open questions

- Live can disappoint: a waterhole with nothing at it, infrared at night, the Philippine nest black
  after dark, a stream that ends mid-session. The window says so and its music carries on.
- At a UK daytime showing, Europe and Africa are in daylight, the Americas before dawn, Asia and the
  Pacific at night. That is the point of the design, but the cameras should be rechecked at the
  actual time of the showing.
- Six streams at once need a steady connection; not measured on the network it will be shown on.
- Does the shared chord mean anything to a listener? A simple test: two laptops side by side.
- Still a screen experience: no headset until option B.
