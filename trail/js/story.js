// ═══════════════════════════════════════════ THE FELLOWSHIP'S OWN STORIES
// Each companion has a few personal moments along the road — only while
// they're alive, and some pay off later. When someone dies you feel it:
// the next time their skill would have helped, the game remembers them.
// At the end, an epilogue says what became of everyone.

function companionByRole(rk) { return G.companions.find(c => c.rk === rk && c.health > 0); }

// Name of a companion with this trade who has died (for "you miss them" lines)
function missed(rk) {
  const c = G.companions.find(x => x.rk === rk && x.health <= 0);
  return c ? c.name : null;
}

const STORY = [
  // ── Hop Farmer ────────────────────────────────────────────────────
  { rk: 'hop_farmer', id: 'hop1', at: () => G.miles >= 110,
    beat: (c) => ({ decision: {
      title: c.name + ' stops at the last hedgerow',
      body: c.name + ' stops at the edge of the Shire, beside an old hop-bine climbing a hedge, and doesn\'t move for a long while.\n\n"If I take one more step, it\'ll be the furthest I\'ve ever been from home."',
      choices: [
        { label: 'Wait while ' + c.name + ' takes a cutting of the hops', note: 'Something of home to carry',
          handler: () => { G.pathFlags.hopCutting = true; changeMorale(5); UI.log(c.name + ' wraps a hop cutting in damp cloth with a handful of Shire earth, and tucks it in a pocket. Then takes the step.', 'good'); } },
        { label: '"Come on. It\'s just a hedge."', note: '',
          handler: () => { changeMorale(-2); UI.log(c.name + ' takes the step without another word.', 'dim'); } },
      ] } }) },
  { rk: 'hop_farmer', id: 'hop2', at: () => G.miles >= 1050,
    beat: (c) => ({ decision: {
      title: c.name + ' is homesick',
      body: c.name + ' has gone quiet for days. Tonight it comes out all at once: the harvest will be in by now, the oast-houses smoking, the whole of Hobbiton smelling of hops. "And here\'s us. Wherever this is."',
      choices: [
        { label: 'Stop a day and let ' + c.name + ' talk about home', note: '1 day · spirits lift',
          handler: () => { G.day += 1; changeMorale(12); Object.keys(G.illnesses).forEach(n => { if (G.illnesses[n] === 'sleepless') delete G.illnesses[n]; });
            UI.log('A whole day of stories about hops and harvests and the Green Dragon. By evening everyone is laughing.', 'good'); } },
        { label: 'Pour ' + c.name + ' a cup of home', note: '−2% brew', disabled: G.beer < 2, disabledNote: 'Not enough brew',
          handler: () => { spillBrew(2); changeMorale(8); UI.log(c.name + ' drinks it slowly, eyes closed. "Tastes like the Shire. Just about."', 'good'); } },
        { label: 'Press on', note: 'There isn\'t time',
          handler: () => { changeMorale(-6); UI.log(c.name + ' nods, and walks on, and says nothing more about it.', 'dim'); } },
      ] } }) },
  { rk: 'hop_farmer', id: 'hop3', at: () => G.miles >= 1700 && !G.pathFlags.inMordor,
    beat: (c) => G.pathFlags.hopCutting
      ? (changeMorale(10), addNote('a hop cutting from the Shire, sprouting in Rohan'),
         { title: 'The cutting has sprouted', text: 'The hop cutting ' + c.name + ' took from the last hedge in the Shire has put out a green shoot in its pocketful of Shire earth. ' + c.name + ' shows it to everyone. Twice.', aftermath: 'Spirits up.', bad: false })
      : (changeMorale(2), { title: 'Wild hops of Rohan', text: c.name + ' finds hops growing wild on the plains of Rohan, sniffs them, and pronounces them "not a patch on ours."', aftermath: '', bad: false }) },

  // ── Maltster ──────────────────────────────────────────────────────
  { rk: 'maltster', id: 'malt1', at: () => G.miles >= 200 && G.miles < 700,
    beat: (c) => { G.supplies.coin += 10;
      return { title: c.name + ' haggles for sport', text: c.name + ' spends an evening arguing with a carter over the price of barley — not buying any, just to keep in practice — and somehow comes away with ten coin.', aftermath: '+10 coin.', bad: false }; } },
  { rk: 'maltster', id: 'malt2', at: () => landOf() === 'rohan' || (G.miles >= 1450 && G.miles < 1990),
    beat: (c) => ({ decision: {
      title: 'The barley of Rohan',
      body: c.name + ' wades into a field of the horse-lords\' barley, chews a grain, and goes very still. "This. This is what\'s been missing from every malt I ever made."',
      choices: [
        { label: 'Buy a sack of Rohan barley', note: '15 coin · for the brewing to come', disabled: G.supplies.coin < 15, disabledNote: 'Need 15 coin',
          handler: () => { G.supplies.coin -= 15; G.pathFlags.rohanBarley = true; changeMorale(5); addNote('a hint of Rohan barley, carried home for next year'); UI.log(c.name + ' carries the sack personally and won\'t let anyone else touch it.', 'good'); } },
        { label: 'Not now', note: '', handler: () => UI.log(c.name + ' sighs and pockets a handful of grain anyway.', 'dim') },
      ] } }) },
  { rk: 'maltster', id: 'malt3', at: () => G.location === 'Minas Tirith' || (G.miles >= 1990 && G.miles < 2100),
    beat: (c) => ({ decision: {
      title: 'Refugees at the gate',
      body: 'Families from the burning villages of Anórien crowd the road outside the city, with nothing. ' + c.name + ' — who has never in their life paid full price for anything — is already counting out coin.',
      choices: [
        { label: 'Let ' + c.name + ' give them 20 coin', note: 'You\'ll be short in Mordor', disabled: G.supplies.coin < 20, disabledNote: 'You don\'t have 20 coin',
          handler: () => { G.supplies.coin -= 20; changeMorale(10); addAch('kindness', 'Gave to the refugees of Anórien'); UI.log('"Don\'t tell anyone," says ' + c.name + '. "I\'ve a reputation."', 'good'); } },
        { label: '"We need it more."', note: '', handler: () => { changeMorale(-4); UI.log(c.name + ' puts the coin away, slowly.', 'dim'); } },
      ] } }) },

  // ── Taproom Hand ──────────────────────────────────────────────────
  { rk: 'taproom_hand', id: 'tap1', at: () => G.miles >= 50,
    beat: (c) => { changeMorale(6);
      return { title: c.name + ' starts a walking song', text: 'A song about a hobbit, a hill and a very large pie. By evening everyone knows the words, whether they wanted to or not.', aftermath: 'Spirits up.', bad: false }; } },
  { rk: 'taproom_hand', id: 'tap2', at: () => G.location === 'Rivendell' || (G.miles >= 690 && G.miles < 900),
    beat: (c) => { G.pathFlags.rivendellSong = true; changeMorale(6); addNote('sung over in the Hall of Fire');
      return { title: 'A song from the Hall of Fire', text: 'On your last night in Rivendell, ' + c.name + ' sat up by the fire with a very old hobbit who knew a great deal about rhymes. Now there is a brand-new drinking song about the keg.', aftermath: c.name + ' won\'t stop humming it.', bad: false }; } },
  { rk: 'taproom_hand', id: 'tap3', at: () => G.pathFlags.inMordor && G.miles >= 2250,
    beat: (c) => { const big = G.morale < 40; changeMorale(big ? 25 : 10);
      return { title: c.name + ' sings in the dark', text: G.pathFlags.rivendellSong
          ? 'When it is darkest, ' + c.name + ' starts to sing the song from Rivendell, very quietly. Nobody tells them to stop.'
          : 'When it is darkest, ' + c.name + ' starts humming the walking song from the Shire, very quietly. Nobody tells them to stop.',
        aftermath: big ? 'It is exactly what everyone needed.' : 'Spirits up.', bad: false }; } },

  // ── Cellarman ─────────────────────────────────────────────────────
  { rk: 'cellarman_c', id: 'cel1', at: () => G.miles >= 150,
    beat: (c) => ({ title: c.name + ' and the keg', text: c.name + ' checks the keg\'s temperature with the back of a hand every hour, talks to it at night, and has started calling it "the old girl".', aftermath: 'Nobody else is allowed to lift the tap.', bad: false }) },
  { rk: 'cellarman_c', id: 'cel2', at: () => G.miles >= 950 && G.weather && /cold|snow|heat/.test(G.weather.type),
    beat: (c) => { G.brewQ = clamp(G.brewQ + 4, 0, 100); const v = G.weather.type === 'heat';
      return { title: c.name + ' keeps watch over the keg', text: v ? c.name + ' spends the hottest hours fanning the keg in the shade and wrapping it in wet cloth.' : c.name + ' sleeps curled around the keg all night to keep the frost out of it.',
        aftermath: 'Brew quality +4.', bad: false }; } },
  { rk: 'cellarman_c', id: 'cel3', at: () => G.pathFlags.inMordor && G.miles >= 2400,
    beat: (c) => { G.brewQ = clamp(G.brewQ + 3, 0, 100); changeMorale(6);
      return { title: '"I\'ll carry her"', text: G.supplies.ponies <= 1
          ? 'With the ponies failing, ' + c.name + ' straps the keg on their own back without a word, and won\'t give it up.'
          : c.name + ' says, very seriously, that if the ponies give out they\'ll carry the old girl themselves. Everyone believes it.',
        aftermath: 'Spirits up.', bad: false }; } },

  // ── Cooper ────────────────────────────────────────────────────────
  { rk: 'cooper', id: 'coop1', at: () => G.miles >= 250,
    beat: (c) => { G.supplies.parts++;
      return { title: c.name + ' carves a stave', text: 'At every rest, ' + c.name + ' whittles at a length of fallen oak. Three days later it is a perfect spare stave.', aftermath: '+1 spare part.', bad: false }; } },
  { rk: 'cooper', id: 'coop2', at: () => G.miles >= 900,
    beat: (c) => { G.pathFlags.hoopTaught = true;
      return { title: 'A lesson in hoops', text: c.name + ' spends an evening teaching everyone how to seat a hoop on the keg. "Just in case," ' + c.name + ' says. Nobody likes the sound of that.', aftermath: 'The party has learned a cooper\'s trick.', bad: false }; } },
  { rk: 'cooper', id: 'coop3', at: () => G.miles >= 1950,
    beat: (c) => { changeMorale(5);
      return { title: '"Best I ever made"', text: c.name + ' runs a hand along the keg\'s staves, scarred and stained from two thousand miles. "She\'s held," ' + c.name + ' says. "Best I ever made."', aftermath: 'Spirits up.', bad: false }; } },
];

// One personal moment at a time, a few days apart.
function storyTick() {
  if (G.day - (G._lastStoryDay == null ? -99 : G._lastStoryDay) < 4) return null;
  G._story = G._story || {};
  for (const b of STORY) {
    if (G._story[b.id]) continue;
    const c = companionByRole(b.rk);
    if (!c) { if (missed(b.rk)) G._story[b.id] = 'gone'; continue; }
    if (!b.at()) continue;
    G._story[b.id] = true;
    G._lastStoryDay = G.day;
    return b.beat(c);
  }
  return null;
}

// What became of them all.
const EPILOGUE = {
  hop_farmer: (c) => G.pathFlags.hopCutting
    ? c.name + ' planted the hop cutting by the Party Field. The Shire\'s best beer has been brewed from it ever since.'
    : c.name + ' went home, and never left the Shire again, and was glad of it.',
  maltster: (c) => c.name + ' went into business, and nobody in the Shire ever got a fair price out of them again' + (G.pathFlags.rohanBarley ? ' — malting with barley from Rohan, which nobody else could get.' : '.'),
  taproom_hand: (c) => c.name + (G.pathFlags.rivendellSong ? ' sang the song from Rivendell at the Green Dragon every Highday for fifty years.' : ' kept the Green Dragon\'s taps for fifty years and told this story to anyone who would listen.'),
  cellarman_c: (c) => c.name + ' became cellarman at the Green Dragon, and still checked every barrel with the back of a hand.',
  cooper: (c) => c.name + ' went back to the cooperage. Every keg after carried a little carved mountain on the head.',
};
const REMEMBERED = {
  hop_farmer: (c) => c.name + '\'s hop-gardens went wild. Every spring the bines climb higher than anyone can remember.',
  maltster: (c) => 'In Bree, they still tell of the hobbit who out-haggled Butterbur. ' + c.name + ' would have liked that.',
  taproom_hand: (c) => 'Nobody sings ' + c.name + '\'s songs quite right. They sing them anyway.',
  cellarman_c: (c) => 'No keg has ever been kept as well as ' + c.name + ' kept the old girl.',
  cooper: (c) => 'The keg ' + c.name + ' made is still the finest the Shire has seen.',
};

function epilogueHtml(won) {
  const lines = G.companions.map(c => {
    const alive = c.health > 0;
    if (alive && c._leftYou) return '<li>' + Graves.esc(c.name) + ' walked home without you.</li>';
    const f = alive ? (won ? EPILOGUE[c.rk] : null) : REMEMBERED[c.rk];
    return f ? '<li class="' + (alive ? '' : 'lost') + '">' + Graves.esc(f(c)) + '</li>' : '';
  }).filter(Boolean);
  return lines.length ? '<div class="epilogue"><div class="epilogue-head">What became of them</div><ul>' + lines.join('') + '</ul></div>' : '';
}
