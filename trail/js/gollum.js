// ═══════════════════════════════════════════ GOLLUM
// From about the Misty Mountains on, something starts following the keg.
// A recurring arc, Oregon-Trail-sized: a few small events across the
// second half of the journey, and a payoff at Mount Doom.
//
// G.gollum.stage:
//   none      — not yet
//   shadow    — eyes in the dark; first thefts will come
//   thief     — you ignored him; he keeps stealing brew
//   appeased  — you leave a cup out; he stops stealing and may help
//   guide     — caught and made to guide: shortcuts… and a betrayal at Shelob's lair
//   tied      — caught and left tied to a tree; may come back, bitter
//   pitied    — caught and let go; he leaves you alone
//   dead      — caught and killed; he's gone, and the company knows what it did

function gollumPresent() {
  return ['shadow', 'thief', 'appeased', 'guide', 'tied', 'pitied'].includes(G.gollum && G.gollum.stage);
}

// How likely he is to pick up your trail today. He isn't drawn by the
// Enemy, but by the same things that draw the Enemy's eye: campfires, noise,
// tracks, talk on the road. A party that travels unseen may never meet him.
// Moria is his own ground: going under the mountains makes him far more
// likely to find you.
function gollumFindChance(dark) {
  const a = (G.attention || 0) / 100;
  let p = 0.0008 + a * a * 0.08;                   // over the ~110 days after Moria: unseen ≈ 10–35%, watched ≈ 90%+
  if (dark) p += 0.05;                             // a few days in Moria add roughly another 1 in 4
  if (G.coldCamp) p *= 0.6;                        // no firelight to follow
  return p;
}

function gollumTick() {
  const g = G.gollum;
  if (!g) return null;
  const dark = typeof Scene !== 'undefined' && Scene.currentKey() === 'dark';

  if (g.stage === 'none') {
    if (G.miles >= 900 && G.beer > 0 && Math.random() < gollumFindChance(dark)) {
      g.stage = 'shadow'; g.since = G.day;
      return {
        title: 'Something is following you',
        text: dark ? 'Soft, slapping footsteps in the dark behind you. When you stop, they stop.'
                   : 'At night, two pale lamps of eyes at the edge of the firelight. Gone when you look straight at them.',
        aftermath: 'Whatever it is, it seems very interested in the keg.',
        bad: true,
      };
    }
    return null;
  }

  if ((g.stage === 'shadow' || g.stage === 'thief') && G.beer > 2) {
    if (Math.random() < (g.stage === 'shadow' ? 0.045 : 0.04)) {
      // A thief who's got away with it grows bold — sooner or later he's caught with his hand on the tap
      if (g.stage === 'thief' && Math.random() < 0.3) {
        spillBrew(1);
        UI.log('A splash and a squeal in the night: someone tripped over the thief with his mouth to the tap.', 'bad');
        return { decision: gollumCaught() };
      }
      return { decision: gollumTheft() };
    }
    return null;
  }

  if (g.stage === 'appeased') {
    if (G.beer >= 1 && Math.random() < 0.05) {
      spillBrew(1);
      return { title: 'A cup left out', text: 'Empty by morning and licked clean. "Nice hobbitses," whispers a voice in the dark.', aftermath: '−1% brew.', bad: false };
    }
    if (G.day - g.since >= 8 && Math.random() < 0.05) return gollumHelps('He has been watching the road for you.');
    return null;
  }

  if (g.stage === 'guide' && Math.random() < 0.04) return gollumHelps('Sméagol knows the ways, yes he does.');

  if (g.stage === 'tied' && G.miles - (g.mile || 0) > 700 && G.beer > 2 && Math.random() < 0.04) {
    g.stage = 'thief';
    const lost = Math.round(spillBrew(rand(4, 7)));
    return { title: 'He\'s back', text: 'He chewed through the rope. The keg is lighter, and someone has scratched "THIEVESES" into it.', aftermath: '−' + lost + '% brew. He is stealing again.', bad: true };
  }
  return null;
}

function gollumHelps(text) {
  if (Math.random() < 0.5) {
    G.miles += 18;
    return { title: 'Sméagol shows the way', text: text + ' A hidden path through the rocks saves you most of a day.', aftermath: '+18 miles.', bad: false };
  }
  changeAttention(-12);
  return { title: 'Sméagol\'s warning', text: text + ' "Orcses ahead, master. This way, quick, quiet." You slip past unseen.', aftermath: 'The Enemy\'s attention falls.', bad: false };
}

function gollumTheft() {
  const lost = Math.round(spillBrew(rand(2, 4)));
  const g = G.gollum;
  const catchChance = clamp(0.55 + (G.pathFlags.metStrider ? 0.2 : 0) + (G.coldCamp ? 0.1 : 0), 0, 0.85);
  return {
    title: 'Brew missing in the night',
    body: 'The keg is ' + lost + '% lighter this morning. Long, flat, wet footprints lead away from it, and out in the dark something whispers: "Precious… our precious…"',
    choices: [
      { label: 'Set a watch tonight', note: Math.round(catchChance * 100) + '% chance to catch the thief · a tiring night',
        handler: () => {
          const v = healthyVictim();
          if (v && Math.random() < 0.5) ail(v, 'sleepless');
          if (Math.random() < catchChance) return Game.decide(gollumCaught());
          g.stage = 'thief';
          UI.log('Nothing comes. In the morning, the tap is wet again.', 'bad');
          spillBrew(1);
        } },
      { label: 'Leave a cup out for it', note: 'A little brew now and then · it might stop stealing',
        handler: () => { g.stage = 'appeased'; g.since = G.day; spillBrew(1); UI.log('You leave a full cup on a rock. In the morning it is empty, and the keg untouched.', 'dim'); } },
      { label: 'Ignore it', note: 'It will keep stealing',
        handler: () => { g.stage = 'thief'; UI.log('Probably a fox. Probably.', 'dim'); } },
    ],
  };
}

function gollumCaught() {
  const g = G.gollum;
  return {
    title: 'Caught!',
    body: 'Wriggling in a rope: a thin, grey, wretched creature with huge pale eyes. "Don\'t hurt us! Sméagol only wanted a taste, a little taste, precious…"',
    choices: [
      { label: 'Make him guide you', note: 'He knows secret ways. Can he be trusted?',
        handler: () => { g.stage = 'guide'; g.since = G.day; UI.log('"Sméagol will help. Sméagol swears, on the… on the keg." He leads the way, looking back too often.', 'dim'); } },
      { label: 'Tie him to a tree and leave him', note: 'Safe — for now',
        handler: () => { g.stage = 'tied'; g.mile = G.miles; UI.log('You leave him tied and cursing. "Thieveses! We hates them!"', 'dim'); } },
      { label: 'Kill him', note: 'He\'ll never trouble you again · the company won\'t forget it',
        handler: () => { g.stage = 'dead'; G.pathFlags.killedGollum = true; changeMorale(-15);
          UI.log('It is quickly done. Nobody speaks for the rest of the day, and nobody looks at whoever did it. The keg is safe. Somehow it feels heavier.', 'bad'); } },
      { label: 'Let him go', note: 'Pity stays your hand',
        handler: () => { g.stage = 'pitied'; changeMorale(5); UI.log('You cut the rope. He stares at you a long moment, then scuttles off into the dark.', 'good'); } },
    ],
  };
}
