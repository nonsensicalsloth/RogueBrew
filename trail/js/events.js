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
// ctx = { mo, season, reg, land, weather, pace, paceF, dark, mordor, nearTown }
// land: shire · eriador · mountains · moria · dunland · rhovanion · rohan · ithilien · wilds · mordor
// boat: true while you're on the Anduin in elven boats (no ponies, no walking mishaps)

// Someone living without a current ailment (falls back to anyone living)
function healthyVictim() {
  const alive = livingMembers();
  const well = alive.filter(m => !G.illnesses[m.name]);
  return pick(well.length ? well : alive);
}
// injury = true for sprains, breaks, bites and blisters: they hurt and slow
// you down, but can't kill anyone on their own (see INJURY_FLOOR).
function hurt(m, amt, injury) {
  if (!m) return;
  const cur = m.isPlayer ? G.health : m.health;
  const floor = injury ? Math.min(cur, INJURY_FLOOR) : 0;
  const next = Math.max(floor, cur - amt);
  if (m.isPlayer) G.health = next; else m.health = next;
}
function ail(m, id) { if (m && !G.illnesses[m.name]) G.illnesses[m.name] = id; }

const OPEN_COUNTRY = ['shire', 'plains', 'river'];

const TRAVEL_EVENTS = [
  // ── THE RANGERS OF ITHILIEN ───────────────────────────────────────
  // As in the book: Gondor's rangers in Ithilien feed the travellers before
  // the last, foodless road into Mordor.
  {
    id: 'ithilien_rangers', bad: false, once: true,
    weight: c => c.land === 'ithilien' ? 30 : 0,
    when: c => !c.mordor && !c.boat,
    title: 'The Rangers of Ithilien',
    text: 'Green-cloaked men rise out of the bracken with bows drawn — then lower them. Rangers of Gondor. Their captain hears where you are going, says nothing for a long while, then takes you to their hidden refuge behind a waterfall, and feeds you, and fills your packs.',
    apply() {
      const f = Math.min(200, foodRoom()); G.supplies.food += f; G.freeMeals = (G.freeMeals || 0) + 1; healAll(8); changeMorale(8);
      return '+' + f + ' lbs food' + (f < 200 ? ' (all you had room for)' : '') + '. A night\'s rest.';
    }
  },
  // ── LIFE ON THE ROAD ──────────────────────────────────────────────
  // Small moments that aren't about anyone's trade. Each happens at most
  // once a game (once: true), so they stay fresh.
  {
    id: 'second_breakfast', bad: false, once: true, weight: 1,
    when: c => !c.mordor && G.supplies.food > 30,
    title: 'The matter of second breakfast',
    text: 'A heated debate breaks out over whether second breakfast still counts on the road.',
    apply() {
      if (G.rations === 'bare') { changeMorale(-4); return 'It does not, on these rations. Grumbling all day.'; }
      G.supplies.food = Math.max(0, G.supplies.food - 10); changeMorale(5); return 'It does. −10 lbs food, and everyone is in a better mood.';
    }
  },
  {
    id: 'pipeweed', bad: false, once: true, weight: c => ['shire', 'eriador'].includes(c.land) ? 1.5 : 0.4,
    when: c => !c.dark && !c.mordor && !c.boat,
    title: 'A forgotten pouch',
    text: 'In the ashes of an old campfire, someone finds a leather pouch of good leaf, hardly damp at all.',
    apply() { changeMorale(6); return 'Pipes all round tonight.'; }
  },
  {
    id: 'birthday', bad: false, once: true, weight: 0.8,
    when: c => G.companions.some(m => m.health > 0),
    apply() {
      const m = pick(G.companions.filter(x => x.health > 0)); changeMorale(8);
      return { title: 'A birthday on the road', text: 'It is ' + m.name + '\'s birthday. In the hobbit way, ' + m.name + ' gives everyone else a present: a carved button, a pressed flower, a song, a mended sock.', after: 'Spirits up.' };
    }
  },
  {
    id: 'blisters', bad: true, once: true, weight: c => 0.6 * c.paceF,
    when: c => !c.boat && !c.dark,
    apply() {
      const m = healthyVictim(); hurt(m, 3, true); G.miles = Math.max(0, G.miles - 6);
      return { title: m.name + ' has blisters', text: 'New boots, old roads. ' + m.name + ' is hobbling by noon.', after: 'Lose 6 miles.' };
    }
  },
  {
    id: 'lost_pipe', bad: true, once: true, weight: 0.6,
    when: c => !c.mordor,
    apply() {
      const m = healthyVictim(); changeMorale(-3);
      return { title: 'A pipe left behind', text: m.name + ' left a favourite pipe at last night\'s camp, and only remembers ten miles on.', after: 'Not worth going back. ' + m.name + ' sulks.' };
    }
  },
  {
    id: 'stargazing', bad: false, once: true, weight: c => c.weather === 'clear' ? 1.2 : 0,
    when: c => !c.dark && !c.mordor,
    title: 'A clear night',
    text: 'No cloud, no moon. Lying on your backs, you count the stars the Elves named, and argue about which is which.',
    apply() { changeMorale(4); healAll(2); return 'A good night\'s rest.'; }
  },
  {
    id: 'snoring', bad: true, once: true, weight: 0.7,
    apply() {
      const m = healthyVictim(); damageAll(1); changeMorale(-2);
      return { title: 'Nobody sleeps', text: m.name + ' snores like a bellows all night. In the morning everyone is short-tempered.', after: 'A poor night.' };
    }
  },
  {
    id: 'letter_home', bad: false, once: true, weight: 0.6,
    when: c => G.miles > 500 && G.companions.some(m => m.health > 0),
    apply() {
      const m = pick(G.companions.filter(x => x.health > 0)); changeMorale(3);
      return { title: 'A letter home', text: m.name + ' writes a long letter home by firelight, knowing there is no way to send it, and folds it away carefully anyway.', after: '' };
    }
  },
  {
    id: 'map_quarrel', bad: true, once: true, weight: 0.6,
    when: c => !c.boat && !c.dark,
    title: 'A quarrel over the way',
    text: 'Two of the party disagree about which fork to take, loudly, for an hour. You take the wrong one anyway.',
    apply() { G.miles = Math.max(0, G.miles - 10); changeMorale(-2); return 'Lose 10 miles.'; }
  },
  {
    id: 'kind_farmer', bad: false, once: true, weight: c => ['shire', 'eriador', 'rohan'].includes(c.land) ? 1 : 0,
    when: c => !c.boat,
    title: 'An offer of a barn',
    text: 'A farmer waves you in from the rain: a dry barn, a pail of milk, and a loaf still warm.',
    apply() { G.supplies.food += 15; healAll(3); return '+15 lbs food. Everyone rests well.'; }
  },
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
    apply(c) {
      const d = rand(1, c.weather === 'snow' ? 3 : 2); G.day += d;
      const after = 'Lose ' + d + ' day' + (d > 1 ? 's' : '') + '.';
      if (c.dark) return { title: 'Lost in the dark', text: 'Three passages, all alike. You chose the wrong one, and it went down, and down.', after };
      if (c.boat) return { title: 'A wrong channel', text: 'The river splits around a long island. You took the wrong side and had to paddle back upstream.', after };
      return after;
    }
  },
  {
    id: 'spoiled_food', bad: true,
    weight: c => (c.weather === 'heat' ? 5 : 0) + (c.season === 'summer' ? 1.5 : 0),
    when: () => G.supplies.food > 60,
    title: 'Food spoiled',
    text: 'The heat got into the packs. Some of the food has gone off.',
    apply() {
      const m = memberByRole('maltster');
      const lost = Math.round(G.supplies.food * (m ? 0.03 : 0.1)); G.supplies.food -= lost;
      if (m) return m.name + ' the Maltster smells the damp in one sack before it spreads, and turns the rest out to air. Only −' + lost + ' lbs food.';
      return '−' + lost + ' lbs food.' + (missed('maltster') ? ' ' + missed('maltster') + ' would have caught it sooner.' : '');
    }
  },

  // ── PEOPLE ────────────────────────────────────────────────────────
  {
    id: 'broken_arm', bad: true,
    weight: c => 0.7 + (c.reg === 'mountain' ? 3 : 0) + (c.pace === 'grueling' ? 2 : 0) + (c.weather === 'snow' ? 1 : 0),
    apply() {
      const v = healthyVictim(); hurt(v, 12, true); ail(v, 'broken_arm');
      return { title: v.name + ' has a broken arm', text: 'A slip on loose rock, an awkward fall, a sound nobody wants to hear.', after: 'It will mend — slowly. Rest helps.' };
    }
  },
  {
    id: 'twisted_ankle', bad: true,
    weight: c => 0.5 + c.paceF * 1.2 + (c.reg === 'mountain' || c.dark ? 1 : 0),
    when: c => !c.boat,
    apply() {
      const v = healthyVictim(); hurt(v, 6, true); G.miles = Math.max(0, G.miles - 6);
      return { title: v.name + ' twisted an ankle', text: 'Limping. Everyone slows down to match.', after: 'Lose 6 miles.' };
    }
  },
  {
    id: 'adder_bite', bad: true,
    weight: c => (c.season === 'summer' ? 3 : c.mo === 4 || c.mo === 8 ? 1.5 : 0) * (OPEN_COUNTRY.includes(c.reg) ? 1 : 0.4),
    when: c => ['shire', 'eriador', 'dunland', 'rohan', 'ithilien'].includes(c.land),
    apply() {
      const v = healthyVictim(); hurt(v, 8, true); ail(v, 'snakebite');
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
    when: c => G.supplies.ponies > 0 && !c.dark && !c.boat,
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
    when: c => G.supplies.ponies > 0 && !c.dark && !c.boat,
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
    title: 'A hoop works loose',
    text: 'A hoop shifts on the keg. Brew weeps out between the staves.',
    apply() {
      const cooper = memberByRole('cooper');
      if (cooper) {
        spillBrew(1);
        return cooper.name + ' the Cooper re-seats the hoop in minutes. −1% brew.';
      }
      if (G.supplies.parts > 0) {
        G.supplies.parts--;
        spillBrew(4);
        return 'You hammer on a spare hoop. −1 spare gear · −4% brew.';
      }
      const gone = missed('cooper');
      if (G.pathFlags.hoopTaught && !G.pathFlags._hoopUsed) {
        G.pathFlags._hoopUsed = true;
        spillBrew(3);
        return 'Nobody has the parts — but you remember ' + (gone || 'the Cooper') + '\'s lesson, and seat the hoop yourselves. −3% brew.';
      }
      const lost = Math.round(spillBrew(rand(8, 15), 3));
      return (gone ? 'You think of ' + gone + ', who could have fixed it in a minute. ' : 'No spare hoop and no cooper. ') + '−' + lost + '% brew.';
    }
  },
  {
    id: 'keg_jostle', bad: true,
    weight: c => 1.2 * c.paceF + (c.reg === 'mountain' ? 1 : 0),
    when: () => G.beer > 0,
    title: 'A rough stretch of road',
    text: 'The keg bangs against the pony\'s flank all afternoon. You can hear it sloshing.',
    apply() {
      const q = Math.round(shakeBrew(hasLiving('cooper') ? 2 : 5));
      return 'Brew quality −' + q + ' (it will settle if you rest).';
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
    weight: c => (SETTLED.includes(c.land) ? 1 : 0.3) + (c.nearTown ? 3 : 0),
    when: c => !c.dark && !c.mordor && c.land !== 'rhovanion' && c.land !== 'mountains',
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
    weight: c => 2.5 * (c.season === 'winter' ? 2 : 1) * (c.reg === 'forest' || c.reg === 'mountain' ? 1.5 : 1) * (c.land === 'shire' ? 0.15 : 1),
    when: c => !c.dark && c.land !== 'mordor',
    title: 'Wolves',
    text: 'Wolves howl at the edge of camp. They test the fire and are driven off.',
    apply() { const v = damageRandom(Math.round(6 * mightScale())); return (v ? v.name : 'Someone') + ' was bitten.' + (partyMight() >= 5 ? ' The rest were driven off with steel.' : ''); }
  },
  {
    id: 'orc_scouts', bad: true,
    weight: c => 2 + (c.mordor ? 5 : 0) + G.attention / 20,
    when: c => c.land !== 'shire',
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
    weight: 1,
    title: 'Abandoned camp',
    text: 'A cold fire and scattered packs. Someone left in a hurry.',
    apply() {
      const r = Math.random();
      if (r < 0.4) { const f = rand(20, 60); G.supplies.food += f; return 'Found ' + f + ' lbs of food.'; }
      if (r < 0.65) { const a = rand(5, 15); G.supplies.arrows += a; return 'Found ' + a + ' arrows.'; }
      if (r < 0.85) { G.supplies.parts++; return 'Found a good iron hoop by the road. +1 spare gear.'; }
      const c = rand(8, 25); G.supplies.coin += c; return 'Found ' + c + ' coin in a forgotten purse.';
    }
  },
  {
    id: 'good_weather', bad: false,
    weight: c => (c.weather === 'clear' ? 5 : 0),
    when: c => !c.dark && !c.mordor && !c.boat,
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
    when: c => !c.dark && !c.mordor && !c.boat,
    title: 'A local shortcut',
    text: 'An old path, barely visible. It cuts a full day off the road.',
    apply() { G.miles += 18; return '+18 miles.'; }
  },
  {
    id: 'ranger', bad: false,
    weight: 2.5,
    when: c => c.land === 'eriador' || c.land === 'ithilien',
    title: 'Ranger waymark',
    text: 'Three cuts on a roadside stone — a ranger cache nearby.',
    apply() { const f = rand(15, 35); G.supplies.food += f; changeAttention(-15); return '+' + f + ' lbs food · the Rangers will cover your tracks.'; }
  },
  {
    id: 'ranger_friend', bad: false,
    weight: () => G.pathFlags.rangerFriend ? 2.5 : 0,
    when: c => ['shire', 'eriador', 'dunland', 'rohan', 'ithilien'].includes(c.land),
    apply() {
      const n = G.pathFlags.rangerFriend;
      const r = Math.random();
      if (r < 0.4) { changeAttention(-20); return { title: n + ' finds you', text: 'Your Ranger friend falls in beside you for a mile. "There were men on your trail. There aren\'t now."', after: 'The Enemy\'s attention falls.' }; }
      if (r < 0.7) { const a = rand(10, 20); G.supplies.arrows += a; return { title: n + ' finds you', text: 'A grey-green cloak on the path ahead. He leaves a bundle of arrows and is gone again.', after: '+' + a + ' arrows.' }; }
      const f = rand(30, 50); G.supplies.food += f; return { title: n + ' finds you', text: 'He shares a brace of coneys and the news from the road, then melts back into the wild.', after: '+' + f + ' lbs food.' };
    }
  },
  {
    id: 'eagle', bad: false,
    weight: c => ['mountains', 'rhovanion', 'eriador', 'dunland'].includes(c.land) ? 1.5 : 0.3,
    when: c => !c.dark && !c.mordor && c.land !== 'shire',
    title: 'A great eagle overhead',
    text: 'A vast shadow crosses the sun. The party takes heart.',
    apply() { healAll(3); changeMorale(5); addNote('a hint of altitude and open sky'); return 'All +3 health.'; }
  },
  {
    id: 'stray_pony', bad: false,
    weight: c => c.land === 'rohan' ? 1.2 : 0.6,
    when: c => ['shire', 'eriador', 'rohan', 'dunland'].includes(c.land) && !c.boat,
    title: 'A stray pony',
    text: 'A shaggy pony with an empty pack-saddle follows you for a mile, then simply joins in.',
    apply() { G.supplies.ponies++; return '+1 pony.'; }
  },
  {
    id: 'wild_hops', bad: false,
    weight: c => (c.mo === 7 || c.mo === 8) && ['shire', 'eriador', 'rohan'].includes(c.land) ? 6 : 0,
    title: 'Wild hops on a hedgerow',
    text: 'Green cones climbing an old hedge, sticky and fragrant. Harvest time.',
    apply() {
      const hf = memberByRole('hop_farmer');
      if (hf) {
        // Hop pillows: an old country cure for sleepless nights
        const sleepless = Object.keys(G.illnesses).filter(n => G.illnesses[n] === 'sleepless');
        sleepless.forEach(n => delete G.illnesses[n]);
        changeMorale(5); healAll(3);
        return hf.name + ' the Hop Farmer stuffs a few pillows with the cones, the old way. Everyone sleeps like a stone' + (sleepless.length ? ' — even ' + sleepless.join(' and ') + '.' : '.');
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
    weight: c => (c.season === 'autumn' ? 5 : 0) * (c.land === 'shire' ? 1.5 : c.reg === 'forest' ? 1 : 0.3),
    when: c => !c.dark && !c.mordor,
    title: 'Mushrooms!',
    text: 'A ring of fat brown mushrooms in the grass. There is nearly a fight over them.',
    apply() { const f = rand(10, 20); G.supplies.food += f; changeMorale(6); return '+' + f + ' lbs food · spirits up.'; }
  },
];

// ═══════════════════════════════════════════ CHOICE EVENTS
// Small encounters with one quick decision — the travellers and chances
// you meet on the road. Each has a max number of times it can happen in a
// journey. decision(ctx) returns { title, body, choices: [...] }.

function logNews() { takeNews().forEach(([t, c]) => UI.log(t, c)); }

const CHOICE_EVENTS = [
  {
    id: 'dwarves', max: 2,
    // Dwarves travel the East Road between the Blue Mountains and the Lonely Mountain
    weight: c => c.land === 'shire' || c.land === 'eriador' ? 3 : 0,
    decision: () => ({
      title: 'Dwarves on the road',
      body: 'A band of dwarves, packs piled high, bound for the Lonely Mountain. They eye the keg with professional interest.',
      choices: [
        { label: 'Share a round with them', note: '−3% brew · they know the roads', disabled: G.beer < 3, disabledNote: 'Not enough brew',
          handler: () => {
            spillBrew(3); changeMorale(6); addNote('approved of by dwarves, which is saying something');
            if (Math.random() < 0.5) { G.miles += 18; UI.log('Warmed by your brew, they show you an old dwarf-road that cuts a day off. +18 miles.', 'good'); }
            else { changeAttention(-12); UI.log('"Anyone asking after you will be sent the wrong way," they promise. The Enemy\'s attention falls.', 'good'); }
          } },
        { label: 'Trade with them', note: 'Dwarf steel, arrows, keg hoops',
          handler: () => Game.decide(roadTraderDecision('dwarves', 'Trading with dwarves', 'They lay out their wares on a blanket: short heavy blades, arrows, iron hoops.')) },
        { label: 'Wish them well and walk on', note: '', handler: () => UI.log('The dwarves stump off east, singing about gold.', 'dim') },
      ],
    }),
  },
  {
    id: 'sick_stranger', max: 1,
    weight: c => ['shire', 'eriador', 'dunland', 'rohan'].includes(c.land) ? 2 : 0,
    decision: () => ({
      title: 'A sick traveller',
      body: 'A man lies shivering by the roadside, too weak to stand. His cloak is travel-stained and grey-green.',
      choices: [
        { label: 'Nurse him through the night', note: 'Lose a day · might catch what he has',
          handler: () => {
            G.day += 1; changeMorale(8);
            if (Math.random() < 0.5) { changeAttention(-25); const n = befriendRanger(); UI.log('By morning he is on his feet: a Ranger of the North named ' + n + '. "I will see that no one follows you — and I will keep an eye out for you on the road." The Enemy\'s attention falls sharply.', 'good'); }
            else UI.log('He recovers, and goes his way with heartfelt thanks.', 'good');
            if (Math.random() < 0.2) { const v = healthyVictim(); ail(v, 'fever'); UI.log(v.name + ' caught his fever.', 'bad'); }
          } },
        { label: 'Use athelas on him', note: '−1 athelas · quick, no risk', disabled: G.supplies.athelas < 1, disabledNote: 'No athelas',
          handler: () => {
            G.supplies.athelas--; changeMorale(8);
            if (Math.random() < 0.6) { changeAttention(-25); const n = befriendRanger(); guardRoad(n, 160); UI.log('The athelas works at once. He is a Ranger — ' + n + ' — and he owes you: "I\'ll walk the road ahead of you for a few days. Anything waiting there will deal with me first." The Enemy\'s attention falls sharply.', 'good'); }
            else UI.log('The athelas works at once. He thanks you and goes his way.', 'good');
          } },
        { label: 'Leave him some food', note: '−20 lbs food', disabled: G.supplies.food < 20, disabledNote: 'Not enough food',
          handler: () => { G.supplies.food -= 20; changeMorale(3); UI.log('You leave food and water within his reach.', 'dim'); } },
        { label: 'Walk on', note: '', handler: () => { changeMorale(-5); UI.log('Nobody says anything for a long while.', 'dim'); } },
      ],
    }),
  },
  {
    id: 'farmers_barn', max: 2,
    weight: c => SETTLED.includes(c.land) ? 2.5 : 0,
    decision: () => ({
      title: 'A farmer\'s barn',
      body: 'A farmer leaning on his gate offers his hay barn for the night. "Dry, at least. And the missus does a fair supper."',
      choices: [
        { label: 'Stay the night', note: '5 coin · 1 day · fed and rested', disabled: G.supplies.coin < 5, disabledNote: 'Need 5 coin',
          handler: () => { G.supplies.coin -= 5; G.day += 1; G.freeMeals = (G.freeMeals || 0) + 1; healAll(8); changeMorale(6); rollRecoveries(true); logNews(); UI.log('A hot supper and a dry night. Everyone feels better.', 'good'); } },
        { label: 'Pour him a pint for it', note: '−2% brew · he\'ll throw in supplies', disabled: G.beer < 2, disabledNote: 'Not enough brew',
          handler: () => { spillBrew(2); G.day += 1; G.freeMeals = (G.freeMeals || 0) + 1; healAll(8); changeMorale(8); G.supplies.food += 30; rollRecoveries(true); logNews();
            addNote('praised by a farmer over his own gate'); UI.log('He declares it the best ale he ever tasted and loads you up with bacon and bread. +30 lbs food.', 'good'); } },
        { label: 'Thank him and press on', note: '', handler: () => UI.log('You wave and keep walking.', 'dim') },
      ],
    }),
  },
  {
    id: 'toll_bridge', max: 2,
    weight: c => SETTLED.includes(c.land) ? 2 : 0,
    decision: () => ({
      title: 'A toll bridge',
      body: 'A rickety bridge over a deep, fast stream. A very large man sits on a stool in the middle of it. "Toll," he says.',
      choices: [
        { label: 'Pay the toll', note: '10 coin', disabled: G.supplies.coin < 10, disabledNote: 'Need 10 coin',
          handler: () => { G.supplies.coin -= 10; UI.log('He moves his stool. Barely.', 'dim'); } },
        { label: 'Pay him in brew', note: '−2% brew', disabled: G.beer < 2, disabledNote: 'Not enough brew',
          handler: () => { spillBrew(2); changeMorale(2); UI.log('He sniffs it, drinks it, and waves you across with something like a smile.', 'good'); } },
        { label: 'Find a ford upstream', note: 'Lose a day · cold and wet',
          handler: () => { G.day += 1; if (Math.random() < 0.35) { const v = healthyVictim(); ail(v, 'chill'); UI.log('A day wading upstream. ' + v.name + ' has a chill.', 'bad'); } else UI.log('A day wading upstream. Cold, but free.', 'dim'); } },
      ],
    }),
  },
  {
    id: 'lost_hobbit', max: 1,
    weight: () => G.miles < 300 ? 3 : 0,
    decision: () => ({
      title: 'A lost hobbit-child',
      body: 'A small tearful hobbit sits on a milestone. "I followed a fox and now I don\'t know where Bywater is."',
      choices: [
        { label: 'Walk him home', note: 'Lose most of a day', handler: () => { G.day += 1; G.miles = Math.max(0, G.miles - 10); G.supplies.food += 40; changeMorale(10);
          UI.log('His mother cries, his father shakes every hand twice, and you leave with a basket. +40 lbs food.', 'good'); } },
        { label: 'Point him the right way', note: '', handler: () => { changeMorale(2); UI.log('He trots off in roughly the right direction.', 'dim'); } },
      ],
    }),
  },
  {
    id: 'caravan', max: 2,
    // Merchants keep to settled lands and the great roads
    weight: c => SETTLED.includes(c.land) ? 2 : c.land === 'eriador' && G.currentRoute && G.currentRoute.modifier && G.currentRoute.modifier.flavor === 'road' ? 1 : 0,
    decision: () => ({
      title: 'A merchant caravan',
      body: 'Three wagons and a dozen guards, heading west. The merchants will trade — at a price.',
      choices: [
        { label: 'Browse their wares', note: 'Road prices — steep', handler: () => Game.openCaravan() },
        { label: 'Sell them a jug of brew', note: G.beer >= JUG ? '−' + JUG + '% brew → +' + Math.round(jugPrice() * 1.2) + ' coin' : 'Not enough brew', disabled: G.beer < JUG,
          handler: () => { const p = Math.round(jugPrice() * 1.2); G.beer -= JUG; G.supplies.coin += p; UI.log('Merchants pay well for good beer on the road. +' + p + ' coin.', 'good'); } },
        { label: 'Wave and walk on', note: '', handler: () => UI.log('The caravan creaks past.', 'dim') },
      ],
    }),
  },
  {
    id: 'black_rider', max: 3,
    weight: c => G.miles < 700 && G.attention >= 30 && !c.dark ? 3 + G.attention / 20 : 0,
    decision: () => ({
      title: 'A Black Rider',
      body: 'Hoofbeats on the road behind. A black horse, a black rider, stooping low in the saddle as though sniffing the air.',
      choices: [
        { label: 'Hide off the road', note: 'Lose 6 miles · ' + Math.round((0.85 - G.attention / 200) * 100) + '% chance he passes by',
          handler: () => {
            G.miles = Math.max(0, G.miles - 6);
            if (Math.random() < 0.85 - G.attention / 200) { changeAttention(-8); UI.log('He passed within a stone\'s throw. Nobody breathed.', 'good'); }
            else { changeAttention(20); changeMorale(-8); const v = damageRandom(6); UI.log('He turned his hooded head straight toward you and cried out — a cold, terrible sound. ' + (v ? v.name : 'Someone') + ' fell sick with dread.', 'bad'); }
          } },
        { label: 'Keep walking, heads down', note: 'He will mark you',
          handler: () => { changeAttention(20); changeMorale(-6); UI.log('He rides past slowly, and you feel his attention like cold water down your back.', 'bad'); } },
        { label: 'Run for it', note: 'Exhausting · might outdistance him',
          handler: () => { damageAll(3); G.miles += 12; if (Math.random() < 0.5) { changeAttention(-5); UI.log('You ran until you couldn\'t, and the hoofbeats faded behind you.', 'good'); } else { changeAttention(12); UI.log('You ran — and he saw you run.', 'bad'); } } },
      ],
    }),
  },
  {
    id: 'old_ruins', max: 2,
    // Ruins of Arnor in Eriador, of Eregion on the Gap road, of Gondor in Ithilien
    weight: c => ['eriador', 'dunland', 'ithilien', 'rhovanion'].includes(c.land) ? 2.5 : 0,
    decision: () => ({
      title: 'Old ruins',
      body: 'Tumbled stones of some forgotten watchtower, half-swallowed by brambles. Anything could be in there.',
      choices: [
        { label: 'Search the ruins', note: 'Lose half a day · who knows',
          handler: () => {
            G.miles = Math.max(0, G.miles - 9);
            const r = Math.random();
            if (r < 0.35) { G.supplies.blades++; UI.log('Under a fallen lintel: an old sword, still sharp. +1 blade.', 'good'); }
            else if (r < 0.6) { const a = rand(8, 15), c = rand(10, 25); G.supplies.arrows += a; G.supplies.coin += c; UI.log('A forgotten cache. +' + a + ' arrows · +' + c + ' coin.', 'good'); }
            else if (r < 0.82) UI.log('Nothing but nettles and old bones.', 'dim');
            else { const v = damageRandom(12); changeAttention(5); UI.log('Something was living in there, and it did not want visitors. ' + (v ? v.name : 'Someone') + ' was hurt.', 'bad'); }
          } },
        { label: 'Leave them alone', note: '', handler: () => UI.log('Some things are best left buried.', 'dim') },
      ],
    }),
  },
  {
    id: 'orc_tracks', max: 2,
    weight: c => ['mountains', 'dunland', 'rhovanion', 'rohan', 'ithilien', 'wilds'].includes(c.land) ? 2 + G.attention / 30 : 0,
    decision: () => ({
      title: 'Fresh orc tracks',
      body: 'Iron-shod boots, a lot of them, crossing the path not an hour ago.',
      choices: [
        { label: 'Take a wide detour', note: 'Lose a day · lose them too', handler: () => { G.day += 1; changeAttention(-10); UI.log('A long day the long way round. No sign of them.', 'dim'); } },
        { label: 'Press on carefully', note: 'They may still be near',
          handler: () => { changeAttention(8); if (Math.random() < 0.35) { const r = resolveFight(6); const v = damageRandom(r === 'rout' ? 3 : r === 'win' ? 8 : 16); UI.log('They were still near. A short ugly fight' + (r === 'rout' || r === 'win' ? ' — you won it.' : '. ' + (v ? v.name : 'Someone') + ' was hurt.'), r === 'rout' || r === 'win' ? 'good' : 'bad'); } else UI.log('The tracks turn away north. You breathe again.', 'good'); } },
        { label: 'Follow them and strike first', note: oddsNote(5) + ' · loot if you win',
          handler: () => { const r = resolveFight(5); changeAttention(4);
            if (r === 'rout' || r === 'win') { const f = rand(20, 50), a = rand(5, 15); G.supplies.food += f; G.supplies.arrows += a; damageRandom(r === 'rout' ? 2 : 8); UI.log('You caught them sleeping. +' + f + ' lbs food · +' + a + ' arrows.', 'good'); }
            else { damageAll(rand(4, 8)); damageRandom(rand(10, 18)); UI.log('They were not sleeping. You got away, but not cleanly.', 'bad'); } } },
      ],
    }),
  },
  {
    id: 'wandering_elves', max: 1,
    weight: c => c.land === 'shire' || c.land === 'eriador' ? 1.5 : 0,
    decision: () => ({
      title: 'Elves in the woods',
      body: 'Singing, far off between the trees — clear voices in a language older than the hills. A company of Elves, walking west.',
      choices: [
        { label: 'Join them for the night', note: 'Feast, rest and safety', handler: () => { G.freeMeals = (G.freeMeals || 0) + 1; G.day += 1; healAll(12); changeMorale(12); changeAttention(-20); rollRecoveries(true); logNews();
          addNote('toasted under the stars by wandering Elves'); UI.log('A night of light and song. In the morning the Elves are gone, and so is anyone who was following you.', 'good'); } },
        { label: 'Trade with them', note: 'Elven food and athelas — they want ale',
          handler: () => Game.decide(roadTraderDecision('elves', 'Trading with the Elves', 'The Elves have little use for coin, but they are curious about your brew.')) },
        { label: 'Listen a while, then go on', note: '', handler: () => { changeMorale(4); UI.log('You stand and listen until the singing fades.', 'dim'); } },
      ],
    }),
  },
  {
    id: 'dice_game', max: 2,
    weight: c => c.nearTown && SETTLED.includes(c.land) && !c.dark ? 2.5 : 0,
    decision: () => ({
      title: 'Dice by the roadside',
      body: 'A cheerful group at a roadside inn are throwing dice. "Care to try your luck, little masters?"',
      choices: [
        { label: 'Bet 10 coin', note: 'Win 20, or lose it all', disabled: G.supplies.coin < 10, disabledNote: 'Need 10 coin',
          handler: () => { if (Math.random() < 0.45) { G.supplies.coin += 10; UI.log('Double sixes! +10 coin.', 'good'); } else { G.supplies.coin -= 10; UI.log('Snake eyes. −10 coin.', 'bad'); } } },
        { label: 'Bet a jug of brew', note: '−' + JUG + '% brew or +25 coin', disabled: G.beer < JUG, disabledNote: 'Not enough brew',
          handler: () => { if (Math.random() < 0.5) { G.supplies.coin += 25; UI.log('You win. They pay up rather than lose the jug. +25 coin.', 'good'); } else { G.beer -= JUG; UI.log('You lose. They drink your brew in front of you, loudly praising it.', 'bad'); } } },
        { label: 'Not today', note: '', handler: () => UI.log('You keep your coin.', 'dim') },
      ],
    }),
  },
  {
    id: 'ranger_camp', max: 2,
    // Rangers of the North in Eriador; Rangers of Ithilien in the south
    weight: c => c.land === 'eriador' || c.land === 'ithilien' ? 2.5 : c.land === 'shire' ? 0.8 : 0,
    decision: () => ({
      title: 'A Ranger\'s fire',
      body: 'A grim man in a grey-green cloak sits by a small, careful fire. He watches you come without moving his hand from his sword.',
      choices: [
        { label: 'Trade with him', note: 'Arrows, athelas, dried meat',
          handler: () => Game.decide(roadTraderDecision('ranger', 'Trading with a Ranger', 'He has arrows fletched with grey goose, athelas, and strips of dried meat.')) },
        { label: 'Share a round by his fire', note: '−3% brew · make a friend who knows the wild', disabled: G.beer < 3 || !!G.pathFlags.rangerFriend, disabledNote: G.pathFlags.rangerFriend ? 'You already have a Ranger friend' : 'Not enough brew',
          handler: () => { spillBrew(3); const n = befriendRanger(); changeMorale(5); changeAttention(-8);
            UI.log('He thaws by the second cup. His name is ' + n + '. "I will keep an eye on you, little brewers. You may see me again — at the fords, most likely."', 'good'); } },
        { label: 'Ask about the road ahead', note: 'Rangers see everything',
          handler: () => { const l = talkLines(1, 'ranger')[0]; UI.log(l.line + ' — a Ranger', 'good'); changeAttention(-5); } },
        { label: 'Nod and keep walking', note: '', handler: () => UI.log('He nods back. That is all.', 'dim') },
      ],
    }),
  },
  {
    id: 'peddler', max: 3,
    weight: c => SETTLED.includes(c.land) ? 2.5 : 0,
    decision: () => roadTraderDecision('peddler', 'A peddler on the road', 'A tinker with a rattling cart full of odds and ends hails you. "Trade, little masters?"'),
  },
  {
    id: 'flooded_road', max: 2,
    weight: c => (c.weather === 'rain' || c.weather === 'storm') && SETTLED.concat(['eriador']).includes(c.land) ? 4 : 0,
    decision: () => ({
      title: 'The road is flooded',
      body: 'Brown water across the road as far as you can see. Knee-deep, maybe more.',
      choices: [
        { label: 'Wade through', note: 'Risky for the keg and the food',
          handler: () => { if (Math.random() < 0.4) { const f = rand(15, 40); G.supplies.food = Math.max(0, G.supplies.food - f); G.brewQ = clamp(G.brewQ - 3, 0, 100); UI.log('A pony stumbled in a hidden ditch. −' + f + ' lbs food, and the keg took a soaking.', 'bad'); } else UI.log('Wet to the waist, but through.', 'dim'); } },
        { label: 'Wait for it to drain', note: 'Lose a day', handler: () => { G.day += 1; UI.log('A wet day waiting. The water drops by evening.', 'dim'); } },
        { label: 'Go around by the hills', note: 'Lose 15 miles', handler: () => { G.miles = Math.max(0, G.miles - 15); UI.log('A long muddy detour.', 'dim'); } },
      ],
    }),
  },
];

function pickChoiceEvent(ctx) {
  const seen = G._choiceSeen = G._choiceSeen || {};
  const pool = CHOICE_EVENTS
    .filter(e => (seen[e.id] || 0) < e.max && !(guardActive() && GUARDED_OFF.includes(e.id)))
    .map(e => ({ e, w: e.weight(ctx) }))
    .filter(x => x.w > 0);
  if (!pool.length) return null;
  const total = pool.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * total;
  for (const x of pool) { r -= x.w; if (r <= 0) { seen[x.e.id] = (seen[x.e.id] || 0) + 1; return x.e.decision(ctx); } }
  return null;
}
