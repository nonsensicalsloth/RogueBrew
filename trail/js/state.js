// ═══════════════════════════════════════════ GAME STATE
const G = {
  // setup
  role: null,
  playerName: 'Frodo',
  companions: [],
  brew: null,

  // resources
  supplies: { food: 0, coin: 500, parts: 0, ponies: 0, athelas: 0, arrows: 0, blades: 0 },   // you buy everything at the Outfitter
  beer: 100,                   // keg VOLUME, 0–100 %
  brewQ: 90,                   // keg QUALITY, 0–100. Starts young and conditions on the road;
                               // heat and age spoil it for good, jostling only until it settles
  brewShaken: 0,               // the part of the quality loss that rest will win back
  roundsPoured: 0,
  lastRoundDay: -1,
  morale: 70,                  // 0–100 — low morale slows the party and invites sickness
  brewSharedWith: [],          // names of allies you poured for (for end screen)

  // travel
  day: 1,
  miles: 0,
  location: 'The Shire',
  arrivalPoint: null,        // sub-location within current landmark (e.g. 'bridge' or 'ferry_landing')
  targetLandmarkName: 'Brandywine River',
  pace: 'steady',
  rations: 'filling',

  // fork system
  currentRoute: null,
  routeOneShotDay: -1,
  routeDaysElapsed: 0,
  pathFlags: {},

  // spy / tracked system
  attention: 0,              // 0–100: how closely the Enemy is watching you (see engine.js)
  coldCamp: false,           // camp without fires: harder to spot, but no healing
  gollum: { stage: 'none', since: 0 },
  totalAmbushes: 0,          // lifetime count of ambush encounters resolved
  sarumanCounter: 0,         // ratchets up on spy/brigand events south of Rivendell

  // health
  health: 100,
  maxHealth: 100,
  illnesses: {},
  starveDays: 0,

  // environment
  weather: null,

  // map
  trail: [],                 // legs actually walked (see map.js)
  visited: [{ name: 'The Shire', pos: [325, 917] }],

  // calendar
  startMonth: 8,             // 0-indexed; September by default

  // misc
  causes: {},                // name -> cause of death
  lastHarm: null,            // { title, day } — most recent bad event (for causes of death)
  speed: 'normal',

  // meta
  tastingNotes: [],
  gameOver: false,
  won: false,
};

// Pace: miles/day and food consumption/day per person
const PACE = {
  steady:   { label: 'Steady',   miles: 18, foodMult: 1.0 },
  strenuous:{ label: 'Strenuous',miles: 26, foodMult: 1.2 },
  grueling: { label: 'Grueling', miles: 34, foodMult: 1.4 },
};

// Rations: lbs/person/day
const RATIONS = {
  filling:  { label: 'Filling',  lbs: 3, healthMod: +1 },
  meager:   { label: 'Meager',   lbs: 2, healthMod:  0 },
  bare:     { label: 'Bare Bones', lbs: 1, healthMod: -2 },
};

const ROLES = {
  head_brewer: { label: 'Head Brewer from Michel Delving', coin: 600, mult: 0.7, desc: 'The most coin. Easier start, smaller final score.' },
  assistant:   { label: 'Assistant Brewer from Hobbiton',  coin: 500, mult: 1.0, desc: 'Balanced coin. The middle path.' },
  cellarman:   { label: 'Apprentice from Bywater',          coin: 320, mult: 1.5, desc: 'Least coin. Hardest start, biggest score.' },
};

const CROLES = [
  { rk: 'hop_farmer',   role: 'Hop Farmer',             def: 'Sam'      },
  { rk: 'maltster',     role: 'Maltster',               def: 'Merry'    },
  { rk: 'taproom_hand', role: 'Taproom Hand',           def: 'Pippin'   },
  { rk: 'cellarman_c',  role: 'Cellarman',              def: 'Fredegar' },
  { rk: 'cooper',       role: 'Cooper',                 def: 'Folco'    },
];

// Landmarks. Some entries are alt-path (only reachable on certain routes).
// Travel always targets G.targetLandmarkName, so alt-path entries that the
// current route doesn't aim for are simply skipped over.
const LANDMARKS = [
  { name: 'The Shire',          miles: 0    },
  { name: 'Brandywine River',   miles: 80,   river: 'brandywine' },
  { name: 'Bree',               miles: 200,  town: true },
  { name: 'Weathertop',         miles: 430 },
  { name: 'Hoarwell River',     miles: 560,  river: 'hoarwell' },
  { name: 'Trollshaws',         miles: 615 },
  { name: 'Ford of Bruinen',    miles: 660,  river: 'bruinen' },
  { name: 'Rivendell',          miles: 690,  town: true },

  // ── Three paths from Rivendell ──
  // Path 1: Redhorn Pass → Lothlórien
  { name: 'Redhorn Gate',       miles: 770,  altPath: 'redhorn' },
  { name: 'Caradhras Pass',     miles: 870,  altPath: 'redhorn', pass: true },

  // Path 2: Moria → Lothlórien
  { name: 'West-gate of Moria', miles: 770,  altPath: 'moria' },
  { name: 'Khazad-dûm',         miles: 870,  altPath: 'moria' },

  // All three paths converge at Lothlórien (Redhorn/Moria) or Edoras (Gap)
  { name: 'Lothlórien',         miles: 1100, town: true },

  // Path 3: Gap of Rohan (longest route, skips Lothlórien)
  { name: 'Glanduin',           miles: 800,  river: 'glanduin', altPath: 'gap' },
  { name: 'Fords of Isen',      miles: 1500, river: 'isen',     altPath: 'gap' },

  // ── Two paths from Lothlórien ──
  // Path A: Anduin river → Argonath/Rauros → Eastfold → Entwash → Edoras
  { name: 'Argonath',           miles: 1450, altPath: 'anduin' },
  { name: 'Entwash',            miles: 1620, river: 'entwash', altPath: 'anduin' },

  // Path B: Fangorn forest → Westemnet → Edoras
  { name: 'Fangorn',            miles: 1400, altPath: 'fangorn' },

  { name: 'Edoras',             miles: 1700, town: true },
  { name: 'Minas Tirith',        miles: 1990, town: true },

  // ── Three paths into Mordor ──
  // Path A: North through Dead Marshes → Black Gate → Gorgoroth → Mount Doom
  { name: 'Dead Marshes',        miles: 2150, altPath: 'morannon' },
  { name: 'Black Gate',          miles: 2300, altPath: 'morannon' },

  // Path B: East via Minas Morgul → Cirith Ungol → Plateau of Gorgoroth → Mount Doom
  { name: 'Minas Morgul',        miles: 2080, altPath: 'cirith' },
  { name: 'Cirith Ungol',        miles: 2200, altPath: 'cirith' },

  // Path C: South via Poros → Nargil Pass → Nurn → Plateau of Gorgoroth → Mount Doom
  { name: 'Crossings of Poros',  miles: 2110, river: 'poros', altPath: 'nargil' },
  { name: 'Nargil Pass',         miles: 2280, altPath: 'nargil' },
  { name: 'Nurn',                miles: 2500, altPath: 'nargil' },

  // All three converge here
  { name: 'Plateau of Gorgoroth', miles: 2700 },
  { name: 'Mount Doom',           miles: 2900 },
];

// River definitions
const RIVERS = {
  // season: 'rain' rivers drain the wet lowlands of Eriador and run highest in
  // the winter rains; 'melt' rivers come off the mountains and flood in spring.
  brandywine: { width: 220, baseDepth: 3.5, variance: 2.0, maxDepth: 7, season: 'rain' },
  hoarwell:   { width: 180, baseDepth: 4.0, variance: 2.5, maxDepth: 8, season: 'rain' },
  bruinen:    { width: 90,  baseDepth: 2.5, variance: 2.0, maxDepth: 6 },
  glanduin:   { width: 110, baseDepth: 3.5, variance: 2.0, maxDepth: 6, season: 'rain' },
  isen:       { width: 200, baseDepth: 4.5, variance: 2.5, maxDepth: 8, season: 'rain' },
  entwash:    { width: 140, baseDepth: 3.0, variance: 2.0, maxDepth: 6 },
  poros:      { width: 100, baseDepth: 3.0, variance: 2.0, maxDepth: 6 },
  anduin:     { width: 400, baseDepth: 7.0, variance: 2.0, maxDepth: 10 },
};

const TOTAL_MILES = 2900;

// Calendar
const START_DAY = 23, START_YEAR = 3018; // start month lives in G.startMonth (default September)
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTH_DAYS = [31,28,31,30,31,30,31,31,30,31,30,31];

const ILLNESSES = [
  { id: 'fever',       label: 'Marsh Fever',    dmg: 4 },
  { id: 'chill',       label: 'Mountain Chill', dmg: 3 },
  { id: 'infection',   label: 'Wound Infection',dmg: 5 },
  { id: 'exhaustion',  label: 'Exhaustion',     dmg: 2 },
  { id: 'dysentery',   label: 'Dysentery',      dmg: 4 },
  { id: 'typhoid',     label: 'Typhoid',        dmg: 6 },
  { id: 'trench_foot', label: 'Trench Foot',    dmg: 2 },
  { id: 'sleepless',   label: 'Sleepless',      dmg: 1 },
  { id: 'frostbite',   label: 'Frostbite',      dmg: 3 },
  { id: 'broken_arm',  label: 'Broken Arm',     dmg: 1 },
  { id: 'snakebite',   label: 'Adder Bite',     dmg: 3 },
];

// ═══════════════════════════════════════════ BREW STYLES
// Each style travels differently. The numbers multiply the baseline.
//   spoil — how fast quality falls each day
//   heat  — extra sensitivity to hot weather
//   heal  — how much a round restores the party
//   trade — what a jug fetches from traders
const STYLES = {
  'Pale Ale': { spoil: 1.0, heat: 1.0, heal: 1.0, trade: 1.0, desc: 'All-rounder. No strengths, no weaknesses.' },
  'Stout':    { spoil: 0.45,heat: 0.8, heal: 1.0, trade: 0.9, desc: 'Dark and sturdy. Barely spoils on the road.' },
  'Lager':    { spoil: 0.9, heat: 1.0, heal: 1.5, trade: 1.0, desc: 'Crisp and restoring. A round heals the most.' },
  'Wheat':    { spoil: 1.2, heat: 2.0, heal: 1.1, trade: 1.1, desc: 'Light and cloudy, but suffers badly in heat. Cold keeps it perfect.' },
  'Porter':   { spoil: 0.8, heat: 0.9, heal: 1.3, trade: 1.0, desc: 'Sturdy and warming. A good road beer.' },
  'IPA':      { spoil: 1.0, heat: 1.2, heal: 0.8, trade: 1.5, desc: 'Prized by traders — fetches the best price. Bitter, so rounds heal less.' },
};

// Shop prices rise the further you get from the Shire (as on the Oregon Trail).
const TOWN_PRICES = {
  'The Shire': 1.0, 'Bree': 1.2, 'Rivendell': 1.3, 'Lothlórien': 1.4, 'Edoras': 1.6, 'Minas Tirith': 1.8,
};

// Departure months offered at setup (0-indexed).
const DEPART_MONTHS = [
  { mo: 2, label: 'March',     note: 'Cold, wet start and rivers swollen with snowmelt. You reach the mountains in late spring, when the pass is fairly kind.' },
  { mo: 4, label: 'May',       note: 'Easy early going. You cross the mountains in high summer, when the pass is safest — but heat spoils wheat beers and Mordor will be an oven.' },
  { mo: 6, label: 'July',      note: 'Hot and dry: low rivers, good hunting, adders in the grass. The pass is still open when you reach it. Winter finds you in Mordor.' },
  { mo: 8, label: 'September', note: 'As Frodo did. Harvest-time foraging on the road, but you reach Caradhras as winter closes the pass.' },
  { mo: 10,label: 'November',  note: 'Bitter. Snow from the start, little game, and Caradhras at its cruellest. For the brave.' },
];

// The old binary "spyFlag" is now a view of the attention meter, so older
// story code keeps working: reading it asks "are we being followed?", and
// setting it true/false raises or lowers attention.
Object.defineProperty(G, 'spyFlag', {
  get() { return G.attention >= 45; },
  set(v) {
    if (v) G.attention = Math.min(100, Math.max(G.attention + 15, 45));
    else   G.attention = Math.max(0, G.attention - 35);
  },
  enumerable: false,
});
