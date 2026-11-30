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
