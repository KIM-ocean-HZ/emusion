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

Checked so far: unit tests and automated runs in desktop Chrome (see "Checks"). A first user test
was held; its findings open iteration 7 of the design record. What was built in answer to it on
7 December 2026 (the first minute, pointing and playing, the new guide, each place's own sounds,
the picture's two layers and the place to walk through) has **not yet been tried by participants,
on a phone or in a headset.**

Since 10 December the room has an add-on layer, off unless switched on: things that come close to
the listener's ears when the pointer, or the view, moves across them, and stay while it stays
([Up close](#up-close-an-add-on-layer)). It grew out of the
owner's experiment in spatial ASMR, which goes on, as it was, on its own branch
(`asmr-experiment`).

## The experience in one minute

Put on headphones and choose a place. On a first visit the first minute teaches by doing: turn the
view, rest the pointer on the light that appears, hear the thing there answer and sing, move away
and hear it drift back ("There is nothing you have to do").

From the first second the sounds that come from something visible stay where it is: turn right
and the surf moves to your left ear, while the rest of the place's sound keeps surrounding you. A
slow pad breathes with you (one chord per 10-second breath). Things in the scene wake one at a
time; nothing is drawn on them. Point at one (the mouse pointer on a computer; the middle of the
view on a phone or in a headset) and it answers at once with a soft note and a light gathers on
it; keep pointing for about a second and it sings its phrase, close and clear,
while the music that runs by itself steps back; move away and it drifts back, still echoing.
Press and hold on a thing to play it yourself: higher above its middle, lower below; when you let
go it carries on with your notes. The picture shows the music: it opens slightly muted, colour
returns around whatever sings, and each note rises from its thing as a mote of light. Do nothing,
and the composed music simply plays. Each place has its own instruments, style and sounds; waves,
bird calls and the colour of the sky answer in the music as they happen. The last 35 seconds
settle: the voices retire, the harmony comes home, the picture fades.

One place, the Waterfall trail, can be walked through: a light on the path leads to the next spot
(see "A place to walk through").

## Run it

Get the project and set it up with one command:

```sh
git clone https://github.com/KIM-ocean-HZ/emusion.git
cd emusion
npm run setup                # once: about 11 GB; or npm run setup -- --small for 2K only (3 GB)
node serve.mjs --http        # then open http://localhost:8080/ in Chrome
```

`npm run setup` needs Node.js 20 or later. It installs `ffmpeg` and `yt-dlp` if they are missing
(with Homebrew on a Mac; on Windows and Linux it prints the commands to run), downloads the clips
from YouTube (the ten places and the three spots of the walk) and encodes them (a few minutes a
place), and downloads the recordings of the places' sounds.
Running it again skips whatever is already made, so an interrupted setup simply continues. The
instrument samples are already in Git.

| Setup | Videos made | Disk | For |
| --- | --- | --- | --- |
| `npm run setup` | 4K and 2K | about 11 GB | Laptops and headsets |
| `npm run setup -- --small` | 2K | about 3 GB | A quick look, phones, the shared link |
| `npm run setup -- --uhd` | 5.7K HEVC as well, where the source is 8K | about 18 GB, much larger downloads | Computers that decode HEVC |

The page plays the largest size the copy has. The video step on its own is
`node tools/prepare-videos.mjs` (options `--only=beach,dawn`, `--keep-sources`, `--software`;
see the top of the file), and the places' sounds `node tools/prepare-ambience.mjs` (`--only=`,
`--again`, `--report`).

Other ways to open it:

```sh
node serve.mjs               # HTTPS for phones and headsets on the same Wi-Fi
npm run share                # a public link anyone can open (see below)
```

Use headphones: the voices are placed in 3D. On a laptop, point with the mouse, and drag, swipe or
use the arrow keys to turn, or let the guide perform (see "Looking around" and "Pointing and
playing"); on a phone, move it around you; in a headset, choose "Start in the headset". End, in the
top corner of the screen, finishes early on any device (a second press within four seconds
confirms it, so that a stray tap does not; on a computer the E key does too). For smooth playback, do not run the setup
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
| `?interactive=0` | Comparison condition: same music and video, but things sing in turn whatever you attend to |
| `?debug=1` | Rings around the things (grey asleep, white stirring, gold singing, blue remembered) and live values (H hides them) |
| `?tutorial=1` / `?tutorial=0` | Always or never teach the first minute (by default it is taught once on each device; "More settings" has a switch) |
| `?layers=0` | The plain picture: no colour layer and no motes of light (the veil under the camera on the walk stays) |
| `?feel=1` / `?feel=0` | Start with Up close switched on, or do not offer it at all (off by default). A link only sets where the switch starts: the listener can still change it on the start screen, and what they last chose is what a session plays and logs |
| `?feel=classic` / `?feel=natural` | Start with it on and that set of recordings chosen: classic ASMR sounds for everything, or the things themselves (again only where the choice starts) |
| `?touch=1.5` | Make the touch louder (or `0.7`, softer) than it is set |
| `?marks=0` | Hide the mark on each thing that says what it answers to |
| `?glow=0` | Hide the light on each thing |
| `?arrive=10&gap=6` | Shorter arrive part (20–45 s by stress level) and waking gap (11–24 s), for a quick demonstration |
| `?min=3` | Session length in minutes (default 4; "More settings" also offers 3–5) |
| `?music=0.8`, `?amb=1.3` | Turn the music or the place's own sound down or up |
| `?q=uhd` / `?q=hd` / `?q=sd` | Force the 5.7K HEVC, 4K H.264 or 2K video. By default a computer that decodes HEVC gets 5.7K where the source is 8K, other computers 4K, phones, tablets and any address other than this computer or its network 2K |

## Stress levels

The start screen asks "How do you feel right now?". The answer sets the music, the effects and
the interaction together; the video stays the same. The details are in
[`js/levels.js`](js/levels.js).

| | Very stressed | A bit tense (default) | Fairly calm, curious |
| --- | --- | --- | --- |
| Music | 46 → 40 bpm; a chord every two breaths, open fifths and suspensions; sparse melodies; no pulse; three background loops; nature forward | 48 → 44 bpm; full chords, Dawn brightens with the sky; most notes; a soft pulse; four loops and occasional fragments | 52 → 48 bpm; every note; the pulse; five loops and fragments; music forward |
| Effects | Video moments only swell the bed; things rarely call | Gentle answers to waves and birds | Full answers |
| Interaction | Two things wake, 45 s then every 24 s; 1.5 s of pointing to sing; one at a time; pointing is answered by a faint note; no lights on things | Four things, 30 s then every 16 s; 0.9 s; two at a time; pointing is answered by a note and a short figure; lights and rings | Five things, 20 s then every 11 s; 0.6 s; three at a time; a louder answer; lights and rings |
| Playing by hand | Not offered | Press and hold on a thing | Press and hold on a thing |
| The picture | Colour held back half as much; no motes | Colour layer; motes | Colour layer at full; more motes |
| Looking around | The guide performs | The listener looks | The listener looks |

## Looking around

On a screen the view moves in two ways, both smoothed so that the picture glides
([`js/explore.js`](js/explore.js)); in a headset the head turns the view and neither runs.

**The guide** is the model performance: it shows the place as a calm film would and plays a
written arrangement, the same every time. A view is held still on a thing, and then the view
turns to the next, where the listener can see it turn: three seconds for a neighbour, longer for
something further round (10° a second on average, so a turn to something behind takes about
twelve seconds, and none goes faster than about 20° a second at its quickest). A short turn
arrives just before the next voice enters; a long one is under way as that voice begins. The
picture never goes dark and is never pushed in. The first turn, as the place appears, is slower.
Two things that fit in one picture share one view, and a voice that enters within the picture
needs no move. The music is
written for each place and level (`arrange` in [`js/score.js`](js/score.js)): one voice opens, a
second answers, they join, new voices arrive, the fullest section comes about two thirds of the
way through, and the opening voice closes alone. It plays from a fixed seed, on the arrangement's
cues, not on how long anything has been looked at. Dragging, swiping or a key takes over at once;
after nine seconds of resting hands the guide finds its place again. Playing does not take over: a
press on a thing plays it while the view holds still under the hand, and the guide carries on,
turning gently to where it has got to, as soon as the hand lets go; moving the pointer across
things (Up close) does not stop it either. The keys still turn the view while a press plays (and
so take it from the guide, as keys do). It is on from the start for "Very stressed" (the
"Looking around" choice under "More settings" follows the level until the listener picks one),
and the Guide button switches it during a session.

**The guide's line.** With the guide on, a faint line along the foot of the picture shows the
session (on a walk, the stay at this spot) from left to right, filling as it goes, with a tick
wherever the view will move. A few seconds before a move its tick brightens and a word above it
says where to ("Next: The sea", "Next: Walk on, towards the falls"); once the view is there the
word goes. A move comes when the music of what is shown has run its course, so a tick says both
when the view will move and when that music ends.

The first guide, which the user test found too fast and tiring, turned without rest. Simulated
over all ten places for four minutes, it moved the view for 86–90% of the session and turned over
500° in all. The second panned very slowly (2° a second at most) and began each pan long before
the voice it went to, so the view drifted for much of each section; the owner found that tiring
too (10 December): he could not tell when it would move, or when a section's music would end, and
found it slow. The third rested and moved briefly, but dipped to dark for anything far away and
pushed the picture in slowly while it rested; the owner (later the same day) did not want the
dips, wanting to see the view turn, nor the push-in, which made the picture keep growing and
shrinking. The present one keeps the picture still for 77–97% of the session (simulated over all
ten places and three levels for four minutes), never goes dark, never pushes in, turns at most
about 20° a second, and says beforehand when it will move.

**Hand controls**, all eased, never jumping:

| Control | What it does |
| --- | --- |
| Drag | Look around; the view glides briefly after letting go |
| Pointer near the left or right edge | Turn slowly that way (up to 22° a second, faster nearer the edge). The middle 60% of the screen and the bottom strip with the buttons do nothing, so the pointer can go anywhere and the buttons can be clicked. Not with the guide on: there the pointer is free to play and to move across things without turning the view |
| Two-finger swipe, wheel | Turn and tilt (the picture follows the fingers) |
| Arrow keys, W A S D | Turn and tilt |

Considered and not used: the view following the pointer directly (too sensitive, and the pointer
could not reach a button without turning the view: the edge glide keeps the idea without either
problem); walking with W A S D (a 360° video is filmed from one spot; where a place was filmed
from several, a light on the path walks, and the keys still only turn); pointer lock, as in games
(hides the pointer, so the Sounds button needs a key); turning with the head in front of a webcam
(asks for the camera and costs processing the page needs for smooth video).

## Pointing and playing

The user test found the music's answer to the listener too weak: people felt they "seemed to be
controlling the music, but not clearly". The answer now grows with how deliberately the listener
acts, and doing nothing still leaves the composed music running, so the restful form is kept
(the design record calls this agency on demand).

| The listener | What answers |
| --- | --- |
| Points at a thing | At once, not on the next beat: a soft note from the thing, and a light that gathers on it in the time it takes to make it sing. A thing that has not woken yet answers too, faintly. |
| Keeps pointing | It sings, close and clear. Meanwhile the layers that play by themselves (the loops and fragments) drop to half, so that what the listener caused can be told apart. |
| Presses and holds on a thing (0.3 s without moving) | Plays it: the note under the pointer at once, on the thing's own five-note scale, so nothing sounds wrong; higher above its middle and lower below, a new note at each step. The pointer does not turn the view meanwhile, but the keys do (W A S D or the arrows): the press goes on playing the same thing, which goes on singing, and tilting the view moves the hand up or down it, to other notes. On letting go, the thing wakes if it slept and carries on with those notes in its own rhythm, for as long as it is looked at. |
| Moves away, or rests | The thing drifts back; the music is on its composed course. |

On a computer, attention is what the mouse pointer rests on ([`js/attention.js`](js/attention.js)).
It is the middle of the view instead on a phone, in a headset, while the pointer is busy turning
the view (dragging, or gliding at the edge), when the pointer has not moved for half a minute, and
while the guide leads (the guide's own moves must not play things; the pointer can still add to
its arrangement). A small dot marks the middle of the view whenever that is what counts.

## The first minute

The arrive part used to be half a minute in which nothing answered, and the start screen showed
every setting at once. On a first visit the first minute now teaches the two things worth knowing,
each by doing it once ([`js/tutorial.js`](js/tutorial.js)):

| Step | The words | Done by |
| --- | --- | --- |
| Look | "Press and drag to look around" | turning 30° |
| Point | the first thing wakes with a breathing light: "Rest the pointer on the light" | it sings |
| Heard | "It heard you." | a few seconds |
| Release | "Move away and it drifts back. There is nothing you have to do." | letting it go |
| Play | "You can also press and hold it, to play it" | a first note |

Every step also ends by itself after a while, the whole thing can be skipped, and the words differ
for a phone and a headset. It is shown once on each device ("Show the first-minute guide" under
"More settings" brings it back). A guided session only says that the view moves by itself. The
start screen keeps the place, the feeling and Start; everything else is under "More settings".

## The sounds of each place

The user test found the sound panel odd: every recording was offered everywhere, so night crickets
could be added to a beach at noon. Each place now has its own four to six sounds
(`sounds` in [`js/scenes.js`](js/scenes.js), from the catalogue in [`js/sounds.js`](js/sounds.js)),
and the panel ("The sounds of this place" under "More settings", and the Sounds button during a
session) offers only those, grouped as water, air, living things and people, plus the video's own
sound (off by default: it is a 128 kbit/s YouTube track).

| Place | Its sounds |
| --- | --- |
| Tropical beach | gentle waves (at the sea), sea wind, wind in the palms (at the palms on the right), terns, island birds (at the palms on the left), people at the water's edge |
| Lake at sunrise | lake shore (at the still water), water under ice (at the snow on the rocks), wind in the pines, chickadees (at the bare branches), distant ravens |
| Rainforest | rainforest birds (at the canopy), trickling water (at the path), light rain on leaves, leaves in the breeze (at the sun in the big tree), forest insects, tree frogs (at the old trunk) |
| Winter stream | mountain stream (at the stream), water under ice (at the low sun), wind in the pines (at the pines), chickadees (at the snowy branches), distant ravens |
| Jungle waterfall | waterfall (at the waterfall), trickling water (at the pool), leaves in the breeze, rainforest birds (at the sunlit trees), cicadas |
| Mountain lake in snow | lake shore (at the lake), water under ice (at the snow on the stones), wind in the pines (at the pines), distant ravens (at the peak) |
| Autumn forest | breeze in the trees (at the canopy), falling leaves and birds (at the fallen leaves), woodpecker (at the old trunk), autumn crickets, chickadees (at the clearing) |
| Desert at dusk | night crickets (at the boulders), desert wind, desert insects (at the flowers), owl in the distance (at the Joshua tree), distant coyotes |
| Rocky coast | waves on rocks (at the surf), gentle waves (at the foam), sea wind, gulls (at the rocks), sea lions (at the cliff) |
| Japanese garden | mountain stream (at the koi pond), trickling water (at the stepping stones), leaves in the breeze, bamboo creaking (at the fence), garden birds (at the maples), cicadas |

The walk's three spots have their own (see "A place to walk through").

All 37 recordings are from BBC Sound Effects, most of them made by the BBC Natural History Unit,
under the RemArc licence (personal, educational or research use), so
`tools/prepare-ambience.mjs` downloads them and they are never committed. Several were recorded at
the places themselves: fairy and sooty terns and Seychelles fodies in the Seychelles, gulls and sea
lions on the Californian coast. They were chosen from the BBC's descriptions and measured, not
auditioned one by one: **they still need an ear.**

- **Placed where they are seen.** A sound with a place is heard from its thing and comes forward
  when the thing is attended to, with a little of it left all around so that it does not sound
  like a loudspeaker standing in the scene. For each place's main recording only the band that
  belongs to the visible source is placed (split off with a Linkwitz–Riley crossover, so nothing
  is doubled and there is no phasing); the rest surrounds the listener.
- **Nothing should startle.** Every recording is set to the same loudness (−28 LUFS). Those with
  sudden calls, barks or voices are then evened out by a gentle compressor (whatever stands more
  than 6 dB above the average is reduced to a third of the excess), and the tool prints, for
  every file, how far its loudest moment stands above its average.
- **Played from memory.** Each recording is downloaded whole (6–13 MB, still compressed): streamed,
  every playing recording held a connection to the server, and with four or five of them the
  browser's limit of six connections per server starved the video, which stalled.

## Seeing the music

A reviewer suggested more to explore by eye: layers over the video that interact with the music.
Two are built ([`js/layers.js`](js/layers.js)); neither needs footage of its own.

- **Looking wakes colour.** The picture opens slightly muted (about a quarter of its colour is
  held back at the middle level). Colour returns where the listener points and around whatever
  sings, a thing that has sung keeps some of it, and the whole place warms as more of it has sung:
  by the settle part it is awake. A few lines added to the video sphere's own shader.
- **Notes are light.** Every note a thing plays rises from it as a small mote: faster for a
  higher note, drifting slowly sideways, so that a phrase leaves its contour in the air for a few
  seconds.

Both are scaled by the stress level and switched off with `?layers=0`, for comparing with the
plain picture. Not built: video laid over video (for living things), and a depth map for each
place (for ripples of light, things passing behind others, leaning in); the design record lists
them.

## A place to walk through

The user test's first finding was that people wanted to explore the place and could not: a 360°
video is filmed from one spot. The Waterfall trail (Silver Falls State Park, Oregon) is one place
filmed from three, joined as street-level maps join their photographs
([`js/walks.js`](js/walks.js)).

| Spot | Things that wake (instrument) | Its sounds | The ways on |
| --- | --- | --- | --- |
| On the trail | the falls across the canyon (harp), the pool (vibraphone), the grassy cliff (horn) | the falls from afar (at the falls), a mountain stream (at the pool), wind in the pines, falling leaves and birds (at the cliff) | "Walk on, towards the falls" |
| The mouth of the cavern | the falls (grand piano), the pool below (bowed vibraphone), the valley (cello) | a waterfall (at the falls), trickling water (at the pool), wind in the pines, chickadees (at the valley) | "Walk on, under the rock"; "Walk back to the trail" |
| Under the rock, beside the falls | the curtain of water (hand chimes), the mossy wall (violas), the maple (flute) | the falls close by (at the curtain), a waterfall, trickling water (at the wall), falling leaves and birds (at the maple) | "Walk back to the mouth" |

- **The lights on the path.** A small soft light with a slow ripple lies on the path wherever it
  leads on ([`js/waymarks.js`](js/waymarks.js)). They show once the place has been taken in (a few
  seconds after the first thing wakes, or after arriving), not while the first minute is being
  taught and not while the piece settles. Pointing at one says where it leads; a click or tap
  walks there. In a headset, looking at it for two and a half seconds walks. A press that drags
  still turns the view. With the guide on, a note says once that the guide will walk on; without
  it the lights are simply there to be found, and the listener is not told to walk (the owner's
  choice, 10 December).
- **A walk** is a step into the dark and out of it: the picture pushes in and fades, the next
  spot's video takes its place, and the new place appears facing the way the path arrives, in
  about two seconds. The music does not stop: its clock, tempo, bed and background layers go on,
  and the things, their voices, the harmony (from the next phrase) and the place's sounds become
  the new spot's. All three spots are in one key, so walking never jolts the harmony. The sounds
  panel then offers the new spot's sounds.
- **With "Guide me"** the guide walks the trail itself. The awaken part of the session is shared
  equally along the trail, each spot plays its own few written sections, and when a stay ends the
  guide walks on; no stay is shorter than 45 seconds, so a three-minute session goes two spots
  and four or five minutes go all three. If the listener walks, forwards or back, the guide
  shares what is left along what remains. Measured for four minutes at all three levels: the
  picture is still for 86–88% of what is seen, turns 257–293° in view in all, at most 15° a
  second, and goes dark only for the two walks themselves.
- **The veil.** The person who filmed stands under the camera in all three stretches. A soft dark
  patch covers the lowest part of the frame (`nadir`, 17–22% of its height), like a shadow under
  the viewer; the picture below that height is not drawn at all.

Checked in desktop Chrome only (`tools/walk-check.mjs`). On a phone a tap should walk and in a
headset a look should, but neither has been tried, and nobody has yet walked it with headphones
on. To add a walk, write its spots in `js/walks.js` (each is a score like those in
`js/scenes.js`, plus `nadir`, `face`, `links` and `arrangement`) and its clips in
`tools/prepare-videos.mjs`.

## Up close (an add-on layer)

Things in the place can come close to the listener: each one's own close-up sound, beside the
ears. It began as the owner's spatial ASMR experiment, on its own branch (`asmr-experiment`),
where a press that stays put on a thing touches it and the hand strokes it; that branch goes on
as it is. On 10 December the owner chose to add it to the room as an add-on layer, and to have
it come to the listener instead: pressing and holding was
work, and he wanted to feel served, not to serve himself. Having tried that (a thing came close
after the eyes had rested on it for 2.5 s, for seven seconds), he asked the same day for the two
hands of the room to be kept apart: the same pointer stood for playing and for Up close, so he
could not tell where Up close was and tried it on things that only play; a press sometimes played
and sometimes brought a thing close; and a thing he had just found went again. Now a press
plays, and only plays; Up close answers the hand that moves, and stays while the hand stays. It
is off unless switched on (on the start screen, "Up close: things come close to your ears
(ASMR)", or `?feel=1`). Only some people respond to such sounds at all (Poerio et al. 2018),
which is one reason it is a layer and not the experience.

What the listener last chose is what a session plays and what its log says: a link (`?feel=1`,
`?feel=classic`) only sets where the switch and the choice of set start. Where the recordings have
not been prepared, the switch is shown off, cannot be switched on, and says so ("not on this
device"), so that a facilitator who expected it sees that it is missing; `?feel=0` leaves it out.

With it on ([`js/feel.js`](js/feel.js)):

| The listener | What is heard |
| --- | --- |
| Moves across a thing: the pointer on a computer; on a phone or in a headset, the view, turned by the listener | It comes close at once (from 2.5° a second): its own close-up recording, from somewhere in it, beside the ears. On a computer it sits under the pointer, on a phone or in a headset where the thing is around the listener, so that a sway of the view carries it from ear to ear. Louder and brighter as the hand quickens, swelling in over a tenth of a second at least, and no louder than full however quick it is. Water is heard softly from the start. Dry leaves have no steady sound: the first pass, each pass after it (2.5° one way, and every 12° more), and each crossing of the slow hand is answered by a rustle of their own, never two within a quarter of a second. A light rests on the thing meanwhile. |
| Stays on it | It stays, for as long as the listener does: after a moment (0.6 s) a slow hand takes over, over a second, and carries the sound from one ear to the other and back (24° to either side of the thing or the pointer, a turn in 3.2 s), slowing and softening a little over the next 20 s, as a hand settling into it would. It does not end by itself. |
| Leaves it | The sound goes, softly (from 3° past the thing's edge, gone 5° further); 0.6 s off the thing it ends. Coming back brings it back at once: there is no waiting and no limit on how often. |
| Presses on a thing | Its notes, and only its notes: what was close goes at once, and nothing comes close while the press lasts or after it, until the hand moves on. |
| Meanwhile | Nothing else is turned down. The music and the place's sound stay as they are, and the thing, looked at, sings as it always does. The close sound is loud enough to stand above them (see "How loud a touch is"). |

Things with no sound of their own (the sun, the mist, a far valley) never come close; 50 of the 59
things have one. The two are told apart before anything is tried (see below): over a thing that
comes close the pointer is a point with sound going out to both sides, over one that only plays
a point under a ring with a note.

**Between the ears.** The owner asked for the two sides to be further apart. A close sound now
goes almost all the way to one ear (0.9 of the way, where it was 0.55), two thirds of the way
for something 20° to the side, and the ear away from it hears it as a head would make it: up to
0.45 ms later and dulled to about 2.5 kHz, so that it is heard at one side, not only as louder
there ([`js/engine.js`](js/engine.js)).

When it is on, a note at the foot of the picture says so once, after the note on looking around:
"Up close: move the pointer across something and it comes close to your ears. Stay on it and it
stays." (on a phone: "turn slowly across something …").

**Turning it down or off.** During a session with Up close on, the Sounds panel begins with it: a
switch and a slider, found with two taps on a phone. The slider makes it softer, or louder up to
half as loud again, moving there smoothly; its ceiling still holds. Switched off (or turned right
down), nothing comes close: a close sound fades, and the guide brings nothing more. The music and
the place's sounds are not changed. Switched on again, it carries on. The session's log keeps each
change in its actions (`touch off`, `touch on`, `touch level 50`), what came close and for how
long (by `hand` or `guide`), the set, and the level the session was set to with `?touch=`
(`touchLevel`).

With "Guide me" the guide brings things close for the listener: each thing once, a little into
the first section it sings in, for as long as the section leaves (14 s at most), with a hand that
comes in softly, crosses the thing to and fro and goes out softly. The thing goes on singing
underneath. The same recording is not played twice running: after the falls, the pool beside
them is left to the listener. The listener's own hand works meanwhile, as without the guide,
and does not stop it.

### What the picture shows, and what it does not

The owner's first try (8 December) showed that nothing in the picture said what could be
pressed, so marks were added on every thing, with a key to them. On 10 December he found that
signs laid over the scenery all the time, and rings closing and opening on things that sing,
spoiled being in the place, and asked for something more intuitive. So the picture now answers
in its own terms, and a sign appears only where it is needed, once:

- **Light, not rings.** A thing that is looked at gathers a soft light as it comes to sing
  ([`js/halo.js`](js/halo.js)); while it sings it glows and breathes with the beat, clearly while
  it is looked at and faintly when not; afterwards it fades. A thing nobody looks at shows
  nothing. A thing that has come close (Up close) shows a clear, steady light. The picture's
  colour coming back and the motes of light that rise with each note
  ([`js/layers.js`](js/layers.js)) say the rest.
- **A mark only where the listener looks, and only until it is learned.** A thing shows its small
  mark ([`js/marks.js`](js/marks.js)) only while it is under the pointer (or, on a phone, in the
  middle of the view), and only until the listener has done once what it says: with Up close on,
  a point with sound going out to both sides (pale blue) for a thing that comes close, and once
  that has been found, the note for playing it; a note (gold) for a thing that a press only
  plays; an eye (white) for one that sings when looked at. The words beside the pointer ("Move
  across it: it comes close to your ears", "Press and hold to play it", "Rest here and it
  sings") go the same way. A thing being played keeps its mark while the press lasts. Nothing is
  marked while the first minute is being taught (the teaching speaks), and there is no key to
  the marks any more.
- **The pointer says which hand a thing answers.** It changes over the picture: an open hand
  (press and drag turns the view), a closed one while dragging, a pointing finger on a light of
  the path; over a thing that comes close, a point with sound going out to both sides and no
  ring (nothing is pressed for it); over a thing that only plays, a point under a ring with a
  note, shrinking while a press lasts. On a phone the dot in the middle of the view grows the
  same two arcs when it is on a thing that comes close. A press that is becoming a hold shows it:
  a ring closes round the pointer in the 0.3 s it takes, and stays under the hand while it plays.
  These belong to the hand, not to the scenery, and go with it.
- There are none of these in a headset, where nothing can be pressed. `?marks=0` hides the marks,
  `?glow=0` the light.

### How loud a touch is

At first the music stepped back to about a quarter while a thing was touched, and the place's
sound to 0.7, because background music weakens the effect for many listeners (Barratt, Spence and
Davis 2017). The owner tried it on 8 December, found the touch drowned all the same, and decided
that the music may not be weakened. So nothing is turned down now, and the touch is raised.

Measured in Chrome on four places (the beach, the winter stream, the jungle waterfall, the
garden; the guide performing, medium level), the music and the place's sound together ran at −27
to −31 dB (RMS), and the guide's ordinary stroke came out at −39 to −40 dB: 10 to 12 dB under
them, and no louder than the music even after it had stepped back. The touch is now 5.6 times
its recording's own level instead of 0.9 (16 dB more). Measured again on three of the places,
the same stroke comes out at −25 to −26 dB, 2 to 5 dB above the music and the place together,
and the music measures the same during the touch as before it (within 1 dB either way).

A compressor on the touch alone (12:1 above −12 dB, acting within 3 ms) presses flat whatever a
recording still has above that, so that the louder level does not bring back what the rule below
took out; on those three places it took 1 to 3 dB off the stroke. A browser's compressor also
makes everything louder by a fixed amount (here 6.6 dB), which is taken off again, so that under
the ceiling the touch is exactly as loud as it is set. From there the touch goes straight out,
past the compressor that the music and the place share: through that one, a loud stroke would
have pressed them down after all. `?touch=1.5` makes the touch half as loud again, `?touch=0.7`
softer, for settling the level by ear.

### What things are made of

A thing is given a material by what it is. Six materials are recordings of the thing itself, and
the sea plays the water's among them: no steady recording of the sea, close, was found (it has a
material of its own so that its classic sound can be its own). The other three are classic ASMR
sounds that stand in for a thing by what they sound like, as the owner asked.

| Material | What is heard | Things | Recording |
| --- | --- | --- | --- |
| Water | a small calm stream, recorded close | lakes, pools, the stream, the koi pond, the falls (11 things) | Soundreorganized, *Water Stream Small Calm Close* (Sonniss) |
| The sea | the water's recording | the sea, the surf and the foam (3) | as water |
| Green leaves | green leaves and twigs brushed by hand in a studio | canopies, the sunlit trees, the maples (5) | Articulated Sounds, *Rustle Tones* (Sonniss) |
| Dry leaves | a bundle of large dry bamboo leaves, shaken | the palms, fallen leaves, the golden canopy, the yucca (5) | Sonocaine, *The Rustle* (Sonniss) |
| Grass and moss | grass rustling under a hand | the pines, mossy cliffs and walls, the clearing, the desert flowers (7) | Sonocaine, *The Rustle* (Sonniss) |
| Worked wood | wood rubbed with sandpaper | the pier, the wooden gate, the bamboo fence (3) | West Wolf, *Carpenter's Tools* (Sonniss) |
| Snow | snow pressed slowly underfoot | snow on rocks, stones and branches (3) | Alexander Fokshtein, *Snow Steps* (Sonniss) |
| Bark (classic ASMR) | a hand rubbing and scratching a cardboard box, recorded with binaural microphones: dry, papery and rough, as bark is | old trunks, bare branches, the Joshua tree (6) | freetousesounds.com (Marcel Gnauk), [*ASMR, Foley Cardboard box*](https://archive.org/details/Karton5Bis10WAVE), CC BY-SA 3.0 |
| Stones (classic ASMR) | dry kidney beans stirred and poured close to the microphones: many small hard things knocking together | rocks, boulders, cliffs, the stepping stones (6) | freetousesounds.com (Marcel Gnauk), [*ASMR Kidney Beans*](https://archive.org/details/ASMRKidneyBeansWAVE), CC BY-SA 3.0 |
| Sand and earth (classic ASMR) | the same beans running through the fingers, more softly: a finer grain | the rainforest path (1) | the same recording, another stretch |

### The classic set

The owner asked (8 December) for a second version in which every sound is a classic ASMR sound,
to be chosen against the first. "Touch sounds" under "More settings" (or `?feel=classic`) chooses
it; the session's log says which set was played. A material keeps the way it is heard (water at
once, a surface as the hand moves) and the things keep their materials; only the recordings
change. Bark, stones and sand were classic already and keep theirs.

| Material | Classic sound standing in | Recording (all freetousesounds.com, Marcel Gnauk, CC BY-SA 3.0) |
| --- | --- | --- |
| The sea | dry beans running on without a knock, dulled above 5.5 kHz and made to swell and ebb twice in each turn of the loop, by 7 dB: the classic ASMR sea is an ocean drum, small grains rolled across a drum head in waves | [*ASMR Kidney Beans*](https://archive.org/details/ASMRKidneyBeansWAVE), 7:26–7:48 |
| Water | the sea's beans, without its waves: dulled above 4.5 kHz, breathing once, by 3 dB, in each turn of the loop, and evened out as firmly as the sea: the classic ASMR sound of running water is a rain stick, small grains running through a tube | *ASMR Kidney Beans*, 7:26–7:48 |
| Green leaves | a cardboard box handled softly: the dullest steady stretch of the recording | [*ASMR, Foley Cardboard box*](https://archive.org/details/Karton5Bis10WAVE), "0 bis 5", 1:48–2:10 |
| Dry leaves | the pages of books, magazines and a newspaper being handled (its pauses taken out, the rumble under 80 Hz removed) | [*The Sound Of Books, Magazines and Newspaper*](https://archive.org/details/BuchSoundWAVE), 1:16–1:38 |
| Grass and moss | the cardboard box rubbed and scratched: a brighter stretch than bark's | *ASMR, Foley Cardboard box*, "5 bis 10", 3:42–4:04 |
| Worked wood | the cardboard box knocked and tapped: the stretch where it knocks most often, about twice a second | *ASMR, Foley Cardboard box*, "5 bis 10", 7:52–8:14 |
| Snow | the beans running softly through the fingers (sand's recording) | *ASMR Kidney Beans* |
| Bark, stones, sand | as in the first set | |

**The water, changed on 10 December.** All water had the tea cups at first. The owner found a
loud water sound in them on the sea, and noisy. Measured, that recording has nearly all of its
sound under 400 Hz (the cups and the pouring: 0.5 dB below its whole level, against 17 dB for what
is above 4 kHz) and moments 6 dB above its level, which raised to stand above the music comes out
heavy. The beans were looked through again, the whole 18 minutes in 12-second steps, for a stretch
that runs on without knocks, with its sound in the middle and the highs rather than in a rumble,
and well above the recording's noise floor; 7:26–7:48 was taken, dulled, and given waves for the
sea. Under 400 Hz it has 14 dB less than in all, and its level rises and falls by about 6.5 dB
twice in each 11-second turn. The owner found the sea good and asked for the water sound to go
from every other place too, so all other water (streams, falls, pools, lakes, the koi pond) now
has the same grains without the waves: its level stays within about 3 dB over the loop, and under
400 Hz it has 13 dB less than in all. No sound of the classic set has water in it any more. The
first set, the things themselves, still has the stream recorded close for all water, which the
owner chose by ear on 7 December.

**How these were chosen, and what that is worth.** Only recordings that can be fetched from their
maker's own upload under an open licence, and that have no voice in them, were considered. On
archive.org that left four recordings by one recordist (the tea cups, the books, the cardboard
box, the beans; the tea cups are no longer used); Wikimedia Commons has ASMR videos under open
licences, but nearly all are whispered, and what is in a given minute of them cannot be told
without listening. Each of the
four was looked through in 22-second stretches for those steady enough to pass the rule below,
and among those one was taken for each material by how its sound is shared between low and high
and how often it knocks. So half of this set is one cardboard box, snow shares sand's beans, and
**what each stretch is said to be is read from measurements and from the recording's title, not
heard**: the times above are there so that each can be listened to at its source. A better
recording for any material can be tried by putting it in `.touch-source/` as
`<material>-classic.wav` (`water-classic.wav`…) and running the tool again.

### Nothing may suddenly be loud

The owner listened to fourteen candidate recordings on 7 December and ruled out those that jump:
a stone dropped in water was the example. [`tools/prepare-touch.mjs`](tools/prepare-touch.mjs)
turns that into a rule that every recording must pass. The level is read in 50 ms windows, and:

1. the pauses of a performed recording are taken out, leaving its texture;
2. the stretch of 12 seconds whose level changes least is found, and only that is kept;
3. it is made to loop without a seam, and softened: whatever comes in faster than 3 dB every 10 ms
   (a burst out of a pause) is made to come in over about a tenth of a second;
4. all are set to one loudness (−30 LUFS), and what still stands above a recording's own level is
   evened out by a compressor;
5. the result is measured again. A file whose loudest 50 ms still stands more than 9 dB above
   its own typical level, or whose level rises more than 16 dB from one window to the next, is
   left out, not used.

| Material | Jump (loudest 50 ms above its typical level) | Attack (largest rise in 50 ms) | Pauses taken out |
| --- | --- | --- | --- |
| Water | 2.2 dB | 2.8 dB | no |
| Green leaves | 7.3 dB | 14.4 dB | yes |
| Dry leaves | 7.0 dB | 10.9 dB | yes |
| Grass and moss | 5.0 dB | 7.5 dB | no |
| Worked wood | 5.6 dB | 13.4 dB | yes |
| Snow | 4.9 dB | 14.9 dB | yes |
| Bark | 5.0 dB | 6.9 dB | no |
| Stones | 6.1 dB | 8.2 dB | no |
| Sand and earth | 4.4 dB | 5.1 dB | no |
| The sea (classic set) | 6.8 dB | 7.0 dB | no |
| Water (classic set) | 6.5 dB | 7.1 dB | no |
| Green leaves (classic set) | 4.7 dB | 8.8 dB | no |
| Dry leaves (classic set) | 8.4 dB | 8.3 dB | yes |
| Grass and moss (classic set) | 5.1 dB | 7.6 dB | no |
| Worked wood (classic set) | 6.0 dB | 11.0 dB | no |

By the same measure, on the files as the owner heard them: the stones being handled jump 21 dB
and come in by 42 dB within one window; the tumbling pebbles and the hedge leaves slapped jump
21 dB, and the small splash 18 dB. The splash, the branch in lake water and the bark being ripped
are single events of about two seconds, too short to hold a texture at all, and the sliding snow
still came in too fast after softening. None of those is used. Before softening, the dry leaves
and the snow that are used each came in by about 30 dB within one window. Of the classic
recordings looked at, a tea cup being filled and pages being turned were left out for the same
reason: they are events, not textures.

### Getting the recordings

```sh
node tools/prepare-touch.mjs --from=/path/to/the/unpacked/Sonniss/bundles
```

Nothing it makes is committed. The nine classic recordings (three of the first set, six made
for the classic set) are fetched from their maker's own
upload on archive.org (only the 22 seconds used of each recording), under Creative Commons
Attribution-ShareAlike 3.0: the credit above is what that licence asks, and the stretches made
from them are under the same licence. The six natural ones are in the
[Sonniss GDC Game Audio Bundles](https://sonniss.com/gameaudiogdc), which are free, need no credit
and may be used in projects, but whose files may not be passed on: each person downloads the
bundles from Sonniss and points the tool at the folder. A recording of one's own can be tried for
any material by putting it in `.touch-source/` under the material's name (`leaves.wav`,
`bark.flac`…). The option can be switched on only when recordings have been made (without them
it is shown off and says so), and only the materials that passed can be touched.

**On the computer this was built on**, the six natural recordings were not downloaded from
Sonniss: they are the first 42 seconds of each file, taken from a third-party copy of the bundles
on archive.org in order to measure the candidates. Before the experiment is shown to anyone, the
bundles should be downloaded from Sonniss and the tool run again, so that their licence applies.

### Not checked

- **Nobody has listened to the recordings as prepared.** The measurements say that nothing
  jumps. They do not say that a sound is pleasant, or that it sounds like the thing it is given
  to. All nine classic recordings were chosen by measurement alone (the owner auditioned only
  natural candidates), and the six of the classic set are the least certain: see above.
- **How far past a thing's edge a stroke may go** before its sound fades (3°, then gone over 5°)
  was set by reasoning from how far a press may land (also 3°), not by trying it on anyone.
- **How loud the touch is was set by measurement**, to stand a few decibels above the music and
  the place on four places. Whether that is right to the ear, and on a place whose own sound is
  much louder or softer, is for the owner to settle (`?touch=`).
- The marks, the pointers and the ring were looked at in screenshots and checked in desktop
  Chrome. Whether the marks are too many on a calm picture is a question of taste that has not
  been put to anyone.
- Except for dry leaves, which answer each pass with a rustle of their own, a performed recording
  keeps its own rhythm (the strokes of the sandpaper, the steps in the snow): a sway makes it
  louder and brighter but does not set its pace. Whether a rustle per pass sounds like leaves
  answering, or like a sound being switched on and off, has not been heard.
- How quickly a moving hand begins it (2.5° a second), how soon it goes after the hand leaves
  (0.6 s), when and how the slow hand takes over (after 0.6 s, over a second), how far it carries
  the sound (24° to either side) and how it settles (over 20 s), how a sway is counted, and how
  far apart the ears are (0.9 of the way; 0.45 ms; 2.5 kHz) were set by reasoning, not tried on
  anyone. Whether a sound that never ends by itself while the listener stays is restful or too
  much has not been asked.
- Whether the two pointers (sound going out to both sides; a ring with a note) are told apart at
  a glance has been looked at in screenshots only.
- Checked in desktop Chrome with a mouse and with an emulated phone (`tools/touch-check.mjs`),
  not on a real phone or in a headset, where looking at a thing should bring it close in the same
  way.
- Whether touching belongs in an experience meant for rest is the question the experiment is
  for. It has not been put to participants.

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

Everywhere: the place's sounds that come from something visible are placed at it and the rest
surround you (see "The sounds of each place"); the voices are placed with HRTF at their things;
the bed's brightness follows the picture (and the spot you look at); things that move in the
video call more often.

The instruments are recordings from two public-domain (CC0) sample libraries, made into
`assets/samples` by `tools/prepare-samples.mjs` (about 18 MB, committed): VSCO 2 Community Edition
(harp, string section, solo violin, pizzicato cello, horn, muted trumpet, flute, oboe, clarinet,
glockenspiel) and the Versilian Community Sample Library (folk harp, strumstick, kalimba, mbira,
marimba, vibraphone, balafon, ocarina, recorders, psaltery, đàn tranh, upright and grand piano,
hand chimes, tubular bells, harmonica, ocean drum, shaker, slit drum). If an instrument has not
loaded, a synthesised stand-in plays.

The scores live in [`js/scenes.js`](js/scenes.js): key (and scale, if not the major pentatonic),
chords, where each thing is on the frame, its instrument, motif and waking order, which events it
answers, the place's sounds with their levels and places, and the background loops. Change the
music there. The walk's three spots are scores of the same kind in [`js/walks.js`](js/walks.js).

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
| Waterfall trail (three spots) | 360 VR Explore, [Silver Falls State Park in 8K VR 360°](https://www.youtube.com/watch?v=FyBTepOAAWM) | 1614–1702 s (on the trail), 610–692 s (the mouth of the cavern), 828–928 s (under the rock) |

All are fixed-camera, real-time, monoscopic equirectangular. Looping scenes are encoded with a
2-second crossfade from end to start, so the loop has no seam; only the stretch where a download
has both picture and sound is used. Dawn does not loop (the sky would jump back to dark), so a
Dawn session lasts at most its clip, whatever length is chosen. Where the source is 8K there is a
5.7K HEVC file as well as 4K and 2K (Desert, Winter and the garden are 4K sources).

The walk's video holds 23 fixed-camera stretches of one park. Three were chosen because nobody
walks past the camera in them (the second begins once two walkers on the far path have gone). It
is a public trail all the same: on the first stretch a few visitors stand beside the falls, small
and far off, for its whole length. Only the video's 8K format is a panorama (its smaller formats
are flat 16:9 pictures of the same film), so that is the one downloaded, at 50 frames a second and
halved to 25; this makes the walk the largest download of the setup.

To use other footage: add its clip to `SOURCES` in `tools/prepare-videos.mjs` and run it, then
read positions off a frame and write a new entry in `js/scenes.js`.

## Running test sessions

Open "For the facilitator", type the participant code, start. Each session is saved on that device
and "Download sessions" exports them as JSON. Nothing leaves the device. A session records the
place, level and length; whether the listener chose the level or left the one that is preselected
("A bit tense", `levelChosen`), so that a default is not read as an answer; whether it was ended
early (`endedEarly`); the seconds spent attending to each thing and when each one sang; every
state change, with what caused it (a glance answered, a note played by hand and which, a video
event heard); the steps of the first-minute guide that were shown; whether the view started guided,
how many seconds the guide moved it and, if guided, the arrangement it played; the mix of the
place's sounds; and on the walk, each spot reached and when, and whether a hand, a look or the
guide walked there (things are then named with their spot, as in `mouth/falls`).

## Checks

```sh
npm test                                   # 315 unit tests: geometry, theory, score, guide, touch, sounds, layers, walks, feel, marks, live, shared site
node serve.mjs --http &                    # the browser checks need the server, the videos and Google Chrome
node tools/browser-check.mjs 0 /tmp/shot.png      # one place end to end (0–9 chooses it)
node tools/first-minute-check.mjs /tmp            # the first-minute guide and the start screen
node tools/hand-check.mjs /tmp/hand.png           # pointing and playing by hand
node tools/guide-check.mjs /tmp                   # 76 s of the guide's performance
node tools/layers-check.mjs /tmp                  # the colour layer and the motes
node tools/walk-check.mjs /tmp                    # the walk, by hand and with the guide
node tools/touch-check.mjs /tmp                   # Up close (needs node tools/prepare-touch.mjs first)
node tools/controls-check.mjs /tmp                # ending early and the other controls, on a laptop and a phone
node tools/live-check.mjs --frames /tmp/live.png  # are the six cameras live, and do they look it?
node tools/live-browser-check.mjs /tmp/live       # the live page in Chrome
```

The browser checks open the page in Chrome through Playwright (install it in this folder with
`npm install --no-save playwright`, or name a folder that has it with
`PLAYWRIGHT_FROM=/path/to/package.json`) and check what a listener would meet:

- **browser-check:** the instruments load; sounds from all around (above 3 kHz) do not swing to one
  side when turning 90°; a placed source (the sea, the water, the valley, the stream) is centred
  when faced and in the left ear when it is on the left; the first thing wakes, answers within
  half a second of being attended to, sings within about a second and a half, is brought close,
  and lets go when the view turns away; the panel offers only that place's sounds and one switched
  on during a session plays; the picture and sound are analysed and sound comes out.
- **first-minute-check:** Start is in view without scrolling; each step of the guide appears and is
  completed by doing it; it is not shown a second time.
- **hand-check:** with a mouse, the pointer and not the middle of the view shows attention; nothing
  is drawn on things nobody looks at, and a thing's light has no ring to fill; a thing answers at
  once and sings, a clear light gathers on it and, until playing has been done once, its mark
  shows under the pointer; the self-running layers step back; moving away lets it go, its light
  fading to a trace; a press that stays put plays, moving plays other notes, and the view holds
  still; once played, the marks that say so are not shown again; while a press plays, D turns the
  view and S tilts it, and the press goes on playing the thing, tilting playing other notes;
  dragging still turns.
- **guide-check:** the picture rests for most of the time and turns where it can be seen, never
  fast; every move is a turn, the picture never goes dark and is never pushed in; the line at the
  foot of the picture is there throughout with a tick for each move, and a few seconds before
  each move its tick brightens and says where to, and then says nothing once the view is there;
  each voice sings on its cue; a press on a thing plays it without stopping the guide; a drag
  takes over at once.
- **layers-check:** the same video frame is drawn with and without the colour layer (muted where
  nothing has sung, its own colour around a thing that sings); a singing thing's notes become
  motes; the most stressed level gets a fainter layer and no motes; `?layers=0` leaves the video
  sphere's own shader.
- **walk-check:** the walk is listed; the veil hides what is under the camera; a light shows where
  the path leads and says so; a click walks (the video, things, voices, sounds, panel, veil and
  log all follow), in about two seconds at 2K and at 5.7K (`QUALITY=uhd`); walking back works; the
  guide plays the trail's own sections, says a few seconds before that it will walk on, walks on
  when its stay ends and plans the rest.
- **controls-check:** on a laptop-sized window and as a phone (390 × 844), End, Guide and Sounds are
  all on the screen during a session and none runs into another; a first press on End only asks
  again, and the question goes away by itself; a second press ends the session with the music
  fading, not cut; the log says it was ended early, and whether the level was chosen or left as
  preselected.

- **touch-check:** Up close is offered on the start screen and credited; the pointer over the sea
  is the one that brings things close; moving across the sea brings it close at once, heard beside
  the ears with nothing else turned down and nothing pressed; moving more quickly makes it louder,
  and it is heard on the side the pointer is on, well apart; staying on it keeps it for 12 s and
  more while a slow hand carries it from one ear to the other; leaving lets it go, logged with how
  long it stayed, and coming back brings it back at once; a press plays notes and the close sound
  goes, it does not come back by itself after the press, and does once the pointer moves again;
  the palms come close as dry leaves with no steady sound, the first pass, each pass after it and
  the slow hand's crossings setting off rustles never piled on one another; the sun never comes
  close, its pointer is the one that plays, and a press on it plays notes; the guide brings things
  close when it planned to, and with the guide on the listener's pointer brings a thing close and
  a press plays it without stopping the guide; the classic set plays the sea's own classic sound,
  not the tea cups, no classic recording has water in it, and the winter stream comes close as the
  grains that stand for all water, fetched under the address of its latest making; the Sounds
  panel turns it down, off (nothing comes close, the pointer is the one that plays, the music
  unchanged) and on again, each change logged; on a phone, turning the
  view across the sea brings it close and the dot in the middle shows it, holding still keeps it
  while it is carried from ear to ear, a sway of the view carries it and makes it louder, and two
  taps turn it off while the music goes on; what the listener last chose decides, not the link;
  without its recordings it says so; `?feel=0` leaves it out; without it nothing comes close.

The live browser check opens `live.html` against the real streams and weather and checks that at
least four of the six streams play, the weather arrives for all six, the music follows the world
clock, the players are unmuted by Start, every player is at its live edge, the first place sings
while looked at with its own sound louder than the others, and lets go when the view turns away.

`tools/perf-check.mjs [scene] [minutes] [extra sounds]` plays a scene in a visible Chrome window
for several minutes, switching on extra sounds halfway, and reports every 30 seconds the animation
frames (and how many took over 50 ms), frames the video dropped or stalls, the longest gap between
two audio render calls, the Web Audio nodes alive and the memory in use. Close other heavy work
first (a video encode running alongside makes everything stutter, and can fail the browser checks).

## Files

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | The page: start screen, the 360° scene, the first-minute captions, end screen, debug panel |
| `js/app.js` | Session flow, attention, the listener's hand, the layers, walking, analysis loop, log |
| `js/scenes.js` | The ten scores |
| `js/walks.js` | The place to walk through: its three spots, the lights' positions, the picture during a walk, the guide's stays |
| `js/engine.js` | The music: clock, bed, voices in 3D, events, the place's sounds, moving to another spot |
| `js/levels.js` | The three stress levels |
| `js/sampler.js` | Plays the recorded instruments (nearest sample, re-pitched; long notes by overlapping copies) |
| `js/synth.js` | Synthesised stand-ins and the pad |
| `js/theory.js` | Clock (and the shared world clock), pentatonic, chords, motif variations |
| `js/score.js` | Session parts, each thing's states, the guide's written arrangement, the guide's stays on a walk |
| `js/geometry.js` | Frame positions ↔ directions, attention |
| `js/attention.js` | Whether the pointer or the middle of the view shows what the listener attends to |
| `js/touch.js` | A press that stays put is a touch, not a drag; which note a hand plays |
| `js/halo.js` | The light and ring on each thing |
| `js/marks.js` | What each thing answers to (it comes close, it plays, or it only sings), the mark that says so where the listener looks, the pointer over it, the words beside the pointer |
| `js/tutorial.js` | The first-minute guide: its steps and words |
| `js/sounds.js` | The catalogue of place sounds, and each place's panel |
| `js/layers.js` | The picture shows the music: the colour layer (and the veil), the motes |
| `js/waymarks.js` | The lights on the path |
| `js/feel.js` | Up close: the materials, the two sets of recordings, what each thing is made of, when the hand brings a thing close and how the slow hand keeps it, how it sounds, how loud and where between the ears, sways and rustles, the guide's touches, loading the recordings |
| `js/explore.js` | Looking around on a screen: the guide's views and moves (and when they come, for its line) and the smoothed hand controls |
| `js/analysis.js`, `js/detect.js` | Reading the picture and the sound; finding waves and bird calls |
| `js/log.js` | Sessions saved on the device |
| `serve.mjs` | Local HTTPS server with video ranges; `--site` serves only the shared site, for the tunnel |
| `site.mjs` | What the shared site serves: the page, the modules it imports, the media |
| `tools/share.mjs` | `npm run share`: site-mode server, Cloudflare quick tunnel, keeps the computer awake, prints the link |
| `tools/setup.mjs` | `npm run setup`: installs ffmpeg and yt-dlp if needed, then makes the videos and the places' sounds |
| `tools/prepare-videos.mjs` | Downloads and encodes the clips (macOS hardware encoder, or x264/x265 elsewhere) |
| `tools/prepare-ambience.mjs` | Downloads the places' sounds, makes them loop, evens them out and reports on them (BBC, RemArc licence; not committed) |
| `tools/prepare-samples.mjs` | Downloads and encodes the instrument samples, writes their manifest |
| `tools/prepare-touch.mjs` | Makes the close-up recordings for Up close: finds each one's steadiest stretch, softens and levels it, measures it, leaves out what jumps (not committed) |
| `assets/samples/` | The instrument samples (CC0) and `manifest.json` |
| `tools/browser-check.mjs`, `first-minute-check.mjs`, `hand-check.mjs`, `guide-check.mjs`, `layers-check.mjs`, `walk-check.mjs`, `touch-check.mjs`, `controls-check.mjs` | Automated checks in Chrome (see "Checks") |
| `tools/perf-check.mjs` | Several minutes in Chrome, measuring what could make it stutter |
| `vendor/` | A-Frame 1.8.0 (MIT licence) |
| `live.html`, `live.css`, `js/live.js` | The live page: six windows by longitude, the YouTube players, weather, the shared clock |
| `js/live-places.js` | The live page's score: the six places, their voices and motifs, and spare cameras |
| `js/world.js` | The sun's altitude, local time, weather words and what weather does to the music, the ring by longitude |
| `tools/live-check.mjs` | Checks with yt-dlp that the six cameras are live, and makes a sheet of frames from their live edge |
| `tools/live-browser-check.mjs` | Automated check of the live page in Chrome |

