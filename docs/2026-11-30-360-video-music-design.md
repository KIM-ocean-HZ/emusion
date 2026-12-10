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

## Iteration 7: after the user test (7 December)

**Feedback from the user test (reported by the owner on 7 December 2026; the session's date,
number of participants and who they were are still to be added to the evaluation record):**

1. Everyone wanted to explore the place, and a single fixed video cannot be explored. The owner
   proposed chaining several videos of one place, as street-level maps do: click a spot to move on.
2. The music's response to the listener is too weak. Several participants felt they "seemed to be
   controlling the music, but not clearly". They liked the music itself. A reviewer warned about
   the balance: too much interaction loses the restful form.
3. The nature-sound panel offers sounds that do not belong to the place (night crickets on a
   beach at noon). Each place should offer its own elements (rainforest: water, wind, leaves,
   insects, birds; beach: waves, wind, voices, seabirds).
4. A reviewer suggested more to explore visually on the video; if walking is impossible, layer
   video on video and tie the layers to the music.
5. The owner's own idea: spatial ASMR. Pressing and holding on a thing makes its own close-up
   sound (a root: scraping wood; leaves: rustling). Sound quality decides whether it is worth doing.
6. "Guide me" moves too fast and is tiring to watch. It should present a story-like, "model
   answer" version of the music; it still sounds random and not restful.
7. The page needs a much clearer opening instruction.

**Owner's decisions, 7 December 2026**: build 7, 2, 6 and 3
and the two visual layers that need no new footage; build one walkable place completely (point 1);
build spatial ASMR too, on its own branch, as the owner's experiment. For ASMR: no sounds that
jump suddenly in loudness (a stone dropped in water was the example), and classic ASMR sounds may
be used as well as nature recordings, mapped onto things in the place by what they sound like.

### What the code showed

Two complaints had measurable causes.

*The guide.* Simulating a 4-minute guided session in all ten places:

| | Very stressed (guide on by default) | A bit tense |
| --- | --- | --- |
| View moving (over 0.5°/s) | 90% of the session | 86% |
| Turned in total | 554° (one and a half turns) | 503° |
| Stops at things | 2.7 | 3.9 |
| Longest still stretch | 9 s | 10 s |
| Awaken part with nothing singing | 60% | 37% |

So it tires because the picture almost never rests, and it sounds random because the guide only
carried the view to things that then went through the same chance-driven mechanism.

*The sense of control.* (a) At "A bit tense" the first thing wakes at 30 s and the rest 16 s apart;
a thing that has not woken ignores the listener, so the first half-minute teaches that looking does
nothing. (b) A thing answers only when the centre of the view rests within its radius (8–20°) for
0.9 s; on a laptop people look with their eyes and point with the mouse. (c) Loops, fragments and
answers to waves and birds play by themselves, so the listener cannot tell which sounds they
caused. (d) The only visible feedback is a light of at most about 0.3 opacity.

### Design

**Agency on demand (point 2).** The more deliberately the listener acts, the stronger the answer;
doing nothing leaves the composed music running. This is the answer to the reviewer's caution.

| The listener | What answers |
| --- | --- |
| Points (mouse pointer on a computer; the view's centre on a phone or in a headset) | At once, not on the next beat: a soft tone from the thing, a clear halo, and a thin ring that fills in the 0.9 s before it sings. A sleeping thing answers too, faintly. While something sings for the listener the self-running layers step back, so cause and effect can be heard. |
| Presses and holds on a thing | Plays it: notes of the current chord's five-note scale (no wrong notes), higher or lower with the pointer, a sweep makes an arpeggio. On release the thing carries on with those notes in its own rhythm. |
| Rests | After about ten seconds the music is back on its composed course. |

A pointer that has not moved for half a minute, or is steering the view (dragging, or gliding at
the screen's edge), does not count: the centre of the view does. "Very stressed" keeps only the
faintest pointing answer. Reference: Eno and Chilvers's Bloom, which can be played or left to play
itself.

**A first minute that teaches (point 7).** The 30-second arrive part, in which nothing answered,
becomes three steps done by doing, shown once (then remembered on the device), skippable:
"Press and drag to look around"; the first thing wakes early with a breathing ring, "Rest the
pointer on the light", it answers and sings, "It heard you"; "Move away and it drifts back. There
is nothing you have to do." The start screen keeps the place, the feeling and Start; everything
else moves under "More settings".

**The guide as the model performance (point 6).** Camera: compositions and rests instead of a
constant turn. A handful of held views, each still for 20–30 s with only a very slow push-in; a
slow pan (2°/s at most) to a neighbour, and for anything further a dip to dark while the view
turns unseen. Music: one written arrangement per place and level (solo, answer, duet, a fullest
point about two-thirds through, thinning, home), driven by the score instead of by dwell, with a
fixed seed, so it is the same every time. Guide = hear the model performance; looking yourself =
perform your own from the same material.

**Each place's own sounds (point 3).** A scene lists five or six elements with default levels,
grouped as water, air, living things and people; the panel shows only those. Elements that come
from something visible are placed there. Recordings stay BBC Sound Effects (RemArc licence,
downloaded by script, never committed); several were recorded at the places themselves (fairy and
sooty terns and Seychelles fodies in the Seychelles; sea lions in Baja California).

**See the music (point 4, first two layers).** (1) Looking wakes colour: the picture opens
slightly muted; colour returns where the listener points and around whatever sings, and the whole
place warms as more of it has sung. A shader on the video sphere, no new footage. (2) Notes are
light: every note a thing plays rises from it as a mote, higher for higher pitches, and a phrase
leaves a contour that fades over a few seconds: the score written in the place. Scaled by stress
level and switched off with `?layers=0` for comparison. Later layers (video over video for living
things; a depth map per place for ripples of light, occlusion and leaning in) are not built yet.

**A place to walk through (point 1).** Footage exists: scanning 43 candidate videos by their
thumbnail sheets found single videos with many tripod positions in one place (Silver Falls, Oregon:
23; Multnomah Falls: 21; South Urals: 13; Twin Falls: 12; all by 360 VR Explore, whose footage is
all rights reserved and used, like the other clips, for the presentation with credit). Free
generated video cannot do this (panoramic stills only; open video models reach about 2K for a few
seconds). The pilot is one place of three or four nodes. A soft light marks the path; choosing it
pushes in and dissolves to the next position. Walking on advances the piece: each node is a
section of the music, the trail is the score's time axis, and the guide walks the whole of it.

**Spatial ASMR (point 5, branch `asmr-experiment`, the owner's experiment).** Press and hold
without moving for about 0.3 s to touch; then moving strokes the surface while the view stays
still. Sound follows the hand: recordings cut into strokes, triggered by distance moved, level by
speed, close and dry at the pointer's direction. The melody steps back while touching (Barratt,
Spence and Davis 2017 report that background music weakens ASMR for many, and that low, detailed
sounds work best). Off by default, since only some people respond (Poerio et al. 2018).

### Sources found (7 December)

| For | Source | Licence | Checked |
| --- | --- | --- | --- |
| Place elements | BBC Sound Effects | RemArc: personal, educational, research | chosen by description; not auditioned |
| Touch: leaves, bamboo, bark, wood, stone, snow, water | Sonniss GDC bundles (libraries by Articulated Sounds, Sonocaine, Soundrangers, West Wolf, Tatak, Varazuvi, A. Fokshtein, Bluezone) | Free for personal and commercial projects, no attribution; raw files may not be passed on; no AI training (licence 2.0, 27 August 2026) | 24-bit, 96 kHz or more; noise floor −62 to −101 dBFS; no clipping; measured on copies from a third-party mirror, so files for the build must come from Sonniss |
| Touch: bark | Freesound, JW_Audio, "Fingers scratching tree bark" (two recordings, contact microphone) | CC0 | not measured (download needs an account) |

| Touch: classic ASMR sounds (a cardboard box rubbed and scratched; kidney beans stirred and poured) | freetousesounds.com (Marcel Gnauk), uploaded by their maker to archive.org, recorded with binaural microphones | CC BY-SA 3.0 | 24-bit, 96 kHz; the steady stretches were found by measurement; not auditioned |

The owner auditioned fourteen of these on 7 December and ruled out the ones with sudden loud
moments.

### Built and measured (7 December)

Where what was built differs from the design above, and what was measured.

- **Pointing and playing (2).** As designed. A press becomes a touch after 0.3 s without moving;
  the hand then plays the thing's own five-note scale, one step for each third of the thing's
  radius. While something sings for the listener the self-running layers drop to half.
- **The first minute (7).** Five steps, not three: playing by hand is taught last, after letting
  go. The start screen shows the place, the feeling and Start in one view; with an eleventh place
  the cards were narrowed to keep it so.
- **The guide (6).** Views are held until the arrangement brings the next voice, not for a fixed
  time. Over the ten places (four minutes) the picture is still for 84–87% of the session, turns
  about 40° in view in all, at 2.1° a second at most, with one to four dips.
- **Each place's own sounds (3).** Four to six sounds for each place from a catalogue of 37
  recordings. Recordings with sudden calls or voices are evened out by a gentle compressor after
  loudness matching; the tool reports each file's loudest moment against its average.
- **See the music (4).** At the middle level the picture opens with 73% of its own colour where
  nothing has sung (measured by drawing one video frame with and without the layer) and has all
  of it around a thing that sings. The most stressed level gets half the effect and no motes.
- **A place to walk through (1).** Three spots of Silver Falls, not four: of the video's 23
  fixed-camera stretches, only these had nobody walking past the camera, and they follow one
  another along the trail. It is a public trail all the same: on the first stretch a few visitors
  stand beside the falls, small and far off, throughout (a first screening on small pictures had
  missed them; the second stretch was cut again to begin after two walkers had left it). Only the
  video's 8K format is a panorama. The person filming stands under the camera in all three, so
  the lowest 17–22% of the frame is veiled by a soft dark patch. A walk takes 1.9 s at 2K and at
  5.7K. The guide shares the awaken part along the trail, never staying under 45 s (so three
  minutes go two spots), and plays a few written sections at each spot, mostly on things that fit
  in one picture: over four minutes the picture is still for 94% of what is seen and turns 19° in
  view, with two walks and two or three dips. Not built: a pan to the path before the guide walks
  on; the walk is a cut through dark from wherever the view rests.

- **Spatial ASMR (5), on the experiment's branch.** Built as "Touch things", off unless switched on
  (`js/feel.js`; the README says how it behaves). Three things differ from the design above. The
  recordings are not cut into strokes set off by the distance the hand moves: each is one steady
  loop whose loudness and brightness follow the hand's speed, which is simpler and cannot produce
  a sudden sound, at the cost that a performed recording keeps its own rhythm. The sound is not a
  point at the pointer's direction: it keeps the recording's own stereo width and moves between
  the ears with the hand, which suits recordings made close to two microphones. And, as the owner
  asked, classic ASMR sounds stand in for some materials: a cardboard box for bark, beans for
  stones and sand. The owner's rule that nothing may suddenly be loud became a measured one in
  `tools/prepare-touch.mjs`: the steadiest stretch of each recording is kept, softened and
  levelled, and a file is left out if its loudest 50 ms stands more than 9 dB above its own level
  or its level rises more than 16 dB from one window to the next. The nine files used measure
  2.2–7.3 dB and 2.8–14.9 dB. The guide touches each thing once, a little into the first section
  it sings in, and not the same recording twice running. 50 of the 59 things can be touched.
  The natural recordings on the computer this was built on are partial copies from a third-party
  mirror of the Sonniss bundles, taken to measure them: they must be replaced by Sonniss's own
  downloads before the experiment is shown.

- **After the owner's first try of it (8 December).** Three things were changed and one version
  added; the README has the detail. *What can be pressed is shown.* Nothing in the picture had
  said so. Each thing now carries a small mark for what it answers to (touched, stroked, played,
  or only sung to); the pointer becomes that mark's drawing over it, and a hand elsewhere; a ring
  closes round the pointer while a press becomes a touch; and a surface that is held answers with
  a soft breath of its sound and asks for the stroke (`js/marks.js`). *The music is no longer
  turned down for a touch.* The design had the melody step back (Barratt, Spence and Davis 2017),
  and it did, to about a quarter. The owner found the touch drowned all the same and ruled that
  the music may not be weakened. Measured, an ordinary stroke sat about 10 dB under the music and
  the place together, so the touch was raised by 14 dB instead, under a ceiling of its own. The
  step-back lost because the fault was in the touch's level, not in the music's: stepping back
  had hidden only part of it, at the music's cost. *A second set of recordings*, a classic ASMR
  sound for every material, can be chosen against the first. It was put together by measurement
  from the four voice-free recordings that could be fetched under an open licence, half of it
  from one cardboard box: a first cut for the owner's ear, not a finished set.

**Not checked.** No participant has tried any of this. Nobody has listened to the touch
recordings as prepared, and the classic ones were chosen by measurement alone. The recordings were chosen from their
descriptions and measured, not auditioned. Nothing was tried on a phone or in a headset, where
the look that walks on is untested. Whether the dips to dark feel restful, and whether the muted
opening reads as intended or merely as a duller picture, are questions for the next test.

### Status

| Part | State on 7 December |
| --- | --- |
| Pointing answers, halo and ring, press-and-hold to play (2) | built; unit tests, `tools/hand-check.mjs` |
| First-minute tutorial, simpler start screen (7) | built; unit tests, `tools/first-minute-check.mjs` |
| Guide: compositions, written arrangement (6) | built; unit tests over all ten places, `tools/guide-check.mjs` |
| Each place's own sounds (3) | built; unit tests, `tools/browser-check.mjs`; recordings not auditioned |
| Looking wakes colour; notes are light (4) | built; unit tests, `tools/layers-check.mjs`; the later layers are not built |
| One walkable place (1) | built: three spots; unit tests, `tools/walk-check.mjs`; desktop Chrome only |
| Spatial ASMR (5) | the owner's experiment, built on its own branch (`asmr-experiment`); unit tests, `tools/touch-check.mjs`; nobody has listened. Since 10 December also an add-on layer of the room (Up close, below) |

## After an acceptance review (9 December)

A review of the experiment's branch as it stood after the owner's first try (8 December) ran the unit tests
and the browser checks and used the page as a listener would, in desktop Chrome and an emulated
phone. Each of its three findings for before the next trial was reproduced and fixed:

- *The switch did not decide.* Opened with `?feel=classic`, a listener who chose the other set and
  switched touching off was shown it off, yet touched things with the classic set, and the log
  said so. Where the recordings were missing, a switch could be ticked that did nothing (the
  labels' display rule overrode their hidden attribute). Now what the listener last chose is what
  is played and logged; a link only sets where the choice starts; without recordings the switch
  is shown off and says why.
- *Nothing on the screen could stop it.* During a session only Guide and Sounds were on the
  screen: ending early needed the E key, and the touch could be neither softened nor stopped. The
  room now has End in a corner on every device (a second press confirms it; this is on the room's
  branch too), and the Sounds panel begins with the touch: a slider, and a switch that turns
  touching off without changing the music.
- *A touch could be dragged anywhere.* A press on the sea (12° in radius) dragged 38° up into the
  sky still touched the sea, louder as it moved. A touch is now heard only while the hand is on
  the thing: up to 3° past its edge, then fading over 5°, and back on returning.

All three lived in the page's wiring (`js/app.js`, `style.css`), which no unit test reaches, on
paths the browser checks did not take; each is now checked (`tools/touch-check.mjs`,
`tools/controls-check.mjs`). The review also found the level preselected and, on a phone, below
the eleven places, so that a session started without choosing one looked like an answer: the log
now says whether it was chosen (`levelChosen`).

**Proposed, not decided.** The review proposed making the waterfall trail the experience: a first
screen that offers it, a walk that carries a listener who does nothing through a whole piece, and
the touch offered once, at the mouth of the cavern, as a layer to join and leave. That changes the
room, not the experiment, and its direction is the owner's to decide. For the sound it proposed
concentrating on two materials that are told apart at once, water (heard under a still hand) and
dry leaves (each stroke answered by a sound of its own, which a steady loop cannot do), and
comparing the two sets on materials whose recordings differ between them, not on bark, stones or
sand.

**Not checked.** The fixes were checked in desktop Chrome and an emulated phone only. The margin
at a thing's edge and the confirmation on End have not been tried by anyone.

## Up close joins the room, and a quieter picture (10 December)

**Owner's choices, 10 December 2026**, in answer to the
review of 9 December:

1. The room's own branch may carry the spatial ASMR, as an add-on layer that is off unless
   switched on, provided the layer itself is good; his experiment goes on unchanged on its own
   branch (`asmr-experiment`), which is not touched.
2. Hearing a whole piece without doing anything is the guide's work, and the guide is fully
   automatic, walks included. Without the guide the listener is not prompted to walk.
3. How the listener feels is asked first on the start screen.
4. Pressing and holding to hear a thing up close is work. He wants to feel served, not to serve
   himself, and would like a sway of the view to set it off; dry leaves should still answer each
   stroke with a sound of their own.
5. Rings closing and opening on singing things, shown over the scenery all the time, spoil being
   in the place; something more intuitive was asked for.

### Options considered: how a thing comes close

| | What the listener does | For | Against |
| --- | --- | --- | --- |
| A. Press, hold and stroke (the experiment) | presses a thing for 0.3 s, then moves the hand across it | the most control; the hand sets the loudness and the side | work, which the owner felt; a still hand on a surface is silent; nothing to press in a headset |
| B. A sway sets it off | turns the view (or the pointer) left and right over a thing | the lightest act; a sway carries a sound from ear to ear by itself | still the listener's own work; on a laptop a sway means dragging; turning to look elsewhere would set things off by accident |
| **C. Served** (chosen) | nothing: rests the eyes on a thing for 2.5 s and it comes close; may sway to be answered | nothing to do, so it reaches the very stressed listener too; a glance does not set it off; the sway of B is kept as the answer | the listener does not choose the moment; how long to rest and how often a thing returns (2.5 s, 30 s) are guesses |

C keeps the sway of B as what the listener may add, and the slow hand of A as what every close
thing now does by itself, as the guide's touches already did.

### Options considered: what the picture shows

- *Rings and marks on every thing*, as built on 8 December, so that what can be pressed is always
  visible: lost, because signs on the scenery all the time are what spoiled it.
- *Nothing at all*, sound only: the most immersive, but nothing would show that pointing matters,
  and a press to play would never be found.
- *Chosen:* light where something happens (a thing looked at gathers light as it comes to sing;
  it glows clearly while it sings and is looked at, faintly when not; nothing on things nobody
  looks at), the colour and the motes that were already there, and a mark only where the listener
  looks, until they have done once what it says. The key to the marks went with them.

### Built and checked (10 December)

- **Up close in the room.** Resting the eyes (on a computer, the pointer) on a thing with a sound
  of its own for 2.5 s brings it close: its close-up recording near the ears, crossing slowly from
  one ear to the other for 7 s. The same thing returns at most every 30 s, two things at least
  4 s apart. A sway across it makes it louder and brighter, never above full; on a phone the sound
  stays where the thing is, so a sway of the view carries it from ear to ear (measured in an
  emulated phone: pan from -0.27 to 0.22, loudness 0.72 to 1.00 of full). Dry leaves have no
  steady sound: each crossing of the slow hand and each pass of a sway (2.5° one way, then every
  12°) sets off a rustle, a short stretch of their recording that swells in over 0.09 s and dies
  away, never two within 0.25 s. Looking away lets it go and after 1.5 s ends it. A press plays
  notes, as it does without Up close. The music is never turned down for any of it.
- **The start screen** asks how the listener feels, then offers Up close, then the places; on a
  390 × 844 phone all three begin on the first screen.
- **The picture**: light only, no rings; marks only under the pointer or in the middle of the
  view, until learned; no prompt to walk without the guide.
- Checked by unit tests (306) and in desktop Chrome and an emulated phone
  (`tools/touch-check.mjs`, rewritten; `tools/hand-check.mjs`, extended; the other checks of the
  room).

**Not checked.** Nobody has listened to it. Whether a rustle per pass sounds like dry leaves
answering or like a sound switched on and off, and whether 2.5 s, 7 s and 30 s feel right, are for
the owner's ear and the next test. Whether the quieter picture still lets a first-time listener
find what pointing does has not been tried with anyone; nor on a real phone or in a headset.

## The two hands kept apart, and a guide that says when it moves (10 December, later)

**Owner's choices, 10 December 2026**, after trying what was
built that morning:

1. On the beach, the classic sound given to the sea (tea cups being filled) has a loud water sound
   in it, and is noisy: it is to be replaced.
2. Up close and playing got in each other's way. The pointer was the same for both, so he could
   not tell where Up close was, and tried it on things that only play. Up close had a time limit,
   so a thing went just as he had found it. A long press sometimes brought a thing close and
   sometimes played it, with no rule he could see. If the two are to live together their gestures
   must differ: Up close set off by the view turning and the pointer passing over things, playing
   by pressing and holding. He wants playing to be done by hand, and Up close to be more intuitive
   and lively. The left and right of the close sound may be further apart.
3. With the guide on, the listener must be able to set off sounds by hand without stopping the
   guide. And the guide was tiring: he could not tell when the view would move or when the music
   of each part would end, and it moved very slowly; it kept him from relaxing into it.

### Options considered: how Up close begins, and how long it stays

| | What sets it off | For | Against |
| --- | --- | --- | --- |
| A. Resting (built that morning) | the eyes or the pointer resting on a thing for 2.5 s | nothing to do | a press is also a rest, so pressing set it off: the confusion the owner met; a wait before anything answers |
| **B. Moving across** (chosen) | the pointer, or the view turned by the listener, moving across a thing (2.5° a second or more) | answers at once, as a hand brushing something would; it is what he asked for; it can never be a press | a hand moving across the picture for another reason brings things close too |
| C. A mode | a key held, or a button that switches the pointer between playing and Up close | nothing set off by accident | a mode to remember and a hand busy holding a key: work again |

Once begun it stays for as long as the hand stays on the thing, with a slow hand carrying it from
ear to ear and settling over 20 s, and goes 0.6 s after the hand has left; there is no time limit
and no waiting before a thing can come back. Letting it fade after a long rest was considered and
left out: that would be a time limit again, and moving away, or the switch in Sounds, ends it. A
press plays, and only plays: what was close goes, and nothing comes close again until the hand
moves on.

### Options considered: telling the two apart

- *One pointer, with words beside it*, as before: lost; it is what the owner could not read.
- *A colour of light for each kind on the things*: lost; a code to learn, and back on the scenery.
- *Chosen:* two pointers. Over a thing that comes close, a point with sound going out to both
  sides, and no ring, since nothing is pressed for it; over a thing that only plays, a point
  under a ring, with a note. On a phone the dot in the middle of the view grows the same two
  arcs. The mark shown where the listener looks, until learned, is the same sign; once Up close
  has been found, a thing that comes close teaches the press.

### Options considered: a guide that can be trusted

- *Pace*: the slow drift (2° a second at most, pans begun long before their voice) was what tired
  him; a quicker drift would still be moving most of the time. *Chosen:* rest, then a brief move,
  a pan of 2.5 to 4.5 s arriving just before the next voice, or a dip to dark for a far one.
- *Saying when*: a countdown in numbers would invite watching the clock; the next thing glowing
  before the move would often be outside the picture. *Chosen:* a faint line along the foot of the
  picture, filling as the piece goes, with a tick for each move; a few seconds before one, its tick
  brightens and a word says where to ("Next: The sea"). A move comes when the music of what is
  shown has run its course, so one tick says both.
- *Playing with the guide on*: a press used to hand the view to the listener for nine seconds.
  Now the view holds still under the pressing hand and the guide carries on as soon as it lets go;
  moving the pointer across things does not stop it; the pointer resting at the edge of the screen
  no longer turns the view while the guide is on. Turning the view by hand still takes over.

### Built and checked (10 December, later)

- **The sea** has a material of its own: among the things themselves it plays the stream, as
  before; in the classic set, dry beans running on without a knock (*ASMR Kidney Beans*, 7:26 to
  7:48), dulled above 5.5 kHz and made to swell and ebb twice in each 11-second loop, by 7 dB: the
  classic ASMR sea is an ocean drum, grains rolled across a drum head. The tea cups had nearly all
  of their sound under 400 Hz (0.5 dB below the whole) and moments 6 dB above their level; the
  beans have 14 dB less under 400 Hz than in all, rise and fall by about 6.5 dB in waves, and pass
  the rule against sudden loudness (jump 6.8 dB, attack 7.0 dB). The coast's surf and foam are the
  sea too; the other water keeps the tea cups. Chosen by measurement, not heard.
- **Up close by the moving hand**, as above. In desktop Chrome: moving across the sea brought it
  close in 0.26 s; it stayed for the 12 s and more it was watched, the slow hand carrying it from
  -0.74 to 0.75; leaving let it go; coming back brought it back at once; a press played a note
  and the close sound went, and it came back only when the pointer moved again. In an emulated
  phone, turning the view across the sea brought it close and the middle dot showed the arcs.
- **Between the ears**: 0.9 of the way to one side at most (0.55 before); the ear away from it
  hears it up to 0.45 ms later and dulled to about 2.5 kHz. The pointer 110 px to the left of the
  sea's middle put it at -0.55, to the right at 0.53 (before: within ±0.3 on a phone).
- **The guide**, simulated on all ten places at three levels for four minutes: the picture still
  for 93 to 97% of the session (84 to 87% before), the quickest move about 13° a second, dark for
  3% at most. In Chrome on the beach: still for 91% of 76 s, at most 4.9° a second; each move
  announced by its tick and its word a few seconds before; a press played a thing while the guide
  went on. On the walk, the line said "Next: Walk on, towards the falls" before the guide walked.
- Unit tests: 314. Browser checks: touch, guide, hand, controls, browser, first minute, layers and
  walk all pass, in desktop Chrome and an emulated phone.

**Not checked.** Nobody has listened to the new sea, or to the wider ears. Whether moving across
things brings them close too readily when the hand only means to look, whether a sound that stays
as long as the listener does is restful or too much, whether the two pointers are told apart at a
glance, and whether the guide's line makes the guide restful or draws the eye, are for the owner
and the next test; nothing here has been tried on a real phone or in a headset.

## Turns instead of dips, no push-in, no water, and the keys while playing (10 December, evening)

**Owner's choices, 10 December 2026**, after trying the
afternoon's version:

1. The sea's new sound is good. But the guide does not turn the view slowly to explore: it goes
   dark to change places each time. The view should move instead. And under the guide the picture
   is pushed in, so that it keeps growing and shrinking.
2. The close-up sounds with water in them are still there in the other places: all of them are to
   be replaced.
3. While a press is held to play a thing's notes, holding W A S D should let the sound go on.

### Options considered

- *How the guide reaches something far away.* A dip to dark (as built): what he did not want. A
  cut, the view jumping at once: the same break, without even the dark to soften it. *Chosen:* a
  turn the listener sees, as long as the distance asks: three seconds for a neighbour, about
  twelve for something behind (10° a second on average, about 20° at the quickest). A short turn
  arrives just before the voice it goes to; a long one is under way as that voice begins, so that
  the voice is heard first and the view comes round to it.
- *The push-in.* A slighter one was considered and left out: what he noticed was the picture
  changing size at all. The guide no longer pushes in. A walk still pushes in a little as it goes
  dark, as a step forward (that is a change of place, from one filmed spot to the next).
- *The other water, in the classic set.* The sea's sound everywhere, with its waves: a stream
  does not surge. Another stretch of the beans: not heard by anyone, where the sea's had been.
  *Chosen:* the sea's grains, which he found good, without the waves: dulled a little more,
  breathing once by 3 dB in each turn of the loop, and evened out as firmly as the sea. No sound
  of the classic set has water in it now. The first set (the things themselves) keeps the stream
  recorded close, which he chose by ear on 7 December; that is said to him, not changed.
- *The keys while a press plays.* Ignored, as before: the view would not move. Turning and
  letting go of the thing: the sound would stop. *Chosen:* the keys turn and tilt the view as
  always, the press goes on playing the same thing, which goes on singing, and tilting moves the
  hand up or down it, to other notes. On letting go the room's usual rule holds: a thing nobody
  looks at goes back into memory.

### Built and checked (10 December, evening)

- **The guide** has no dips and no push-in. Simulated on all ten places at three levels for four
  minutes, the picture is still for 77 to 97% of the session, never dark, never pushed in, and
  turns at most about 20° a second; on the guided walk, still for 86 to 88% of what is seen, at
  most 15° a second, dark only for the walks. In Chrome on the beach: five turns, still for 82% of
  76 s, at most 18.8° a second, never darker than 0, the picture's size never changing.
- **The water** of the classic set is the beans (*ASMR Kidney Beans*, 7:26 to 7:48), dulled above
  4.5 kHz, breathing by 3 dB once in each loop: within about 3 dB over the loop, 13 dB less under
  400 Hz than in all, jump 6.5 dB, attack 7.1 dB. The page now asks for the list of recordings
  afresh and fetches one made again under a new address, so that a browser does not play the tea
  cups it kept.
- **The keys while playing**: in Chrome, holding a press on the rocks, D turned the view 24° and S
  tilted it 17°, the press went on playing the rocks, and tilting played four more notes.
- Unit tests: 315. Browser checks: guide, touch and hand pass; the others are listed in the commit.

**Not checked.** Whether 10° a second on average feels like exploring or like being swung round,
and whether a long turn under way as a voice begins feels right, are for the owner; so is the new
water, which nobody has heard. Not tried on a real phone or in a headset.
