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
  if (q >= 85) return { label: 'Exceptional', color: '#5aaa3a' };
  if (q >= 70) return { label: 'Fine',        color: '#9aa030' };
  if (q >= 50) return { label: 'Drinkable',   color: '#c08a2a' };
  if (q >= 30) return { label: 'Turning',     color: '#c04a2a' };
  return              { label: 'Skunked',     color: '#8a2a18' };
}

function hasLiving(rk) { return G.companions.some(c => c.rk === rk && c.health > 0); }

// One day of the keg sitting on a pony's back.
function brewDecayDay(travelling) {
  if (G.beer <= 0) return;
  const st = brewStyle();
  const w = G.weather ? G.weather.type : 'clear';
  let loss = 0.12 * st.spoil;
  if (w === 'heat')  loss += 0.8 * st.heat;
  if (w === 'storm') loss += 0.2;
  if (travelling && G.pace === 'grueling')  loss += 0.35;
  if (travelling && G.pace === 'strenuous') loss += 0.12;
  if ((w === 'cold' || w === 'snow') && G.brew && G.brew.style === 'Wheat') loss = 0;
  if (hasLiving('cellarman_c')) loss *= 0.6;   // the Cellarman keeps it cool and steady
  G.brewQ = clamp(G.brewQ - loss, 0, 100);
}

// Lose volume (and optionally quality) from the keg. Returns amount lost.
function spillBrew(vol, qual) {
  const before = G.beer;
  G.beer = Math.max(0, G.beer - vol);
  if (qual) G.brewQ = clamp(G.brewQ - qual, 0, 100);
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
  if (r < p * 0.45) return 'rout';
  if (r < p)        return 'win';
  if (r < p + (1 - p) * 0.65) return 'costly';
  return 'grim';
}

// Damage multiplier for passive encounters (wolves, orc scouts...).
function mightScale() { return clamp(5.5 / Math.max(partyMight(), 1), 0.5, 1.6); }

// ═══════════════════════════════════════════ MORALE
function changeMorale(n) { G.morale = clamp(Math.round(G.morale + n), 0, 100); }
function moraleLabel() {
  const m = G.morale;
  if (m >= 75) return 'High';
  if (m >= 50) return 'Steady';
  if (m >= 30) return 'Low';
  return 'Despairing';
}

function addNote(n) { if (!G.tastingNotes.includes(n)) G.tastingNotes.push(n); }
function addAch(id, label) { if (!G.achievements.find(a => a.id === id)) G.achievements.push({ id, label }); }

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
    if (name === G.playerName) {
      G.health = Math.max(0, G.health - ill.dmg);
    } else {
      const c = G.companions.find(c => c.name === name);
      if (c && c.health > 0) c.health = Math.max(0, c.health - ill.dmg);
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
function rollWeather() {
  const mo = currentMonth();
  const roll = Math.random();
  const winter = (mo >= 10 || mo <= 2);
  if (winter) {
    if (roll < 0.22) G.weather = { type: 'snow',  label: 'Snow',     dmg: 2 };
    else if (roll < 0.42) G.weather = { type: 'cold', label: 'Cold', dmg: 1 };
    else if (roll < 0.58) G.weather = { type: 'rain', label: 'Rain', dmg: 0 };
    else G.weather = { type: 'clear', label: 'Clear', dmg: 0 };
  } else {
    if (roll < 0.10) G.weather = { type: 'storm', label: 'Storm',    dmg: 2 };
    else if (roll < 0.22) G.weather = { type: 'rain', label: 'Rain', dmg: 0 };
    else if (roll < 0.32) G.weather = { type: 'heat', label: 'Hot',  dmg: 1 };
    else G.weather = { type: 'clear', label: 'Clear', dmg: 0 };
  }
}

// ═══════════════════════════════════════════ DAYS & FOOD
// Any code may advance G.day (detours, waiting at fords, resting...). The
// party eats for every day that passes, however it passed: settleDays()
// catches up on the days since the last meal. Inns and elven halls feed
// you for free (G.freeMeals, set when you take a "no food cost" stay).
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
  if (G.freeMeals > 0) {
    G.freeMeals--;            // fed at an inn or by the elves
  } else {
    const perPerson = RATIONS[G.rations].lbs * foodMult;
    const consumed = Math.round(perPerson * partySize());
    G.supplies.food = Math.max(0, G.supplies.food - consumed);
  }

  if (G.supplies.food === 0) {
    G.starveDays++;
    damageAll(4 + G.starveDays * 2);
    changeMorale(-5);
  } else {
    G.starveDays = 0;
    const rmod = RATIONS[G.rations].healthMod;
    if (rmod > 0) healAll(rmod);
    else if (rmod < 0) damageAll(-rmod);
    changeMorale(G.rations === 'filling' ? 0.5 : G.rations === 'bare' ? -2 : 0);
  }

  brewDecayDay(travelling);
}

// ═══════════════════════════════════════════ THE TRAVEL TICK — ONE DAY
// This is the heart of the game. Called once per day of travel.
function travelDay() {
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
    if (Math.random() < 0.05) infectRandom('exhaustion');
  } else if (G.pace === 'strenuous') {
    changeMorale(-0.5);
    if (Math.random() < 0.02) infectRandom('exhaustion');
  }

  // Weather
  if (Math.random() < 0.15 || !G.weather) rollWeather();
  if (G.weather && G.weather.dmg) damageAll(G.weather.dmg);
  if (G.weather && (G.weather.type === 'storm' || G.weather.type === 'snow')) changeMorale(-1);
  if (G.weather && G.weather.type === 'clear') changeMorale(0.3);

  // Illness
  tickIllnesses();
  const sick = Object.keys(G.illnesses).length;
  if (sick) changeMorale(-0.5 * sick);
  if (Math.random() < (G.morale < 30 ? 0.04 : 0.02)) {
    infectRandom(pick(['fever','dysentery','typhoid','chill','infection']));
  }

  // Slow natural recovery when well-fed & not strained
  if (G.supplies.food > 0 && G.pace !== 'grueling' && sick === 0) {
    healAll(G.morale >= 75 ? 3 : 2);
  }

  checkDeaths();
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
    changeMorale(-20);
  },
  configurable: true,
});
window._pendingPlayerDeath = false;

function causeFor(name) {
  if (G.starveDays > 0) return 'Starvation';
  if (G.lastHarm && G.lastHarm.day >= G.day - 1) return G.lastHarm.title;
  const ill = G.illnesses[name] && ILLNESSES.find(i => i.id === G.illnesses[name]);
  if (ill) return ill.label;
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
  if (G.health <= 0 && !G.gameOver) {
    G.causes[G.playerName] = causeFor(G.playerName);
    G.gameOver = true;
    window._pendingPlayerDeath = true;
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
  let base = currentDepth != null ? currentDepth : r.baseDepth;
  // Random drift toward base depth
  const drift = (r.baseDepth - base) * 0.3;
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
  let next = base + drift + noise + weather;
  return clamp(Math.round(next * 10) / 10, 1, r.maxDepth);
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
