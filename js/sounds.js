// The recordings a place's own sounds are made of.
//
// Each place (js/scenes.js) lists the few that belong to it, with a level, and the panel offers
// only those: waves, wind in the palms and terns on the beach; a stream, wind in the pines and
// chickadees in the snow. Nothing that does not belong can be chosen any more.
//
// All are from BBC Sound Effects (https://sound-effects.bbcrewind.co.uk), most of them recordings
// of the BBC Natural History Unit, under the RemArc licence: personal, educational or research
// use only. They are downloaded and made loopable by tools/prepare-ambience.mjs and never
// committed. `bbc` is the recording's number there; `note` is the BBC's own description; `tame`
// evens out a recording with sudden loud moments (calls, barks, voices), so nothing startles.
// Several were recorded at the places themselves (the Seychelles, Baja California).

export const GROUPS = { water: 'Water', air: 'Air', life: 'Living things', people: 'People' };

export const SOUNDS = {
  // water
  waves: { label: 'Gentle waves', group: 'water', bbc: 'NHU05043120', note: 'Waves gently lapping on a sandy beach in a small cove; bellbirds' },
  'waves-rocks': { label: 'Waves on rocks', group: 'water', bbc: 'NHU05066070', note: 'CU waves breaking over rocks and water being drawn back', tame: true },
  lake: { label: 'Lake shore', group: 'water', bbc: 'NHU05065144', note: 'Evening: gently lapping water at a lake, sparrows and yellowthroats, distant bullfrog' },
  'ice-lapping': { label: 'Water under ice', group: 'water', bbc: 'NHU05101038', note: 'Water lapping under ice, ice shelf at side of river, windy background; redpolls fly over' },
  stream: { label: 'Mountain stream', group: 'water', bbc: 'NHU05072102', note: 'Fast, shallow stream with a rocky bed, melt-water from the mountains' },
  'stream-trickle': { label: 'Trickling water', group: 'water', bbc: 'NHU10263503', note: 'Gentle trickling of water of stream' },
  waterfall: { label: 'Waterfall', group: 'water', bbc: 'NHU05066038', note: 'Waterfall, medium close perspective' },
  'waterfall-far': { label: 'The falls from afar', group: 'water', bbc: '07061043', note: 'Large waterfall: very high drop into fast flowing river (recorded at distance)' },
  'waterfall-deep': { label: 'The falls close by', group: 'water', bbc: 'NHU05014153', note: 'Constant sounds of a large waterfall; deep, thundering sounds' },
  rain: { label: 'Light rain on leaves', group: 'water', bbc: 'NHU05033017', note: 'Midday in dense woodland: light rain dripping on leaves, birds calling', tame: true },
  // air
  breeze: { label: 'Breeze in the trees', group: 'air', bbc: 'NHU05067036', note: 'Summer early morning: gentle breeze through leaves, reed warblers' },
  'leaves-breeze': { label: 'Leaves in the breeze', group: 'air', bbc: 'NHU05078140', note: 'Leaves of young trees swaying in the breeze' },
  'palm-fronds': { label: 'Wind in the palms', group: 'air', bbc: 'NHU05073111', note: "Wind through fronds of 'fan' palm, dwarf palm about six feet high" },
  'sea-wind': { label: 'Sea wind', group: 'air', bbc: 'NHU05011202', note: 'Wind and surf; calls from gulls and other birds in the distance', tame: true },
  'wind-pines': { label: 'Wind in the pines', group: 'air', bbc: 'NHU05101031', note: 'Mountain (6000 ft), spring: wind in pines with occasional bird calls and insects' },
  'desert-wind': { label: 'Desert wind', group: 'air', bbc: '07061036', note: 'Desert wind: dry, hot, sandy, constant' },
  bamboo: { label: 'Bamboo creaking', group: 'air', bbc: 'NHU05070061', note: 'Creaking and splitting sounds, leaf rustle and hiss, crickets and birds in distance', tame: true },
  // living things
  terns: { label: 'Terns', group: 'life', bbc: 'NHU05073116', note: 'With fairy terns and sooty terns, and water lapping in background (the Seychelles)', tame: true },
  'island-birds': { label: 'Island birds', group: 'life', bbc: 'NHU05078102', note: 'Coastal bushland: mainly Seychelles fodies and fairy terns, surf in background (Cousin, the Seychelles)' },
  gulls: { label: 'Gulls', group: 'life', bbc: 'NHU05097228', note: 'Summer, day: gulls calling, mainly western gulls; California sea lions in background, distant surf', tame: true },
  'sea-lions': { label: 'Sea lions', group: 'life', bbc: 'NHU05087050', note: 'Day, any season: sea lions and sea', tame: true },
  rainforest: { label: 'Rainforest birds', group: 'life', bbc: 'NHU05102006', note: 'Rainforest with various birds and a chorus of insects', tame: true },
  'forest-insects': { label: 'Forest insects', group: 'life', bbc: '07070191', note: "Khao Yai National Park, morning insects' chorus" },
  cicadas: { label: 'Cicadas', group: 'life', bbc: 'NHU05073088', note: 'Cicadas' },
  'tree-frogs': { label: 'Tree frogs', group: 'life', bbc: 'NHU05006131', note: 'Tree frogs calling from tree, several species; background sounds of insects', tame: true },
  'dawn-chorus': { label: 'Dawn chorus', group: 'life', bbc: 'NHU05104268', note: 'English dawn chorus: song thrush, blackbird, wren, robin, wood pigeon' },
  chickadees: { label: 'Chickadees', group: 'life', bbc: 'NHU05065099', note: 'Calls and song from two feeding birds; American robin, western wood pewee and other birds in background, wind in trees', tame: true },
  ravens: { label: 'Distant ravens', group: 'life', bbc: 'NHU10376643', note: 'Distant calls of ravens, with other birds in background', tame: true },
  'falling-leaves': { label: 'Falling leaves and birds', group: 'life', bbc: 'NHU05074173', note: 'Autumn, mid-morning: leaves falling, white-throated sparrow singing, fish crows calling, warblers', tame: true },
  woodpecker: { label: 'Woodpecker', group: 'life', bbc: 'NHU05095023', note: 'Drumming', tame: true },
  'autumn-crickets': { label: 'Autumn crickets', group: 'life', bbc: 'NHU05097209', note: 'Autumn afternoon, woodland edging lake: cricket chorus (Great Smoky Mountains)' },
  night: { label: 'Night crickets', group: 'life', bbc: 'NHU05035029', note: 'Night: many crickets and other insects' },
  'desert-dusk': { label: 'Desert insects', group: 'life', bbc: 'NHU9327565', note: 'Peaceful desert atmosphere with cicadas' },
  'night-owl': { label: 'Owl in the distance', group: 'life', bbc: 'NHU05082002', note: 'Dry woodland, night: cicadas and evening insects, distant calls from spotted little owl' },
  coyotes: { label: 'Distant coyotes', group: 'life', bbc: 'NHU05095124', note: 'Distant barking from two; calls echo around valley', tame: true },
  'japan-birds': { label: 'Garden birds', group: 'life', bbc: 'NHU9382779', note: 'Autumn: neutral atmosphere with wren, willow tit, jay and buzzard (Japan)' },
  // people
  'beach-voices': { label: "People at the water's edge", group: 'people', bbc: '07029147', note: "Beach: children paddling and shouting at water's edge, seawash", tame: true },
};

// A place's sounds as the panel shows them: grouped (water, air, living things, people), with
// their names and default levels. `available` (ids that have a file) leaves out the others.
export function paletteOf(scene, available = null) {
  const order = Object.keys(GROUPS);
  return (scene.sounds || [])
    .filter((s) => SOUNDS[s.id] && (!available || available.has(s.id)))
    .map((s) => ({ id: s.id, label: SOUNDS[s.id].label, group: SOUNDS[s.id].group, level: s.level }))
    .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}

// A place's default mix: every one of its sounds at its own level, and the video's own sound off
// (unless the place asks for it: `videoSound`).
export function defaultMix(scene) {
  const mix = { video: scene.videoSound ?? 0 };
  for (const s of scene.sounds || []) mix[s.id] = s.level;
  return mix;
}
