// ═══════════════════════════════════════════ RANDOM TRAVEL EVENTS
// Each event: { id, weight, bad, title, text, apply() }
// apply() mutates state and returns an optional "aftermath" string.

const TRAVEL_EVENTS = [
  {
    id: 'rain', weight: 8, bad: true,
    title: 'Heavy rain',
    text: 'A cold drenching rain slows the party. The road turns to mud.',
    apply() { damageAll(3); G.day += 1; return 'Lost a day.'; }
  },
  {
    id: 'fog', weight: 5, bad: true,
    title: 'Thick fog',
    text: 'A grey fog swallows the road. You navigate half-blind.',
    apply() { G.miles = Math.max(0, G.miles - 8); return 'Lost 8 miles.'; }
  },
  {
    id: 'wolves', weight: 6, bad: true,
    title: 'Wolves',
    text: 'Wolves howl at the edge of camp. They test the fire and are driven off.',
    apply() { const v = damageRandom(Math.round(6 * mightScale())); return (v ? v.name : 'Someone') + ' was bitten.' + (partyMight() >= 5 ? ' The rest were driven off with steel.' : ''); }
  },
  {
    id: 'orc_scouts', weight: 5, bad: true,
    title: 'Orc scouts',
    text: 'A small orc patrol spots the party. You scatter them with torch and steel.',
    apply() { const k = mightScale(); damageAll(Math.round(4 * k)); damageRandom(Math.round(10 * k)); if (G.supplies.arrows > 0) G.supplies.arrows = Math.max(0, G.supplies.arrows - rand(1, 3)); return k < 0.9 ? 'Your blades made short work of them. Light wounds.' : k > 1.2 ? 'Too few fighters. Bad wounds.' : 'Wounds taken.'; }
  },
  {
    id: 'lame_pony', weight: 5, bad: true,
    title: 'A pony goes lame',
    text: 'One of the pack ponies pulls up lame on rocky ground.',
    apply() {
      if (G.supplies.ponies > 0) G.supplies.ponies--;
      const lost = rand(20, 50);
      G.supplies.food = Math.max(0, G.supplies.food - lost);
      return '−1 pony · −' + lost + ' lbs food.';
    }
  },
  {
    id: 'barrel_leak', weight: 5, bad: true,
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
    id: 'keg_jostle', weight: 4, bad: true,
    title: 'A rough stretch of road',
    text: 'The keg bangs against the pony\'s flank all afternoon. You can hear it sloshing.',
    apply() {
      const q = hasLiving('cooper') ? 2 : 5;
      G.brewQ = clamp(G.brewQ - q, 0, 100);
      return 'Brew quality −' + q + '.';
    }
  },
  {
    id: 'night_tapping', weight: 3, bad: true,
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
    id: 'exhaustion', weight: 4, bad: true,
    title: 'A companion is exhausted',
    text: 'Too many days without rest. Someone cannot keep pace.',
    apply() { const n = infectRandom('exhaustion'); return n ? n + ' is exhausted.' : ''; }
  },
  {
    id: 'illness', weight: 5, bad: true,
    title: 'Illness in camp',
    text: 'Someone wakes feverish and weak.',
    apply() {
      const id = pick(['fever','dysentery','chill']);
      const n = infectRandom(id);
      const ill = ILLNESSES.find(i => i.id === id);
      return n ? n + ' has ' + ill.label + '.' : '';
    }
  },
  {
    id: 'wrong_turn', weight: 4, bad: true,
    title: 'Wrong turn',
    text: 'A fork in the road, a wrong guess, hours of backtracking.',
    apply() { G.miles = Math.max(0, G.miles - 15); return 'Lost 15 miles.'; }
  },
  {
    id: 'thief', weight: 3, bad: true,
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
  {
    id: 'clear_stream', weight: 8, bad: false,
    title: 'A clear stream',
    text: 'Cold clean water. Everyone drinks deep and refills every skin.',
    apply() { healAll(5); return 'All +5 health.'; }
  },
  {
    id: 'abandoned_camp', weight: 5, bad: false,
    title: 'Abandoned camp',
    text: 'A cold fire and scattered packs. Something useful was left behind.',
    apply() {
      const f = rand(20, 60);
      G.supplies.food += f;
      const c = rand(5, 20);
      G.supplies.coin += c;
      return '+' + f + ' lbs food · +' + c + ' coin.';
    }
  },
  {
    id: 'good_weather', weight: 6, bad: false,
    title: 'Fair weather',
    text: 'Clear skies and a firm road. The ponies step lightly.',
    apply() { G.miles += 10; return '+10 miles.'; }
  },
  {
    id: 'shortcut', weight: 3, bad: false,
    title: 'A local shortcut',
    text: 'An old path, barely visible. It cuts a full day off the road.',
    apply() { G.miles += 18; return '+18 miles.'; }
  },
  {
    id: 'ranger', weight: 3, bad: false,
    title: 'Ranger waymark',
    text: 'Three cuts on a roadside stone — a ranger cache nearby.',
    apply() {
      G.supplies.food += rand(15, 35);
      return '+food found.';
    }
  },
  {
    id: 'eagle', weight: 2, bad: false,
    title: 'A great eagle overhead',
    text: 'A vast shadow crosses the sun. The party takes heart.',
    apply() { healAll(3); addNote('a hint of altitude and open sky'); return 'All +3 health.'; }
  },
  {
    id: 'wild_hops', weight: 4, bad: false,
    title: 'Wild hops on a hedgerow',
    text: 'Green cones climbing an old hedge, sticky and fragrant.',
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
    id: 'wild_berries', weight: 6, bad: false,
    title: 'Wild berries',
    text: 'A hillside thick with brambles and ripe fruit.',
    apply() { const f = rand(10, 25); G.supplies.food += f; return '+' + f + ' lbs food.'; }
  },
];
