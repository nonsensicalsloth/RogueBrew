// ═══════════════════════════════════════════ TRADE & TALK
// Towns work like the forts on the Oregon Trail: each one stocks different
// goods at different prices, and its people barter and talk. Traders on
// the road (Rangers, Elves, dwarves, peddlers) make one-off offers.
//
//   TOWN_STOCK — what each town's store sells, with per-item price factors
//   TRADERS    — what each kind of trader has, and what they want
//   makeOffers — Oregon-Trail-style offers: "I'll give you X for your Y"
//   talkLines  — what people tell you: accurate warnings about the road ahead

const ITEMS = {
  food:    { label: 'lbs of food', one: 'lb of food', value: 0.12, round: 10, min: 10 },  // traders value food above the store's bulk price
  arrows:  { label: 'arrows',      one: 'arrow',      value: 0.4,  round: 5,  min: 5 },
  parts:   { label: 'spare parts', one: 'spare part', value: 15,   round: 1,  min: 1 },
  ponies:  { label: 'pack ponies', one: 'pack pony',  value: 40,   round: 1,  min: 1 },
  athelas: { label: 'athelas',     one: 'athelas',    value: 20,   round: 1,  min: 1 },
  blades:  { label: 'blades',      one: 'blade',      value: 25,   round: 1,  min: 1 },
  coin:    { label: 'coin',        one: 'coin',       value: 1,    round: 1,  min: 1 },
  brew:    { label: '% of your brew', one: '% of your brew', value: null, round: 1, min: 2 },
};

function itemValue(k) { return k === 'brew' ? jugPrice() / JUG : ITEMS[k].value; }
function have(k) { return k === 'brew' ? Math.floor(G.beer) : G.supplies[k]; }
function addItem(k, n) { if (k === 'brew') G.beer = clamp(G.beer + n, 0, 100); else G.supplies[k] = Math.max(0, G.supplies[k] + n); }
function qtyText(k, n) { return k === 'brew' ? n + '% of your brew' : n + ' ' + (n === 1 ? ITEMS[k].one : ITEMS[k].label); }

// What each town's store stocks, and how its prices compare (×).
// Hobbits don't sell swords; Edoras breeds ponies; besieged Minas Tirith is short of food.
const TOWN_STOCK = {
  'The Shire':    { food: 1,   arrows: 1,   parts: 1,   ponies: 1,   athelas: 1.3, blades: 1.2, carts: 1 },
  'Bree':         { food: 1,   arrows: 1,   parts: 1,   ponies: 1.1, athelas: 1,   blades: 1,   carts: 1.1 },
  'Rivendell':    { food: 1,   arrows: 0.8, athelas: 0.6, blades: 1.2 },
  'Lothlórien':   { food: 0.7, arrows: 0.8, athelas: 0.7 },
  'Edoras':       { food: 1,   arrows: 1,   parts: 1,   ponies: 0.55, blades: 0.9, carts: 0.9 },
  'Minas Tirith': { food: 1.25, arrows: 1,   parts: 1,   ponies: 1.3, athelas: 1,   blades: 0.8, carts: 1.2 },
};

// Traders: what they have to offer, and what they want (with how eagerly).
const TRADERS = {
  'The Shire':    { who: ['a farmer', 'a Bywater carter', 'the miller'],            has: ['food', 'parts', 'ponies'],           wants: [['coin', 1], ['brew', 1.2]] },
  'Bree':         { who: ['a Bree-lander', 'a dwarf passing through', 'a horse-trader', 'Bill Ferny (shifty)'], has: ['food', 'arrows', 'parts', 'ponies', 'blades', 'athelas'], wants: [['brew', 1.2], ['coin', 1], ['food', 1]] },
  'Rivendell':    { who: ['an Elf of Rivendell', 'Elrond\'s steward', 'a dwarf of the Mountain'], has: ['athelas', 'arrows', 'food', 'blades'], wants: [['brew', 1.6], ['parts', 1]] },
  'Lothlórien':   { who: ['a Galadhrim archer', 'an Elf of the Golden Wood'],     has: ['food', 'athelas', 'arrows'],          wants: [['brew', 1.6], ['coin', 0.8]] },
  'Edoras':       { who: ['a Rider of Rohan', 'a stable-master', 'a smith of Meduseld'], has: ['ponies', 'blades', 'food', 'arrows'], wants: [['brew', 1.3], ['arrows', 1.2], ['coin', 1]] },
  'Minas Tirith': { who: ['the Citadel quartermaster', 'a soldier of Gondor', 'a healer of the Houses'], has: ['blades', 'athelas', 'arrows', 'parts'], wants: [['food', 1.7], ['ponies', 1.4], ['brew', 1.2]] },
  ranger:         { who: ['a Ranger of the North'],     has: ['arrows', 'athelas', 'food'],   wants: [['brew', 1.4], ['food', 1], ['coin', 1]] },
  elves:          { who: ['a wandering Elf'],           has: ['food', 'athelas', 'arrows'],   wants: [['brew', 1.6]] },
  dwarves:        { who: ['a dwarf trader'],            has: ['blades', 'parts', 'arrows'],   wants: [['brew', 1.3], ['food', 1], ['coin', 1]] },
  peddler:        { who: ['a peddler with a cart', 'a tinker', 'a southern trader'], has: ['parts', 'arrows', 'food', 'ponies', 'athelas'], wants: [['coin', 1], ['brew', 1.2], ['blades', 1]] },
};

const GIVE_QTY = { food: [50, 150], arrows: [10, 30], parts: [1, 2], ponies: [1, 1], athelas: [1, 2], blades: [1, 1] };

function roundQty(k, n) {
  const it = ITEMS[k];
  return Math.max(it.min, Math.round(n / it.round) * it.round);
}

// One Oregon-Trail-style offer: the trader gives you `give`, wants `get`.
// Values are balanced after rounding to whole items, so offers land between
// a bargain and a bit greedy — never absurd. Returns null if no sensible
// offer fits (the caller just tries again).
const SCALABLE = { food: [40, 200], arrows: [10, 40], brew: [2, 12], coin: [3, 80] };

function makeOffer(traderKey) {
  const t = TRADERS[traderKey];
  const giveK = pick(t.has);
  const wants = t.wants.filter(w => w[0] !== giveK);
  const usable = wants.filter(w => have(w[0]) > 0);           // prefer things you actually have
  const [getK, eager] = pick(usable.length ? usable : wants);
  const fair = 0.75 + Math.random() * 0.55;                   // < 1 is a bargain for you, > 1 greedy

  // Start from a natural amount of what they give, work out a fair ask
  const [lo, hi] = GIVE_QTY[giveK];
  let giveN = roundQty(giveK, rand(lo, hi));
  let getN = roundQty(getK, giveN * itemValue(giveK) * fair / (itemValue(getK) * eager));

  // If the ask rounds to something silly, scale whichever side can scale
  const val = (k, n) => n * itemValue(k);
  const ratio = () => val(getK, getN) * eager / val(giveK, giveN);
  for (let i = 0; i < 4 && (ratio() > 1.5 || ratio() < 0.6); i++) {
    if (ratio() > 1.5) {                       // they ask too much: give more, or ask less
      if (SCALABLE[giveK]) giveN = roundQty(giveK, giveN * ratio() / fair);
      else if (SCALABLE[getK]) getN = roundQty(getK, getN / ratio() * fair);
      else return null;
    } else {                                   // they ask too little: ask more
      if (SCALABLE[getK]) getN = roundQty(getK, getN / ratio() * fair);
      else if (SCALABLE[giveK]) giveN = roundQty(giveK, giveN * ratio() / fair);
      else return null;
    }
  }
  if (ratio() > 1.6 || ratio() < 0.55) return null;
  if (SCALABLE[giveK] && giveN > SCALABLE[giveK][1] * 1.5) return null;
  if (SCALABLE[getK] && getN > SCALABLE[getK][1]) return null;
  return { who: pick(t.who), giveK, giveN, getK, getN, done: false };
}

function makeOffers(traderKey, n) {
  const out = [];
  for (let i = 0; i < n * 8 && out.length < n; i++) {
    const o = makeOffer(traderKey);
    if (o && !out.some(x => x.giveK === o.giveK && x.getK === o.getK)) out.push(o);
  }
  return out;
}

function offerText(o) { return capitalize(o.who) + ' offers ' + qtyText(o.giveK, o.giveN) + ' for ' + qtyText(o.getK, o.getN) + '.'; }
function canTake(o) { return !o.done && have(o.getK) >= o.getN; }
function takeOffer(o) {
  addItem(o.getK, -o.getN);
  addItem(o.giveK, o.giveN);
  o.done = true;
  Sound.play('coin');
  if (o.getK === 'brew' && (o.who.includes('Elf') || o.who.includes('Galadhrim'))) addNote('traded to the Elves, who were too polite to say what they thought');
}
function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// Offers in a town last for the day; come back tomorrow for new ones.
function townOffers() {
  if (!G._offers || G._offers.place !== G.location || G._offers.day !== G.day) {
    G._offers = { place: G.location, day: G.day, list: makeOffers(G.location, 3) };
  }
  return G._offers.list;
}

// A trader met on the road: a decision with their offers.
function roadTraderDecision(kind, title, body) {
  const offers = makeOffers(kind, 2);
  return {
    title: title || 'A trader on the road',
    body: (body || 'A peddler with a cart full of small wares pulls over to deal.') + '\n\n' + offers.map(offerText).join('\n'),
    choices: offers.map(o => ({
      label: 'Trade ' + qtyText(o.getK, o.getN).replace('% of your brew', '% brew') + ' for ' + qtyText(o.giveK, o.giveN),
      note: have(o.getK) >= o.getN ? 'You have ' + have(o.getK) : 'You don\'t have enough',
      disabled: have(o.getK) < o.getN,
      disabledNote: 'You only have ' + have(o.getK),
      handler: () => { takeOffer(o); UI.log('Traded with ' + o.who + ': +' + qtyText(o.giveK, o.giveN).replace('% of your brew', '% brew') + '.', 'good'); },
    })).concat([
      { label: 'Ask about the road ahead', note: 'They have news', handler: () => { const l = talkLines(1, kind)[0]; UI.log(l.line + ' — ' + l.who, 'good'); } },
      { label: 'No deal', note: '', handler: () => UI.log('You part on good terms.', 'dim') },
    ]),
  };
}

// ═══════════════════════════════════════════ TALK
// What people tell you is TRUE: it's computed from the same rules the game
// uses (season, pass danger, attention, rivers, routes), so it's worth asking.

function monthInDays(days) {
  const saved = G.day; G.day = saved + Math.max(0, Math.round(days));
  const m = currentMonth(); G.day = saved; return m;
}
function daysToMile(mile) { return Math.max(0, (mile - G.miles) / PACE[G.pace].miles); }

const TALKERS = {
  'The Shire':    ['the Gaffer', 'Farmer Maggot', 'the outfitter', 'old Noakes'],
  'Bree':         ['Barliman Butterbur', 'a stable-boy', 'a dwarf on his way west', 'a Ranger in the corner'],
  'Rivendell':    ['Elrond\'s steward', 'Gimli', 'an elf-scout', 'Bilbo, by the fire'],
  'Lothlórien':   ['Haldir', 'a Galadhrim archer', 'an elf of the Wood'],
  'Edoras':       ['a Rider of Rohan', 'the stable-master', 'a door-warden of Meduseld'],
  'Minas Tirith': ['a guard of the Citadel', 'a ranger of Ithilien', 'the quartermaster'],
};

// Each tip: () => line or null. Ordered roughly by importance.
const TIPS = [
  // Mountains: will there be snow when you get there?
  () => {
    if (G.miles >= 770) return null;
    const mo = monthInDays(daysToMile(820));
    const d = passDanger(mo);
    const when = MONTH_NAMES[mo];
    if (d >= 1.6) return 'At your pace you\'ll reach the mountains in ' + when + '. The high pass will be deep in snow — Caradhras will fight you every step.';
    if (d >= 1)   return 'You\'ll reach the mountains around ' + when + '. Expect at least one blizzard if you try the high pass.';
    if (d >= 0.5) return 'You\'ll reach the mountains around ' + when + '. The pass should be open, though the weather up there can turn.';
    return 'You\'ll reach the mountains in ' + when + ' — high summer. The pass is as kind as it ever gets.';
  },
  // Who is watching, here and ahead
  () => {
    const a = attentionLabel();
    if (G.attention >= 45) return 'Someone was in here asking after a party of hobbits with a keg. You\'re ' + a.toLowerCase() + ' — I\'d make cold camps and stay off the main road a while.';
    if (G.attention >= 20) return 'A stranger was asking questions about travellers on the road. You\'ve been noticed.';
    return null;
  },
  () => {
    switch (G.location) {
      case 'The Shire':  return 'Black Riders have been on the East Road asking after hobbits. Main roads are watched; the wild ways are slower but quieter.';
      case 'Bree':       return 'The East Road to Weathertop is watched — spies and worse. The Midgewater marshes are foul, but nobody watches a bog.';
      case 'Rivendell':  return 'Saruman\'s crows are thick over Dunland. Reach the Fords of Isen with spies on your heels and his Uruk-hai will be holding them.';
      case 'Lothlórien': return 'Orcs line the banks of the Anduin; keep arrows to hand on the river. Fangorn is slow going, but no eyes go in there.';
      case 'Edoras':     return 'The Black Gate is watched by a host. Cirith Ungol is quieter — too quiet. The southern road through Nargil is long, and there\'s no food at the end of it.';
      case 'Minas Tirith': return 'Every day in Mordor, the Eye looks a little closer. Go fast, and don\'t fight if you can help it — noise draws them.';
    }
    return null;
  },
  // Rivers ahead and the season
  () => {
    const ahead = { 'The Shire': ['Brandywine', 80], 'Bree': ['Hoarwell', 560], 'Rivendell': ['Isen', 1500], 'Lothlórien': ['Entwash', 1620], 'Edoras': ['Poros', 2110] }[G.location];
    if (!ahead) return null;
    const mo = monthInDays(daysToMile(ahead[1]));
    const s = RIVER_SEASON[mo];
    if (s >= 0.6) return 'The ' + ahead[0] + ' will be running high with snowmelt when you get there. Wait for it to drop, or pay a guide.';
    if (s <= -0.4) return 'Late summer — the ' + ahead[0] + ' should be low. A good season for fording.';
    return null;
  },
  // Where to trade
  () => {
    switch (G.location) {
      case 'The Shire':  return 'Buy your swords in Bree — you won\'t find a hobbit who\'ll sell you one.';
      case 'Bree':       return 'The Elves of Rivendell will give athelas for a good ale. They don\'t brew, you know. Not properly.';
      case 'Rivendell':  return 'If you need ponies, Rohan breeds the best and they\'re cheap in Edoras.';
      case 'Lothlórien': return 'Minas Tirith is short of food with the war on. They\'ll trade well for it — blades, athelas, whatever you need.';
      case 'Edoras':     return 'Fill your packs before Mordor. Food costs a fortune in Minas Tirith, and there\'s none to hunt past the mountains.';
      case 'Minas Tirith': return 'Buy every pound of food you can carry. There is nothing to eat in Mordor.';
    }
    return null;
  },
  // Gollum rumours
  () => (G.miles >= 600 && G.miles < 2300 && (G.gollum.stage === 'none' || G.gollum.stage === 'shadow'))
    ? 'Campers along the river have been losing food in the night. They say something with pale eyes follows travellers. Keep a watch on your keg.' : null,
  // Season advice
  () => {
    const s = seasonOf(currentMonth());
    if (s === 'summer') return 'Hot season. Water goes bad in the heat, and a wheat beer won\'t last.';
    if (s === 'winter') return 'Game is thin in winter. Buy food here — you won\'t shoot much out there.';
    if (s === 'spring') return 'Spring rains. The fords run high and the roads are mud.';
    return 'Autumn. Good foraging — mushrooms and berries — but the cold is coming.';
  },
];

const FLAVOR_TALK = {
  'The Shire':    ['"Mind you don\'t go getting mixed up with Elves and such."', '"Stock up here. Everything costs more past the Brandywine."'],
  'Bree':         ['"Lager, is it? Hmph. Ours is better. Probably."', '"The road east is too empty these days."'],
  'Rivendell':    ['"Moria is shorter. Moria is also Moria."', '"Rest while you can. The road goes ever on."'],
  'Lothlórien':   ['"Your keg is a curious thing. It does not seem to want to go to Mordor."'],
  'Edoras':       ['"A horse-lord will do much for a cup of good ale."', '"There\'s a war on. Prices are what they are."'],
  'Minas Tirith': ['"Beyond the gate is only ruin. Whatever hope you carry, carry it quickly."'],
};

// n lines of talk for the current place: the most useful tips first, with a
// bit of colour. Returns [{ who, line }].
function talkLines(n, traderKind) {
  const people = TALKERS[G.location] || (traderKind && TRADERS[traderKind] ? TRADERS[traderKind].who : ['a traveller camped nearby', 'a weary pilgrim']);
  const tips = TIPS.map(f => f()).filter(Boolean);
  const out = [];
  const used = new Set();
  const who = () => { const free = people.filter(p => !used.has(p)); const p = pick(free.length ? free : people); used.add(p); return p; };
  tips.slice(0, n).forEach(t => out.push({ who: who(), line: '"' + t + '"' }));
  if (out.length < n && FLAVOR_TALK[G.location]) out.push({ who: who(), line: pick(FLAVOR_TALK[G.location]) });
  return out;
}
