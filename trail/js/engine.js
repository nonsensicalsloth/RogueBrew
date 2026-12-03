// ═══════════════════════════════════════════ HELPERS
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// ═══════════════════════════════════════════ CALENDAR
function gameDate() {
  let d = (G.day || 1) - 1, mo = G.startMonth, dy = START_DAY, yr = START_YEAR;
  dy += d;
  while (dy > MONTH_DAYS[mo]) { dy -= MONTH_DAYS[mo]; mo++; if (mo > 11) { mo = 0; yr++; } }
  return dy + ' ' + MONTHS[mo] + ' ' + yr;
}

function currentMonth() {
  let d = (G.day || 1) - 1, mo = G.startMonth, dy = START_DAY;
  dy += d;
  while (dy > MONTH_DAYS[mo]) { dy -= MONTH_DAYS[mo]; mo++; if (mo > 11) mo = 0; }
  return mo; // 0-indexed
}

// ═══════════════════════════════════════════ PARTY UTIL
function livingMembers() {
  const out = [];
  if (G.health > 0) out.push({ name: G.playerName, isPlayer: true, health: G.health, maxHealth: G.maxHealth });
  G.companions.forEach(c => { if (c.health > 0) out.push(c); });
  return out;
}

function partySize() { return livingMembers().length; }

function damageRandom(amt) {
  const alive = livingMembers();
  if (!alive.length) return null;
  const v = pick(alive);
  if (v.isPlayer) G.health = Math.max(0, G.health - amt);
  else v.health = Math.max(0, v.health - amt);
  return v;
}

function damageAll(amt) {
  G.health = Math.max(0, G.health - amt);
  G.companions.forEach(c => { if (c.health > 0) c.health = Math.max(0, c.health - amt); });
}

function healAll(amt) {
  G.health = Math.min(G.maxHealth, G.health + amt);
  G.companions.forEach(c => { if (c.health > 0) c.health = Math.min(c.maxHealth, c.health + amt); });
}

function avgHealth() {
  const all = [G.health, ...G.companions.filter(c => c.health > 0).map(c => c.health)];
  if (!all.length) return 0;
  return Math.round(all.reduce((a,b) => a+b, 0) / all.length);
}

function healthLabel() {
  const h = avgHealth();
  if (h >= 85) return 'Good';
  if (h >= 60) return 'Fair';
  if (h >= 35) return 'Poor';
  if (h >  0) return 'Very Poor';
  return 'Dead';
}

// ═══════════════════════════════════════════ BREW
// The keg has two numbers: VOLUME (G.beer, how much is left) and QUALITY
// (G.brewQ, how good it still is). Spills and pours cost volume; heat,
// jostling and time cost quality. The style decides how it travels.
function brewStyle() { return STYLES[(G.brew && G.brew.style) || 'Pale Ale'] || STYLES['Pale Ale']; }

function brewCondition() {
  const p = G.beer;
  if (p >= 85) return { label: 'Brimming',       color: '#5aaa3a' };
  if (p >= 65) return { label: 'Road-Worn',      color: '#9aa030' };
  if (p >= 40) return { label: 'Half-Full',      color: '#c08a2a' };
  if (p >= 20) return { label: 'Diminished',     color: '#c04a2a' };
  if (p > 0)   return { label: 'The Last Drops', color: '#8a2a18' };
  return              { label: 'Empty',          color: '#5a2a18' };
}

function brewQualityLabel() {
  const q = G.brewQ;
  if (q >= 70 && brewConditioning()) return { label: 'Young', color: '#8ab03a' };
  if (q >= 85) return { label: 'Exceptional', color: '#5aaa3a' };
  if (q >= 70) return { label: 'Fine',        color: '#9aa030' };
  if (q >= 50) return { label: 'Drinkable',   color: '#c08a2a' };
  if (q >= 30) return { label: 'Turning',     color: '#c04a2a' };
  return              { label: 'Skunked',     color: '#8a2a18' };
}

// A living member with this trade — including a companion who has taken over
// the lead after the original leader fell (G.leaderRk), so their skill isn't lost.
function memberByRole(rk) {
  const c = G.companions.find(x => x.rk === rk && x.health > 0);
  if (c) return c;
  if (G.leaderRk === rk && G.health > 0) return { name: G.playerName, rk, health: G.health, isPlayer: true };
  return null;
}
function hasLiving(rk) { return !!memberByRole(rk); }

// How a keg really travels:
//  • CONDITIONING — a fresh keg is young. For its first days or weeks on the
//    road it rounds out and gets better. Dark beers take longest; wheat is
//    ready almost at once.
//  • AGE and HEAT — slow, permanent staling. Cool weather, snow and the deep
//    places under the mountains slow it right down; resting in the shade on a
//    hot day halves the heat damage.
//  • SHAKING — rough roads, hard pace and storms stir the keg up. That loss
//    is NOT permanent: rest a day or two and it settles back (faster in a
//    town's cellar). A slow, steady walk lets it settle a little too.
const BREW_COND_DAYS = { 'Stout': 28, 'Porter': 24, 'Lager': 18, 'Pale Ale': 14, 'IPA': 10, 'Wheat': 6 };
function brewConditioning() { return G.beer > 0 && G.day <= (BREW_COND_DAYS[(G.brew && G.brew.style)] || 14); }

// Jostle the keg: quality drops now, but the loss can settle back.
function shakeBrew(n) {
  if (G.beer <= 0 || n <= 0) return 0;
  const before = G.brewQ;
  G.brewQ = clamp(G.brewQ - n, 0, 100);
  G.brewShaken = (G.brewShaken || 0) + (before - G.brewQ);
  G._qCause = 'shaken';
  return before - G.brewQ;
}

function atCellar() {
  return typeof TOWN_STOCK !== 'undefined' && !!TOWN_STOCK[G.location];
}

// One day of the keg sitting on a pony's back (or in a cellar).
function brewDecayDay(travelling) {
  if (G.beer <= 0) return;
  const st = brewStyle();
  const style = G.brew ? G.brew.style : 'Pale Ale';
  const w = G.weather ? G.weather.type : 'clear';
  const cool = w === 'cold' || w === 'snow' || regionKey() === 'dark';
  const bandBefore = G._qBand || brewQualityLabel().label;

  // ageing and heat — permanent
  let age = 0.12 * st.spoil * (cool ? 0.4 : 1);
  let heat = w === 'heat' ? 0.6 * st.heat * (travelling ? 1 : 0.5) : 0;
  if (cool && style === 'Wheat') age = 0;                     // cold keeps a wheat beer perfect
  if (hasLiving('cellarman_c')) { age *= 0.6; heat *= 0.6; }  // the Cellarman keeps it cool and steady
  else if (heat && typeof missed === 'function' && missed('cellarman_c') && !G.pathFlags._missCellar) {
    G.pathFlags._missCellar = true;
    news('Without ' + missed('cellarman_c') + ', nobody remembers to keep the keg in the shade. You can taste it.', 'dim');
  }
  if (heat > age) G._qCause = 'heat'; else if (age) G._qCause = G._qCause || 'age';
  G.brewQ = clamp(G.brewQ - age - heat, 0, 100);

  // shaking — comes back with rest
  let shake = 0;
  if (travelling && G.pace === 'grueling')  shake += 0.9;
  if (travelling && G.pace === 'strenuous') shake += 0.3;
  if (w === 'storm') shake += 0.2;
  if (hasLiving('cooper')) shake *= 0.6;                      // the Cooper lashes it down properly
  if (shake) shakeBrew(shake);
  const settle = !travelling ? (atCellar() ? 7 : 3.5) : G.pace === 'steady' ? 0.3 : 0;
  const back = Math.min(G.brewShaken || 0, settle);
  if (back > 0) { G.brewShaken -= back; G.brewQ = clamp(G.brewQ + back, 0, 100); }

  // conditioning — a young keg comes into its own
  if (brewConditioning()) G.brewQ = clamp(G.brewQ + 11 / (BREW_COND_DAYS[style] || 14), 0, 100);

  brewBandNews(bandBefore, back > 0);
}

// Tell the player when the keg changes, and why — so they can do something about it.
const Q_ORDER = ['Skunked', 'Turning', 'Drinkable', 'Fine', 'Young', 'Exceptional'];
function brewBandNews(before, settled) {
  const after = brewQualityLabel().label;
  G._qBand = after;
  if (after === before || after === 'Young') return;
  const n = G.brew.name, up = Q_ORDER.indexOf(after) > Q_ORDER.indexOf(before);
  if (before === 'Young') news('The ' + n + ' has come into its own on the road. It\'s ' + after.toLowerCase() + ' now — ready to pour.', 'good');
  else if (up) news(settled ? 'The keg has settled after its shaking. The ' + n + ' is ' + after.toLowerCase() + ' again.'
                            : 'The ' + n + ' is ' + after.toLowerCase() + ' again.', 'good');
  else {
    const why = { heat: 'The heat is getting into the keg. Rest in the shade through hot days, and keep moving when it\'s cool.',
                  shaken: 'The keg\'s been shaken about and the beer is cloudy and lively. A day or two of rest will let it settle.',
                  spill: 'Water and grit got into the keg.',
                  age: 'It\'s been a long time in the keg.' }[G._qCause || 'age'];
    news('The ' + n + ' has gone from ' + before.toLowerCase() + ' to ' + after.toLowerCase() + '. ' + why, after === 'Turning' || after === 'Skunked' ? 'bad' : 'dim');
  }
  G._qCause = null;
}

// Lose volume (and optionally quality) from the keg. Returns amount lost.
function spillBrew(vol, qual) {
  const before = G.beer;
  G.beer = Math.max(0, G.beer - vol);
  if (qual) { G.brewQ = clamp(G.brewQ - qual, 0, 100); G._qCause = 'spill'; }
  return before - G.beer;
}

// Pour the party a round. Once per day. Returns a log line, or null if not possible.
const ROUND_COST = 3;
function canPourRound() { return G.beer >= ROUND_COST && G.lastRoundDay !== G.day; }
function pourRound() {
  if (!canPourRound()) return null;
  const st = brewStyle();
  const qf = 0.5 + G.brewQ / 200;          // 0.5 (skunked) .. 1.0 (perfect)
  const heal = Math.round(5 * st.heal * qf);
  const mor  = Math.round(10 + G.brewQ / 8);
  G.beer -= ROUND_COST;
  G.lastRoundDay = G.day;
  G.roundsPoured++;
  healAll(heal);
  changeMorale(mor);
  Object.keys(G.illnesses).forEach(n => { if (G.illnesses[n] === 'sleepless') delete G.illnesses[n]; });
  const q = brewQualityLabel().label.toLowerCase();
  const lines = {
    exceptional: 'The ' + G.brew.name + ' pours clear and golden. Nobody speaks for a while.',
    fine:        'A good round. Songs start up around the fire.',
    drinkable:   'Not what it was in the Shire, but it warms the belly.',
    turning:     'A little sour now. Nobody complains out loud.',
    skunked:     'It has gone badly off. They drink it anyway, for the sake of home.',
  };
  if (G.roundsPoured === 1) addNote('first poured by a campfire, far from home');
  return (lines[q] || lines.fine) + ' +' + heal + ' health, morale up. −' + ROUND_COST + '% brew.';
}

// What a 5% jug fetches from a trader.
const JUG = 5;
function jugPrice() {
  return Math.max(2, Math.round(12 * brewStyle().trade * (0.4 + G.brewQ / 125)));
}

// ═══════════════════════════════════════════ COMBAT STRENGTH
// How well the party can fight right now. Preparation matters: blades,
// arrows, allies, health and morale all count, and every fighter you lose
// makes the next fight harder.
//
// Rough scale: a fresh party of six with two blades and a full quiver is
// about 6. Enemies: brigands 3, road ambush 5, orcs 6, Uruk-hai 9.
function fighters() { return livingMembers().filter(m => m.health >= 25); }

function partyMight() {
  const fit = fighters();
  const n = fit.length;
  if (!n) return 0.5;
  const hp = fit.reduce((s, m) => s + m.health, 0) / n / 100;
  const blades = G.supplies.blades + (G.pathFlags.dunedainSwords ? 2 : 0);
  const armed = Math.min(n, blades);
  let might = n * 0.5 + armed * 0.6;
  if (G.pathFlags.dunedainSwords)   might += 1;    // old blades of Westernesse
  if (G.supplies.arrows >= 10)      might += 1;
  if (G.pathFlags.metStrider)       might += 1;
  if (G.pathFlags.rohirrimEscort)   might += 1.5;
  might *= (0.6 + 0.4 * hp) * (0.75 + G.morale / 200);
  return Math.round(might * 10) / 10;
}

function mightLabel(m) {
  m = m == null ? partyMight() : m;
  if (m >= 7)   return 'Formidable';
  if (m >= 5)   return 'Strong';
  if (m >= 3.5) return 'Fair';
  if (m >= 2)   return 'Weak';
  return 'Helpless';
}

// Chance of winning a fight against an enemy of the given strength.
function fightOdds(enemy) { const m = partyMight(); return clamp(m / (m + enemy), 0.05, 0.95); }

function oddsNote(enemy) {
  const p = fightOdds(enemy);
  const word = p >= 0.7 ? 'good odds' : p >= 0.5 ? 'even odds' : p >= 0.3 ? 'poor odds' : 'grim odds';
  return word + ' (' + Math.round(p * 100) + '%)';
}

// Resolve a fight. Returns 'rout' (clean win), 'win', 'costly' or 'grim'.
// Fights use up a few arrows if you have them.
function resolveFight(enemy) {
  const p = fightOdds(enemy);
  if (G.supplies.arrows > 0) G.supplies.arrows = Math.max(0, G.supplies.arrows - rand(2, 5));
  const r = Math.random();
  // Fighting is loud — unless nobody gets away to tell of it
  const out = r < p * 0.45 ? 'rout' : r < p ? 'win' : r < p + (1 - p) * 0.65 ? 'costly' : 'grim';
  const noise = { rout: 0, win: 4, costly: 8, grim: 10 }[out];
  changeAttention(noise);
  if (out === 'rout') news('Not one of them got away to tell of it. The Enemy is none the wiser.', 'good');
  return out;
}

// Damage multiplier for passive encounters (wolves, orc scouts...).
function mightScale() { return clamp(5.5 / Math.max(partyMight(), 1), 0.5, 1.6); }

// ═══════════════════════════════════════════ THE ENEMY'S ATTENTION
// One visible meter instead of a hidden flag. Spies, brigands, loud fights,
// main roads and gossipy towns raise it. Leaving the road, fog and rain,
// cold camps, Rangers and elven lands lower it. The higher it is, the more
// often you're ambushed and the worse it gets.
function changeAttention(n) { G.attention = clamp(Math.round((G.attention + n) * 10) / 10, 0, 100); }

function attentionLabel(a) {
  a = a == null ? G.attention : a;
  if (a >= 70) return 'Hunted';
  if (a >= 45) return 'Followed';
  if (a >= 20) return 'Noticed';
  return 'Unseen';
}

function attentionDay() {
  const flavor = G.currentRoute && G.currentRoute.modifier ? G.currentRoute.modifier.flavor : 'road';
  let d = -0.5;                                         // trails go cold, slowly
  if (flavor === 'road') d += 1.7;                      // main roads are watched
  else if (flavor === 'dark') d -= 1.5;                 // few eyes underground
  else d -= 0.7;                                        // wild country, forests, marshes
  const w = G.weather ? G.weather.type : 'clear';
  if (w === 'fog' || w === 'rain' || w === 'storm' || w === 'snow') d -= 1;
  if (G.coldCamp) d -= 3;
  if (G.pathFlags.metStrider) d -= 0.7;                 // he knows the hidden paths
  if (G.pathFlags.inMordor) d += 3;                     // the Eye
  changeAttention(d);
}

// ═══════════════════════════════════════════ RANGER FRIENDS
// Befriend a Ranger early and they keep an eye on you: they may turn up at
// river crossings to guide you, or on the road with news. Strangers are rare.
const RANGER_NAMES = ['Halbarad', 'Dírhael', 'Belegorn', 'Arahael', 'Maldor'];
function rangerFriend() { return G.pathFlags.rangerFriend || (G.pathFlags.metStrider ? 'Strider' : null); }
function befriendRanger() {
  if (!G.pathFlags.rangerFriend) G.pathFlags.rangerFriend = pick(RANGER_NAMES);
  return G.pathFlags.rangerFriend;
}

// ═══════════════════════════════════════════ MORALE
function changeMorale(n) {
  if (n < 0 && hasLiving('taproom_hand')) n *= 0.75;          // a joke, a song, a story: the Taproom Hand keeps spirits up
  G.morale = clamp(Math.round(G.morale + n), 0, 100);
}
function moraleLabel() {
  const m = G.morale;
  if (m >= 75) return 'High';
  if (m >= 50) return 'Steady';
  if (m > 20) return 'Low';
  return 'Despairing';                 // the danger zone: stay here too long and the company gives up
}

function addNote(n) { if (!G.tastingNotes.includes(n)) G.tastingNotes.push(n); }

// ═══════════════════════════════════════════ ILLNESS
function infectRandom(illnessId) {
  const alive = livingMembers();
  if (!alive.length) return null;
  const t = pick(alive);
  if (!G.illnesses[t.name]) {
    G.illnesses[t.name] = illnessId;
    return t.name;
  }
  return null;
}

function tickIllnesses() {
  Object.entries(G.illnesses).forEach(([name, id]) => {
    const ill = ILLNESSES.find(i => i.id === id);
    if (!ill) return;
    const dmg = ill.dmg * ILLNESS_DMG_SCALE;
    const nonFatal = INJURIES.includes(ill.id);        // a broken arm weakens you; it doesn't kill you
    const after = (h) => Math.max(nonFatal ? Math.min(h, INJURY_FLOOR) : 0, h - dmg);
    if (name === G.playerName) {
      G.health = after(G.health);
    } else {
      const c = G.companions.find(c => c.name === name);
      if (c && c.health > 0) c.health = after(c.health);
    }
  });
}

function useAthelas(name) {
  if (G.supplies.athelas < 1) return false;
  if (!G.illnesses[name]) return false;
  G.supplies.athelas--;
  delete G.illnesses[name];
  if (name === G.playerName) G.health = Math.min(G.maxHealth, G.health + 15);
  else {
    const c = G.companions.find(c => c.name === name);
    if (c) c.health = Math.min(c.maxHealth, c.health + 15);
  }
  return true;
}

// ═══════════════════════════════════════════ WEATHER
// ═══════════════════════════════════════════ SEASONS
// The month you leave in matters. Every month has its own weather, the
// region you're in shifts it (mountains run cold, Mordor runs hot), rivers
// swell with spring snowmelt and drop in late summer, and game is scarce
// in winter. Caradhras is gentle in summer and murderous in winter.
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function seasonOf(mo) {
  if (mo === 11 || mo <= 1) return 'winter';
  if (mo <= 4) return 'spring';
  if (mo <= 7) return 'summer';
  return 'autumn';
}

function seasonLabel(mo) {
  mo = mo == null ? currentMonth() : mo;
  const s = seasonOf(mo);
  const first = { winter: 11, spring: 2, summer: 5, autumn: 8 }[s];
  const pos = (mo - first + 12) % 12;
  if (pos === 1) return (s === 'winter' || s === 'summer') ? 'Mid' + s : 'Mid-' + s;
  return (pos === 0 ? 'Early ' : 'Late ') + s;
}

// Chance of each weather type by month (the rest is clear).
const CLIMATE = [
  /* Jan */ { cold: .35, snow: .30, rain: .05, fog: .05 },
  /* Feb */ { cold: .30, snow: .25, rain: .10, fog: .05 },
  /* Mar */ { cold: .15, snow: .08, rain: .25, storm: .05, fog: .07 },
  /* Apr */ { rain: .28, storm: .07, cold: .05, fog: .07 },
  /* May */ { rain: .18, storm: .08, heat: .05, fog: .03 },
  /* Jun */ { rain: .10, storm: .08, heat: .18 },
  /* Jul */ { rain: .06, storm: .10, heat: .30 },
  /* Aug */ { rain: .06, storm: .08, heat: .28 },
  /* Sep */ { rain: .14, storm: .06, heat: .08, fog: .05 },
  /* Oct */ { rain: .22, storm: .05, cold: .10, fog: .10, snow: .02 },
  /* Nov */ { rain: .15, cold: .25, snow: .12, fog: .08 },
  /* Dec */ { cold: .32, snow: .28, rain: .06, fog: .05 },
];

const WEATHER_TYPES = {
  clear: { type: 'clear', label: 'Clear', dmg: 0 },
  rain:  { type: 'rain',  label: 'Rain',  dmg: 0 },
  storm: { type: 'storm', label: 'Storm', dmg: 2 },
  heat:  { type: 'heat',  label: 'Hot',   dmg: 1 },
  cold:  { type: 'cold',  label: 'Cold',  dmg: 1 },
  snow:  { type: 'snow',  label: 'Snow',  dmg: 2 },
  fog:   { type: 'fog',   label: 'Fog',   dmg: 0 },
};

// Where the weather is happening: the scenery key of the current leg.
function regionKey() {
  return typeof Scene !== 'undefined' ? Scene.currentKey() : 'shire';
}

function climateNow() {
  const mo = currentMonth();
  const c = Object.assign({ rain: 0, storm: 0, heat: 0, cold: 0, snow: 0, fog: 0 }, CLIMATE[mo]);
  const reg = regionKey();
  if (reg === 'mountain') {
    c.heat = 0;
    if (mo < 5 || mo > 7) { c.snow += c.rain + 0.10; c.rain = 0; }   // rain falls as snow up high
    c.cold += 0.15;
  } else if (reg === 'mordor') {
    c.heat += 0.20; c.snow = 0; c.rain *= 0.2; c.storm *= 0.5; c.cold *= 0.3; c.fog = 0;
  } else if (reg === 'marsh') {
    c.fog += 0.15; c.rain += 0.05;
  } else if (reg === 'forest') {
    c.heat *= 0.5; c.fog += 0.03;
  }
  return c;
}

function rollWeather() {
  if (regionKey() === 'dark') { G.weather = Object.assign({}, WEATHER_TYPES.clear, { label: 'Underground' }); return; }
  const c = climateNow();
  let r = Math.random();
  for (const k of ['snow', 'cold', 'storm', 'rain', 'heat', 'fog']) {
    if (r < c[k]) { G.weather = Object.assign({}, WEATHER_TYPES[k]); return; }
    r -= c[k];
  }
  G.weather = Object.assign({}, WEATHER_TYPES.clear);
}

// Rivers run high with spring snowmelt and low at the end of summer (feet).
const RIVER_SEASON = [-0.3, -0.2, 0.6, 1.2, 0.9, 0.3, -0.3, -0.6, -0.5, 0, 0.2, -0.2];
// Lowland rivers of Eriador: high with the late-autumn and winter rains, low in high summer.
const RIVER_RAIN_SEASON = [0.9, 0.7, 0.4, 0.1, -0.2, -0.5, -0.7, -0.6, -0.2, 0.4, 0.9, 1.1];

// How much game there is to hunt (1 = normal).
function gameAbundance() {
  return { winter: 0.55, spring: 0.9, summer: 1.15, autumn: 1.0 }[seasonOf(currentMonth())];
}

// How dangerous the high passes are this month (1 = autumn/spring baseline).
function passDanger(mo) {
  mo = mo == null ? currentMonth() : mo;
  if (mo >= 5 && mo <= 7) return 0.15;   // Jun–Aug
  if (mo === 4 || mo === 8) return 0.5;  // May, Sep
  if (mo === 3 || mo === 9) return 1.0;  // Apr, Oct
  return 1.6;                            // Nov–Mar
}

// ═══════════════════════════════════════════ WHERE IN MIDDLE-EARTH
// The land you're in decides which encounters make sense: no orcs in the
// Shire, no farmers in the empty Lone-lands, no Rangers of the North in Rohan.
const LAND_OF = {
  'The Shire': 'shire', 'Brandywine River': 'shire', 'Bree': 'shire',
  'Weathertop': 'eriador', 'Hoarwell River': 'eriador', 'Ford of Bruinen': 'eriador', 'Rivendell': 'eriador',
  'Redhorn Gate': 'mountains', 'Caradhras Pass': 'mountains', 'West-gate of Moria': 'mountains', 'Khazad-dûm': 'moria',
  'Glanduin': 'dunland', 'Fords of Isen': 'dunland',
  'Lothlórien': 'rhovanion', 'Argonath': 'rhovanion', 'Fangorn': 'rhovanion',
  'Entwash': 'rohan', 'Edoras': 'rohan', 'Minas Tirith': 'rohan',
  'Dead Marshes': 'wilds', 'Black Gate': 'wilds',
  'Minas Morgul': 'ithilien', 'Crossings of Poros': 'ithilien',
};
function landOf() {
  const reg = regionKey();
  if (G.pathFlags.inMordor || reg === 'mordor') return 'mordor';
  if (reg === 'dark') return 'moria';
  const leg = G.trail && G.trail.length ? G.trail[G.trail.length - 1] : null;
  const place = leg && !leg.done ? leg.to : G.location;
  return LAND_OF[place] || 'wilds';
}
const SETTLED = ['shire', 'rohan'];               // farms, bridges, peddlers, inns

// A head start on a shorter road (instead of rewinding the calendar).
function shortcut(days, to) {
  const t = LANDMARKS.find(l => l.name === to);
  const ahead = Math.round(days * PACE.steady.miles);
  G.miles = t ? Math.min(G.miles + ahead, t.miles - 1) : G.miles + ahead;
}

// ═══════════════════════════════════════════ NEWS
// Things that happen during a day (someone falls ill, recovers...) are
// queued here and logged by the game after the day ends.
function news(text, cls) { (G._news = G._news || []).push([text, cls || '']); }
function takeNews() { const n = G._news || []; G._news = []; return n; }

// ═══════════════════════════════════════════ ILLNESS — CAUSED BY CONDITIONS
// Each person rolls every day. Their chance rises with poor health, thin
// rations, hunger, bad weather, a hard pace and low morale — so when
// someone falls ill, you can usually see why.
// Difficulty dial: tuned so a cautious Head Brewer reaches Mount Doom about
// 8 times in 10 (measured with the careful test bot).
// Injuries hurt and slow you, but on their own can't take anyone below
// INJURY_FLOOR health. Only a wound gone bad (infection) can kill.
const INJURIES = ['broken_arm', 'snakebite', 'frostbite', 'trench_foot'];
const INJURY_FLOOR = 5;
const INJURY_EVENTS = ['blisters', 'broken_arm', 'twisted_ankle', 'adder_bite'];   // never named as a cause of death
const ILLNESS_SCALE = 1.9;          // how often people fall ill
const ILLNESS_DMG_SCALE = 1.0;      // how hard each day of illness hits
function illnessRisk(m) {
  let p = 0.002;
  p += (1 - clamp(m.health, 0, 100) / 100) * 0.012;
  if (G.rations === 'bare') p += 0.006; else if (G.rations === 'meager') p += 0.002;
  if (G.supplies.food === 0) p += 0.015;
  const w = G.weather ? G.weather.type : 'clear';
  if (w === 'cold' || w === 'snow') p += 0.004;
  if (w === 'rain' || w === 'storm') p += 0.003;
  if (G.pace === 'grueling') p += 0.004; else if (G.pace === 'strenuous') p += 0.0015;
  if (G.morale < 30) p += 0.004;
  return Math.min(p * ILLNESS_SCALE, 0.035);
}

// What they catch depends on why.
function likelyIllness() {
  const w = G.weather ? G.weather.type : 'clear';
  const reg = regionKey();
  const opts = [['dysentery', 2], ['fever', 1], ['typhoid', 0.5]];
  if (w === 'cold' || w === 'snow' || reg === 'mountain') opts.push(['chill', 4]);
  if (w === 'snow') opts.push(['frostbite', 2]);
  if (reg === 'marsh' || w === 'rain' || w === 'storm') opts.push(['fever', 3]);
  if (w === 'heat' || seasonOf(currentMonth()) === 'summer') opts.push(['dysentery', 3], ['typhoid', 1]);
  if (G.supplies.food === 0 || G.rations === 'bare') opts.push(['dysentery', 2]);
  if ((w === 'rain' || w === 'storm') && G.pace !== 'steady') opts.push(['trench_foot', 2]);
  if (G.pace === 'grueling') opts.push(['exhaustion', 3]);
  const total = opts.reduce((s, o) => s + o[1], 0);
  let r = Math.random() * total;
  for (const [id, wt] of opts) { r -= wt; if (r <= 0) return id; }
  return 'dysentery';
}

function rollIllnesses() {
  livingMembers().forEach(m => {
    if (G.illnesses[m.name]) return;
    if (Math.random() < illnessRisk(m)) {
      const id = likelyIllness();
      G.illnesses[m.name] = id;
      const ill = ILLNESSES.find(i => i.id === id);
      news(m.name + ' has ' + ill.label.toLowerCase() + '.', 'bad');
    }
  });
}

const FOOD_HELPS = ['fever', 'chill', 'exhaustion', 'dysentery', 'typhoid', 'sleepless'];
// People get better on their own — faster with rest, and good food helps with sickness.
function rollRecoveries(resting) {
  Object.keys(G.illnesses).forEach(name => {
    const id = G.illnesses[name];
    if (id === 'infection') { if (Math.random() < (resting ? 0.06 : 0.02)) { delete G.illnesses[name]; news(name + '\'s wound is finally clean.', 'good'); } return; }
    let p = id === 'broken_arm' ? 0.035 : 0.07;
    // Good food helps the body fight off sickness — it doesn't set bones or
    // close wounds. Injuries mend with rest (and athelas) whatever you eat.
    if (FOOD_HELPS.includes(id)) { if (G.rations === 'filling') p += 0.03; else if (G.rations === 'bare') p -= 0.03; }
    if (resting) p += 0.20;
    if (G.pace === 'grueling' && !resting) p -= 0.03;
    if (G.supplies.food === 0) p = 0.01;
    if (Math.random() < p) {
      const ill = ILLNESSES.find(i => i.id === id);
      delete G.illnesses[name];
      news(name + ' has recovered from ' + (ill ? ill.label.toLowerCase() : 'illness') + '.', 'good');
    }
  });
}

// ═══════════════════════════════════════════ DAYS & FOOD
// Any code may advance G.day (detours, waiting at fords, resting...). The
// party eats for every day that passes, however it passed: settleDays()
// catches up on the days since the last meal. Inns and elven halls feed
// you for free (G.freeMeals, set when you take a "no food cost" stay).
// ═══════════════════════════════════════════ A GUARDED ROAD
// When someone promises to keep the road clear (Gondor's soldiers, a Ranger
// you saved), they really do: for a stretch of road, spies, ambushes,
// brigands, thieves and orc scouts are dealt with before they reach you —
// and you're told when it happens, so you know the choice mattered.
const GUARDED_OFF = ['thief', 'orc_scouts', 'black_rider', 'orc_tracks'];
function guardRoad(who, miles) { G.pathFlags.guard = { who, until: G.miles + miles }; }
function guardActive() { const g = G.pathFlags && G.pathFlags.guard; return g && G.miles < g.until ? g : null; }
function guardTick() {
  const g = G.pathFlags.guard;
  if (g && !g.ended && G.miles >= g.until) { g.ended = true; news(g.who.charAt(0).toUpperCase() + g.who.slice(1) + ' turn back here. The road ahead is yours alone again.', 'dim'); }
}

// ═══════════════════════════════════════════ CARRYING
// Like the Oregon Trail wagon, you can only carry so much food. The hobbits
// carry a little themselves; each pack pony carries more. Ponies are your
// wagon: buy more to carry more, and losing one hurts.
const CARRY = { party: 120, pony: 180 };
function carryCap(ponies) {
  const p = ponies == null ? G.supplies.ponies : ponies;
  return CARRY.party + p * CARRY.pony;
}
function foodRoom() { return Math.max(0, carryCap() - G.supplies.food); }
// Leave behind whatever won't fit (after losing a pony, or a gift too big to carry)
function enforceCarry() {
  const over = G.supplies.food - carryCap();
  if (over > 0) {
    G.supplies.food -= over;
    news('You can\'t carry it all. ' + over + ' lbs of food left by the road' + (G.supplies.ponies ? '.' : ' — with no ponies, only what you can carry on your backs.'), 'bad');
  }
  return Math.max(0, over);
}

function settleDays(travelFoodMult) {
  if (G._fedDay == null) G._fedDay = G.day;
  let mult = travelFoodMult || 1;
  let travelling = !!travelFoodMult;
  while (G._fedDay < G.day) {
    G._fedDay++;
    upkeepDay(mult, travelling);
    mult = 1; travelling = false;
  }
}

function upkeepDay(foodMult, travelling) {
  enforceCarry();
  if (G.freeMeals > 0) {
    G.freeMeals--;            // fed at an inn or by the elves
  } else {
    const perPerson = RATIONS[G.rations].lbs * foodMult;
    const consumed = Math.round(perPerson * partySize());
    G.supplies.food = Math.max(0, G.supplies.food - consumed);
  }

  // Warn before it's too late — the way the Oregon Trail's food line went red
  const perDay = Math.max(1, RATIONS[G.rations].lbs * partySize());
  const daysLeft = G.supplies.food / perDay;
  const band = daysLeft <= 3 ? 3 : daysLeft <= 7 ? 7 : 0;
  if (band && G.supplies.food > 0 && G._foodWarn !== band) {
    news(band === 3 ? 'Food is almost gone: about ' + Math.max(1, Math.floor(daysLeft)) + ' day' + (Math.floor(daysLeft) === 1 ? '' : 's') + ' left. Hunt, buy, or cut the rations.'
                    : 'Food is running low: about a week left at these rations.', 'bad');
    G._foodWarn = band;
  } else if (!band) G._foodWarn = 0;

  if (G.supplies.food === 0) {
    G.starveDays++;
    damageAll(4 + G.starveDays * 2);
    changeMorale(-5);
  } else {
    G.starveDays = 0;
    const rmod = RATIONS[G.rations].healthMod;
    if (rmod > 0) {                                   // full meals rebuild strength — but only for those who aren't sick or hurt
      if (!G.illnesses[G.playerName] && G.health > 0) G.health = Math.min(G.maxHealth, G.health + rmod);
      G.companions.forEach(c => { if (c.health > 0 && !G.illnesses[c.name]) c.health = Math.min(c.maxHealth, c.health + rmod); });
    }
    else if (rmod < 0) damageAll(-rmod);
    changeMorale(G.rations === 'filling' ? 0.5 : G.rations === 'bare' ? -2 : 0);
  }

  brewDecayDay(travelling);
}

// ═══════════════════════════════════════════ THE TRAVEL TICK — ONE DAY
// This is the heart of the game. Called once per day of travel.
function travelDay() {
  guardTick();
  G.day += 1;
  let miles = PACE[G.pace].miles;
  if (G.morale < 30) miles = Math.round(miles * 0.8);          // dragging feet
  if (G.supplies.ponies <= 0) miles = Math.round(miles * 0.85); // carrying everything yourselves
  G.miles += miles;

  settleDays(PACE[G.pace].foodMult);

  // Pace strain
  if (G.pace === 'grueling') {
    damageAll(1);
    changeMorale(-1.5);
  } else if (G.pace === 'strenuous') {
    changeMorale(-0.5);
  }

  // Weather changes every few days, following the month and region.
  // Moving into a new kind of country (or underground) changes it at once:
  // it never rains in Moria, and you don't carry a Shire heatwave into the mountains.
  const reg = regionKey();
  if (!G.weather || reg !== G._wxRegion || reg === 'dark' || Math.random() < 0.35) rollWeather();
  G._wxRegion = reg;
  if (G.weather && G.weather.dmg) damageAll(G.weather.dmg);
  if (G.weather && (G.weather.type === 'storm' || G.weather.type === 'snow')) changeMorale(-1);
  if (G.weather && G.weather.type === 'clear') changeMorale(0.3);

  // Illness: caused by conditions, and people recover on their own
  tickIllnesses();
  rollRecoveries(false);
  rollIllnesses();
  const sick = Object.keys(G.illnesses).length;
  if (sick) changeMorale(-0.5 * sick);

  // Slow natural recovery when well-fed & not strained (none in a cold camp)
  if (G.supplies.food > 0 && G.pace !== 'grueling' && sick === 0 && !G.coldCamp) {
    healAll(G.morale >= 75 ? 3 : 2);
  }
  if (G.coldCamp) {
    changeMorale(-1);
    if (G.weather && (G.weather.type === 'cold' || G.weather.type === 'snow')) damageAll(1);
  }

  attentionDay();
  moraleDay();

  checkDeaths();
}

// ═══════════════════════════════════════════ LOSING HEART
// A company can give up. If morale stays at 20 or below (Despairing) for
// ten days running, they turn back for the Shire. You're warned when it
// first gets that low, and again the day before they give up.
const HEART_FLOOR = 20, HEART_DAYS = 10;
// The road wears on you: every day morale drifts a little toward the middle,
// so good food and fair weather keep spirits up but can't pin them at the top,
// and a death or a run of hardships really tells.
// The fewer of you there are, the lower spirits settle: a full company of six
// drifts toward 51, a company of three toward about 32. Despair is how a
// journey that's going badly finally ends.
const MORALE_DRIFT = 0.05;
function moraleHome() { return 13 + 38 * partySize() / (1 + G.companions.length); }
function moraleDay() {
  if (G.gameOver || window._pendingMoraleBreak) return;
  if (G.miles >= TOTAL_MILES) { G.despairDays = 0; return; }     // they made it — nobody gives up at the Mountain
  G.morale = clamp(G.morale + (moraleHome() - G.morale) * MORALE_DRIFT, 0, 100);
  if (G.morale > HEART_FLOOR) { G.despairDays = 0; return; }
  G.despairDays = (G.despairDays || 0) + 1;
  if (G.despairDays === 1) news('The company is close to giving up. Rest, eat well, find something to lift them — or they will turn for home.', 'bad');
  else if (G.despairDays === Math.ceil(HEART_DAYS / 2)) news('Days of grim silence. The company is still walking, but only just. A rest, a good meal, a bit of luck — anything would help.', 'bad');
  else if (G.despairDays === HEART_DAYS - 1) news('Hardly anyone is speaking. One more day like this and they will turn back.', 'bad');
  else if (G.despairDays >= HEART_DAYS) window._pendingMoraleBreak = true;
}

// Deaths are queued so two deaths on the same day are both announced.
// Setting window._pendingDeath = name (as some route handlers do) queues it.
window._deathQueue = [];
Object.defineProperty(window, '_pendingDeath', {
  get() { return window._deathQueue[0] || null; },
  set(v) {
    if (!v || window._deathQueue.includes(v)) return;
    if (!G.causes[v]) G.causes[v] = causeFor(v);
    window._deathQueue.push(v);
    changeMorale(-25);
  },
  configurable: true,
});
window._pendingPlayerDeath = false;

function causeFor(name) {
  if (G.starveDays > 0) return 'Starvation';
  if (G.lastHarm && G.lastHarm.day >= G.day - 1) return G.lastHarm.title;
  const ill = G.illnesses[name] && ILLNESSES.find(i => i.id === G.illnesses[name]);
  if (ill && !INJURIES.includes(ill.id)) return ill.label;     // nobody dies of a broken arm
  return 'The hardships of the road';
}

function partyHealthTotal() { return G.health + G.companions.reduce((s, c) => s + Math.max(0, c.health), 0); }

function checkDeaths() {
  G.companions.forEach(c => {
    if (c.health <= 0 && c.status !== 'dead') {
      c.status = 'dead';
      G.causes[c.name] = causeFor(c.name);
      if (G.illnesses[c.name]) delete G.illnesses[c.name];
      window._pendingDeath = c.name;
    }
  });
  // Ent draught auto-trigger: if player health below 25 in Mordor and draught
  // hasn't been used yet, drink it. Full party heal.
  if (G.pathFlags.inMordor && G.pathFlags.entDraught && !G.pathFlags.entDraughtUsed
      && G.health > 0 && G.health < 25) {
    G.pathFlags.entDraughtUsed = true;
    G.health = G.maxHealth;
    G.companions.forEach(c => { if (c.health > 0) c.health = c.maxHealth; });
    window._entDraughtFired = true;
  }
  if (G.health <= 0 && !G.gameOver && !window._pendingPlayerDeath) {
    G.causes[G.playerName] = causeFor(G.playerName);
    if (G.illnesses[G.playerName]) delete G.illnesses[G.playerName];
    window._pendingPlayerDeath = true;            // the game decides: someone carries on, or it's over
  }
}

// ═══════════════════════════════════════════ LANDMARK DETECTION
// We aim for G.targetLandmarkName. When G.miles >= target.miles, we arrive.
function landmarkReached() {
  const target = LANDMARKS.find(l => l.name === G.targetLandmarkName);
  if (!target) return null;
  if (G.miles >= target.miles) {
    G.miles = target.miles; // snap
    G.location = target.name;
    return target;
  }
  return null;
}

function nextLandmark() {
  return LANDMARKS.find(l => l.name === G.targetLandmarkName) || null;
}

function milesToNext() {
  const n = nextLandmark();
  return n ? Math.max(0, n.miles - G.miles) : 0;
}

// ═══════════════════════════════════════════ RIVERS
// Roll a fresh depth for a river. Depth fluctuates with a random walk.
// Weather modifies the roll — storms/rain raise depth, heat lowers it.
function rollRiverDepth(riverId, currentDepth) {
  const r = RIVERS[riverId];
  if (!r) return 3;
  const curve = r.season === 'rain' ? RIVER_RAIN_SEASON : RIVER_SEASON;
  const target = r.baseDepth + curve[currentMonth()];   // winter rains or spring snowmelt
  let base = currentDepth != null ? currentDepth : target;
  // Random drift toward the season's normal depth
  const drift = (target - base) * 0.3;
  // Random perturbation
  const noise = (Math.random() - 0.5) * r.variance;
  // Weather influence
  let weather = 0;
  if (G.weather) {
    if (G.weather.type === 'storm') weather = 1.5;
    else if (G.weather.type === 'rain') weather = 0.7;
    else if (G.weather.type === 'heat') weather = -0.5;
    else if (G.weather.type === 'snow') weather = -0.3;
  }
  // Now and then a bad storm upstream puts the river in spate — more likely
  // when it's storming here too. Waiting lets it fall back over a few days.
  const storming = G.weather && G.weather.type === 'storm';
  const spate = (currentDepth == null && Math.random() < 0.07) || (storming && Math.random() < 0.35);
  if (spate) weather += 2 + Math.random();
  G.pathFlags[riverId + 'Spate'] = spate;
  let next = base + drift + noise + weather;
  return clamp(Math.round(next * 10) / 10, 1, r.maxDepth);
}

// What a bad crossing costs on top of each river's own toll, by depth.
// Under 4 ft it's packs and bruises. From 4 ft the current can roll a pony
// over and take it, load and all. From 5 ft — spring floods, well over a
// hobbit's head — someone can be swept away. Floating the keg across or
// following a guide's line keeps everyone out of the deep channel.
function deepWater(depth, river) {
  if (G.pathFlags._fordSafe) return;
  if (depth >= 4 && G.supplies.ponies > 0 && Math.random() < (depth >= 5 ? 0.5 : 0.35)) {
    G.supplies.ponies--;
    const lost = rand(15, 35);
    G.supplies.food = Math.max(0, G.supplies.food - lost);
    UI.log('The current rolled a pony over and carried it off downstream, load and all. −1 pony · −' + lost + ' lbs food.', 'bad');
  }
  if (depth >= 5 && Math.random() < (depth >= 6 ? 0.2 : 0.12)) {
    // the weakest of them is the one who can't keep their feet
    const alive = G.companions.filter(c => c.health > 0).sort((a, b) => a.health - b.health);
    if (alive.length) {
      const d = alive[0];
      d.health = 0; d.status = 'dead';
      G.causes[d.name] = 'Drowned in the ' + river;
      G.lastHarm = { title: 'Drowned in the ' + river, day: G.day };
      UI.log(d.name + ' lost their footing in the deepest channel and went under. They did not come up.', 'bad');
      window._pendingDeath = d.name;
    }
  }
}

// Warning for a ford's menu note, so deep water never surprises anyone
function deepWarn(depth) {
  return depth >= 4 ? ' · could lose a pony' : '';
}

// Risk of fording at a given depth — returns probability of a bad outcome
function fordRisk(depth) {
  // River-crossing screen options (float, guide) decide the outcome themselves.
  if (G.pathFlags._fordRiskOverride != null) return G.pathFlags._fordRiskOverride;
  // <2 ft: 5%, 3 ft: 15%, 4 ft: 30%, 5 ft: 50%, 6+ ft: 70%+
  if (depth < 2) return 0.05;
  if (depth < 3) return 0.12;
  if (depth < 4) return 0.22;
  if (depth < 5) return 0.38;
  if (depth < 6) return 0.55;
  return 0.75;
}
