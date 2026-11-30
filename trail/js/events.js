// ═══════════════════════════════════════════ RANDOM TRAVEL EVENTS
// Small, frequent, personal setbacks and windfalls, Oregon Trail style.
//
// Each event: { id, bad, weight, when?, title, text, apply(ctx) }
//   weight  — a number, or a function of the current context, so events
//             follow the season, region, weather, pace and party state
//   when    — optional filter; the event can't happen if it returns false
//   apply   — mutates state; returns an aftermath string, or an object
//             { title, text, after } to name who it happened to
//
// ctx = { mo, season, reg, weather, pace, paceF, dark, mordor, nearTown }

// Someone living without a current ailment (falls back to anyone living)
function healthyVictim() {
  const alive = livingMembers();
  const well = alive.filter(m => !G.illnesses[m.name]);
  return pick(well.length ? well : alive);
}
function hurt(m, amt) {
  if (!m) return;
  if (m.isPlayer) G.health = Math.max(0, G.health - amt);
  else m.health = Math.max(0, m.health - amt);
}
function ail(m, id) { if (m && !G.illnesses[m.name]) G.illnesses[m.name] = id; }

const OPEN_COUNTRY = ['shire', 'plains', 'river'];

const TRAVEL_EVENTS = [
  // ── WEATHER & THE ROAD ────────────────────────────────────────────
  {
    id: 'rain', bad: true,
    weight: c => 1 + 25 * (climateNow().rain + climateNow().storm) + (c.weather === 'rain' || c.weather === 'storm' ? 6 : 0),
    when: c => !c.dark && !c.mordor,
    title: 'Heavy rain',
    text: 'A cold drenching rain. The road turns to mud and nobody can see ten yards.',
    apply() { damageAll(2); G.day += 1; return 'Lose 1 day.'; }
  },
  {
    id: 'fog', bad: true,
    weight: c => 1 + 30 * climateNow().fog + (c.reg === 'marsh' || c.reg === 'river' ? 2 : 0) + (c.weather === 'fog' ? 6 : 0),
    when: c => !c.dark && !c.mordor,
    title: 'Thick fog',
    text: 'A grey fog swallows the road. You navigate half-blind.',
    apply() { G.miles = Math.max(0, G.miles - 8); return 'Lose 8 miles.'; }
  },
  {
    id: 'lost_trail', bad: true,
    weight: c => 1.5 + (c.weather === 'fog' || c.weather === 'snow' ? 6 : 0) + (c.reg === 'forest' || c.reg === 'marsh' ? 3 : 0),
    when: c => !c.mordor,
    title: 'Lost the trail',
    text: 'Somewhere back there the path forked, and you took the wrong one.',
    apply(c) { const d = rand(1, c.weather === 'snow' ? 3 : 2); G.day += d; return 'Lose ' + d + ' day' + (d > 1 ? 's' : '') + '.'; }
  },
  {
    id: 'spoiled_food', bad: true,
    weight: c => (c.weather === 'heat' ? 5 : 0) + (c.season === 'summer' ? 1.5 : 0),
    when: () => G.supplies.food > 60,
    title: 'Food spoiled',
    text: 'The heat got into the packs. Some of the food has gone off.',
    apply() { const lost = Math.round(G.supplies.food * 0.1); G.supplies.food -= lost; return '−' + lost + ' lbs food.'; }
  },

  // ── PEOPLE ────────────────────────────────────────────────────────
  {
    id: 'broken_arm', bad: true,
    weight: c => 0.7 + (c.reg === 'mountain' ? 3 : 0) + (c.pace === 'grueling' ? 2 : 0) + (c.weather === 'snow' ? 1 : 0),
    apply() {
      const v = healthyVictim(); hurt(v, 12); ail(v, 'broken_arm');
      return { title: v.name + ' has a broken arm', text: 'A slip on loose rock, an awkward fall, a sound nobody wants to hear.', after: 'It will mend — slowly. Rest helps.' };
    }
  },
  {
    id: 'twisted_ankle', bad: true,
    weight: c => 0.5 + c.paceF * 1.2 + (c.reg === 'mountain' || c.dark ? 1 : 0),
    apply() {
      const v = healthyVictim(); hurt(v, 6); G.miles = Math.max(0, G.miles - 6);
      return { title: v.name + ' twisted an ankle', text: 'Limping. Everyone slows down to match.', after: 'Lose 6 miles.' };
    }
  },
  {
    id: 'adder_bite', bad: true,
    weight: c => (c.season === 'summer' ? 3 : c.mo === 4 || c.mo === 8 ? 1.5 : 0) * (OPEN_COUNTRY.includes(c.reg) ? 1 : 0.4),
    when: c => !c.dark && !c.mordor,
    apply() {
      const v = healthyVictim(); hurt(v, 8); ail(v, 'snakebite');
      return { title: v.name + ' was bitten by an adder', text: 'It was sunning itself on the path. The leg swells up purple.', after: v.name + ' is poisoned.' };
    }
  },
  {
    id: 'bad_water', bad: true,
    weight: c => 0.7 + (c.season === 'summer' ? 2.5 : 0) + (c.reg === 'marsh' ? 3 : 0) + (c.weather === 'heat' ? 2 : 0) + (c.mordor ? 3 : 0),
    when: c => !c.dark,
    apply() {
      const v = healthyVictim(); ail(v, 'dysentery');
      return { title: 'Bad water', text: 'The stream looked clean enough.', after: v.name + ' has dysentery.' };
    }
  },
  {
    id: 'frostbite', bad: true,
    weight: c => (c.weather === 'snow' ? 4 : c.weather === 'cold' ? 1.5 : 0) * (c.reg === 'mountain' || c.season === 'winter' ? 1 : 0.3),
    apply() {
      const v = healthyVictim(); ail(v, 'frostbite');
      return { title: v.name + ' has frostbite', text: 'Fingers pale and numb. The cold is in the bone now.', after: 'Keep them warm. Rest helps.' };
    }
  },
  {
    id: 'exhaustion', bad: true,
    weight: c => 0.3 + (c.pace === 'grueling' ? 4 : c.pace === 'strenuous' ? 1.5 : 0),
    apply() {
      const v = healthyVictim(); ail(v, 'exhaustion');
      return { title: v.name + ' is exhausted', text: 'Too many days at this pace. ' + v.name + ' can barely keep up.', after: 'A day\'s rest will fix it.' };
    }
  },

  // ── PONIES, KEG & SUPPLIES ────────────────────────────────────────
  {
    id: 'lame_pony', bad: true,
    weight: c => 1.5 * c.paceF * (c.reg === 'mountain' ? 1.5 : 1),
    when: c => G.supplies.ponies > 0 && !c.dark,
    title: 'A pony goes lame',
    text: 'One of the pack ponies pulls up lame on rocky ground.',
    apply() {
      G.supplies.ponies--;
      const lost = rand(20, 50);
      G.supplies.food = Math.max(0, G.supplies.food - lost);
      return '−1 pony · had to leave ' + lost + ' lbs of food behind.';
    }
  },
  {
    id: 'pony_wandered', bad: true,
    weight: 2,
    when: c => G.supplies.ponies > 0 && !c.dark,
    title: 'A pony wandered off',
    text: 'One of the ponies slipped its tether in the night.',
    apply() {
      if (Math.random() < 0.5) { G.miles = Math.max(0, G.miles - 9); return 'Found it grazing after half a day. Lose 9 miles.'; }
      G.supplies.ponies--;
      return 'No sign of it. −1 pony.';
    }
  },
  {
    id: 'barrel_leak', bad: true,
    weight: c => 1.5 * c.paceF * (c.reg === 'mountain' || c.reg === 'marsh' ? 1.3 : 1),
    when: () => G.beer > 0,
    title: 'Barrel fitting works loose',
    text: 'A hoop shifts on the keg. Brew weeps out between the staves.',
    apply() {
      const cooper = G.companions.find(c => c.rk === 'cooper' && c.health > 0);
      if (cooper) {
        spillBrew(1);
        return cooper.name + ' the Cooper re-seats the hoop in minutes. −1% brew.';
      }
      if (G.supplies.parts > 0) {
        G.supplies.parts--;
        spillBrew(4);
        return 'Spare part used. −1 part · −4% brew.';
      }
      const lost = Math.round(spillBrew(rand(8, 15), 3));
      return 'No spare parts and no cooper. −' + lost + '% brew.';
    }
  },
  {
    id: 'keg_jostle', bad: true,
    weight: c => 1.2 * c.paceF + (c.reg === 'mountain' ? 1 : 0),
    when: () => G.beer > 0,
    title: 'A rough stretch of road',
    text: 'The keg bangs against the pony\'s flank all afternoon. You can hear it sloshing.',
    apply() {
      const q = hasLiving('cooper') ? 2 : 5;
      G.brewQ = clamp(G.brewQ - q, 0, 100);
      return 'Brew quality −' + q + '.';
    }
  },
  {
    id: 'night_tapping', bad: true,
    weight: () => 0.5 + (G.morale < 40 ? 4 : 0),
    when: () => G.beer > 0,
    title: 'Someone tapped the keg',
    text: 'In the morning the tap is wet and nobody will meet your eye.',
    apply() {
      const lost = G.morale < 40 ? rand(4, 8) : rand(1, 3);
      spillBrew(lost);
      changeMorale(4);
      return '−' + lost + '% brew. (Low morale makes this worse.)';
    }
  },
  {
    id: 'thief', bad: true,
    weight: c => 0.8 + (c.nearTown ? 3 : 0),
    when: c => !c.dark && !c.mordor,
    title: 'Thieves in the night',
    text: 'In the morning, supplies are missing.',
    apply() {
      const lost = rand(20, 60);
      G.supplies.food = Math.max(0, G.supplies.food - lost);
      const coin = rand(5, 20);
      G.supplies.coin = Math.max(0, G.supplies.coin - coin);
      return '−' + lost + ' lbs food · −' + coin + ' coin.';
    }
  },

  // ── DANGER ────────────────────────────────────────────────────────
  {
    id: 'wolves', bad: true,
    weight: c => 2.5 * (c.season === 'winter' ? 2 : 1) * (c.reg === 'forest' || c.reg === 'mountain' ? 1.5 : 1),
    when: c => !c.dark,
    title: 'Wolves',
    text: 'Wolves howl at the edge of camp. They test the fire and are driven off.',
    apply() { const v = damageRandom(Math.round(6 * mightScale())); return (v ? v.name : 'Someone') + ' was bitten.' + (partyMight() >= 5 ? ' The rest were driven off with steel.' : ''); }
  },
  {
    id: 'orc_scouts', bad: true,
    weight: c => 2 + (c.mordor ? 5 : 0) + (G.spyFlag ? 2 : 0),
    title: 'Orc scouts',
    text: 'A small orc patrol spots the party. You scatter them with torch and steel.',
    apply() { const k = mightScale(); damageAll(Math.round(4 * k)); damageRandom(Math.round(10 * k)); if (G.supplies.arrows > 0) G.supplies.arrows = Math.max(0, G.supplies.arrows - rand(1, 3)); return k < 0.9 ? 'Your blades made short work of them. Light wounds.' : k > 1.2 ? 'Too few fighters. Bad wounds.' : 'Wounds taken.'; }
  },

  // ── GOOD THINGS ───────────────────────────────────────────────────
  {
    id: 'clear_stream', bad: false,
    weight: c => (c.season === 'winter' ? 0.5 : 2) + (c.season === 'summer' ? 1.5 : 0) + (c.weather === 'heat' ? 4 : 0),
    when: c => !c.dark && !c.mordor,
    title: 'A clear stream',
    text: 'Cold clean water. Everyone drinks deep and refills every skin.',
    apply() { healAll(5); return 'All +5 health.'; }
  },
  {
    id: 'abandoned_camp', bad: false,
    weight: 3,
    title: 'Abandoned camp',
    text: 'A cold fire and scattered packs. Someone left in a hurry.',
    apply() {
      const r = Math.random();
      if (r < 0.4) { const f = rand(20, 60); G.supplies.food += f; return 'Found ' + f + ' lbs of food.'; }
      if (r < 0.65) { const a = rand(5, 15); G.supplies.arrows += a; return 'Found ' + a + ' arrows.'; }
      if (r < 0.85) { G.supplies.parts++; return 'Found a spare barrel hoop. +1 spare part.'; }
      const c = rand(8, 25); G.supplies.coin += c; return 'Found ' + c + ' coin in a forgotten purse.';
    }
  },
  {
    id: 'good_weather', bad: false,
    weight: c => (c.weather === 'clear' ? 5 : 0),
    when: c => !c.dark,
    title: 'Fine walking weather',
    text: 'Clear skies and a firm road. The ponies step lightly.',
    apply() { G.miles += 10; return '+10 miles.'; }
  },
  {
    id: 'good_camp', bad: false,
    weight: c => (c.season === 'winter' ? 0.6 : 2) + (c.season === 'summer' ? 1 : 0),
    when: c => !c.dark && !c.mordor,
    title: 'A good campsite',
    text: 'Sheltered, dry, with firewood to spare. Everyone sleeps well.',
    apply() { healAll(3); changeMorale(4); return 'All +3 health · spirits up.'; }
  },
  {
    id: 'shortcut', bad: false,
    weight: 2,
    when: c => !c.dark && !c.mordor,
    title: 'A local shortcut',
    text: 'An old path, barely visible. It cuts a full day off the road.',
    apply() { G.miles += 18; return '+18 miles.'; }
  },
  {
    id: 'ranger', bad: false,
    weight: 2.5,
    when: c => !c.dark && !c.mordor && G.miles < 1500,
    title: 'Ranger waymark',
    text: 'Three cuts on a roadside stone — a ranger cache nearby.',
    apply() { const f = rand(15, 35); G.supplies.food += f; return '+' + f + ' lbs food.'; }
  },
  {
    id: 'eagle', bad: false,
    weight: 1.2,
    when: c => !c.dark,
    title: 'A great eagle overhead',
    text: 'A vast shadow crosses the sun. The party takes heart.',
    apply() { healAll(3); changeMorale(5); addNote('a hint of altitude and open sky'); return 'All +3 health.'; }
  },
  {
    id: 'stray_pony', bad: false,
    weight: 0.6,
    when: c => !c.dark && !c.mordor,
    title: 'A stray pony',
    text: 'A shaggy pony with an empty pack-saddle follows you for a mile, then simply joins in.',
    apply() { G.supplies.ponies++; return '+1 pony.'; }
  },
  {
    id: 'wild_hops', bad: false,
    weight: c => (c.mo === 7 || c.mo === 8) && OPEN_COUNTRY.includes(c.reg) ? 6 : 0,
    title: 'Wild hops on a hedgerow',
    text: 'Green cones climbing an old hedge, sticky and fragrant. Harvest time.',
    apply() {
      const hf = G.companions.find(c => c.rk === 'hop_farmer' && c.health > 0);
      if (hf && G.beer > 0) {
        G.brewQ = clamp(G.brewQ + 6, 0, 100);
        addNote('dry-hopped on the road with wild hedgerow hops');
        return hf.name + ' the Hop Farmer dry-hops the keg. Brew quality +6.';
      }
      changeMorale(3);
      return 'Nobody knows what to do with them, but they smell like home.';
    }
  },
  {
    id: 'wild_berries', bad: false,
    weight: c => (c.mo >= 6 && c.mo <= 9) ? 5 : 0,
    when: c => !c.dark && !c.mordor,
    title: 'Wild berries',
    text: 'A hillside thick with brambles and ripe fruit.',
    apply() { const f = rand(10, 25); G.supplies.food += f; return '+' + f + ' lbs food.'; }
  },
  {
    id: 'mushrooms', bad: false,
    weight: c => (c.season === 'autumn' ? 5 : 0) * (c.reg === 'shire' || c.reg === 'forest' ? 1 : 0.3),
    when: c => !c.dark && !c.mordor,
    title: 'Mushrooms!',
    text: 'A ring of fat brown mushrooms in the grass. There is nearly a fight over them.',
    apply() { const f = rand(10, 20); G.supplies.food += f; changeMorale(6); return '+' + f + ' lbs food · spirits up.'; }
  },
];
