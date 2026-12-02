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
  { rk: 'hop_farmer', id: 'hop1', phase: 'early', weight: 0.5, at: () => G.miles >= 110,
    beat: (c) => ({ decision: {
      title: c.name + ' stops at the last hedgerow',
      body: c.name + ' stops at the edge of the Shire, beside an old hop-bine climbing a hedge, and doesn\'t move for a long while.\n\n"If I take one more step, it\'ll be the furthest I\'ve ever been from home."',
      choices: [
        { label: 'Wait while ' + c.name + ' takes a cutting of the hops', note: 'Something of home to carry',
          handler: () => { G.pathFlags.hopCutting = true; changeMorale(5); UI.log(c.name + ' wraps a hop cutting in damp cloth with a handful of Shire earth, and tucks it in a pocket. Then takes the step.', 'good'); } },
        { label: '"Come on. It\'s just a hedge."', note: '',
          handler: () => { changeMorale(-2); UI.log(c.name + ' takes the step without another word.', 'dim'); } },
      ] } }) },
  { rk: 'hop_farmer', id: 'hop2', phase: 'mid', at: () => G.miles >= 1050,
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
  { rk: 'hop_farmer', id: 'hop3', phase: 'late', at: () => G.miles >= 1700 && !G.pathFlags.inMordor,
    beat: (c) => G.pathFlags.hopCutting
      ? (changeMorale(10), addNote('a hop cutting from the Shire, sprouting in Rohan'),
         { title: 'The cutting has sprouted', text: 'The hop cutting ' + c.name + ' took from the last hedge in the Shire has put out a green shoot in its pocketful of Shire earth. ' + c.name + ' shows it to everyone. Twice.', aftermath: 'Spirits up.', bad: false })
      : (changeMorale(2), { title: 'Wild hops of Rohan', text: c.name + ' finds hops growing wild on the plains of Rohan, sniffs them, and pronounces them "not a patch on ours."', aftermath: '', bad: false }) },

  // ── Maltster ──────────────────────────────────────────────────────
  { rk: 'maltster', id: 'malt1', phase: 'early', at: () => G.miles >= 200 && G.miles < 700,
    beat: (c) => { G.supplies.coin += 10;
      return { title: c.name + ' haggles for sport', text: c.name + ' spends an evening arguing with a carter over the price of barley — not buying any, just to keep in practice — and somehow comes away with ten coin.', aftermath: '+10 coin.', bad: false }; } },
  { rk: 'maltster', id: 'malt2', phase: 'mid', at: () => landOf() === 'rohan' || (G.miles >= 1450 && G.miles < 1990),
    beat: (c) => ({ decision: {
      title: 'The barley of Rohan',
      body: c.name + ' wades into a field of the horse-lords\' barley, chews a grain, and goes very still. "This. This is what\'s been missing from every malt I ever made."',
      choices: [
        { label: 'Buy a sack of Rohan barley', note: '15 coin · for the brewing to come', disabled: G.supplies.coin < 15, disabledNote: 'Need 15 coin',
          handler: () => { G.supplies.coin -= 15; G.pathFlags.rohanBarley = true; changeMorale(5); addNote('a hint of Rohan barley, carried home for next year'); UI.log(c.name + ' carries the sack personally and won\'t let anyone else touch it.', 'good'); } },
        { label: 'Not now', note: '', handler: () => UI.log(c.name + ' sighs and pockets a handful of grain anyway.', 'dim') },
      ] } }) },
  { rk: 'maltster', id: 'malt3', phase: 'late', at: () => G.location === 'Minas Tirith' || (G.miles >= 1990 && G.miles < 2100),
    beat: (c) => ({ decision: {
      title: 'Refugees at the gate',
      body: 'Families from the burning villages of Anórien crowd the road outside the city, with nothing. ' + c.name + ' — who has never in their life paid full price for anything — is already counting out coin.',
      choices: [
        { label: 'Let ' + c.name + ' give them 20 coin', note: 'You\'ll be short in Mordor', disabled: G.supplies.coin < 20, disabledNote: 'You don\'t have 20 coin',
          handler: () => { G.supplies.coin -= 20; changeMorale(10); addAch('kindness', 'Gave to the refugees of Anórien'); UI.log('"Don\'t tell anyone," says ' + c.name + '. "I\'ve a reputation."', 'good'); } },
        { label: '"We need it more."', note: '', handler: () => { changeMorale(-4); UI.log(c.name + ' puts the coin away, slowly.', 'dim'); } },
      ] } }) },

  // ── Taproom Hand ──────────────────────────────────────────────────
  { rk: 'taproom_hand', id: 'tap1', phase: 'early', tag: 'song', weight: 0.5, at: () => G.miles >= 50,
    beat: (c) => { changeMorale(6);
      return { title: c.name + ' starts a walking song', text: 'A song about a hobbit, a hill and a very large pie. By evening everyone knows the words, whether they wanted to or not.', aftermath: 'Spirits up.', bad: false }; } },
  { rk: 'taproom_hand', id: 'tap2', phase: 'mid', tag: 'song', weight: 0.5, at: () => G.location === 'Rivendell' || (G.miles >= 690 && G.miles < 900),
    beat: (c) => { G.pathFlags.rivendellSong = true; changeMorale(6); addNote('sung over in the Hall of Fire');
      return { title: 'A song from the Hall of Fire', text: 'On your last night in Rivendell, ' + c.name + ' sat up by the fire with a very old hobbit who knew a great deal about rhymes. Now there is a brand-new drinking song about the keg.', aftermath: c.name + ' won\'t stop humming it.', bad: false }; } },
  { rk: 'taproom_hand', id: 'tap3', phase: 'late', tag: 'song', weight: 0.5, at: () => G.pathFlags.inMordor && G.miles >= 2250,
    beat: (c) => { const big = G.morale < 40; changeMorale(big ? 25 : 10);
      return { title: c.name + ' sings in the dark', text: G.pathFlags.rivendellSong
          ? 'When it is darkest, ' + c.name + ' starts to sing the song from Rivendell, very quietly. Nobody tells them to stop.'
          : 'When it is darkest, ' + c.name + ' starts humming the walking song from the Shire, very quietly. Nobody tells them to stop.',
        aftermath: big ? 'It is exactly what everyone needed.' : 'Spirits up.', bad: false }; } },

  // ── Cellarman ─────────────────────────────────────────────────────
  { rk: 'cellarman_c', id: 'cel1', phase: 'early', at: () => G.miles >= 150,
    beat: (c) => ({ title: c.name + ' and the keg', text: c.name + ' checks the keg\'s temperature with the back of a hand every hour, talks to it at night, and has started calling it "the old girl".', aftermath: 'Nobody else is allowed to lift the tap.', bad: false }) },
  { rk: 'cellarman_c', id: 'cel2', phase: 'mid', at: () => G.miles >= 950 && G.weather && /cold|snow|heat/.test(G.weather.type),
    beat: (c) => { G.brewQ = clamp(G.brewQ + 4, 0, 100); const v = G.weather.type === 'heat';
      return { title: c.name + ' keeps watch over the keg', text: v ? c.name + ' spends the hottest hours fanning the keg in the shade and wrapping it in wet cloth.' : c.name + ' sleeps curled around the keg all night to keep the frost out of it.',
        aftermath: 'Brew quality +4.', bad: false }; } },
  { rk: 'cellarman_c', id: 'cel3', phase: 'late', at: () => G.pathFlags.inMordor && G.miles >= 2400,
    beat: (c) => { G.brewQ = clamp(G.brewQ + 3, 0, 100); changeMorale(6);
      return { title: '"I\'ll carry her"', text: G.supplies.ponies <= 1
          ? 'With the ponies failing, ' + c.name + ' straps the keg on their own back without a word, and won\'t give it up.'
          : c.name + ' says, very seriously, that if the ponies give out they\'ll carry the old girl themselves. Everyone believes it.',
        aftermath: 'Spirits up.', bad: false }; } },

  // ── Cooper ────────────────────────────────────────────────────────
  { rk: 'cooper', id: 'coop1', phase: 'early', at: () => G.miles >= 250,
    beat: (c) => { G.supplies.parts++;
      return { title: c.name + ' carves a stave', text: 'At every rest, ' + c.name + ' whittles at a length of fallen oak. Three days later it is a perfect spare stave.', aftermath: '+1 spare gear.', bad: false }; } },
  { rk: 'cooper', id: 'coop2', phase: 'mid', at: () => G.miles >= 900,
    beat: (c) => { G.pathFlags.hoopTaught = true;
      return { title: 'A lesson in hoops', text: c.name + ' spends an evening teaching everyone how to seat a hoop on the keg. "Just in case," ' + c.name + ' says. Nobody likes the sound of that.', aftermath: 'The party has learned a cooper\'s trick.', bad: false }; } },
  { rk: 'cooper', id: 'coop3', phase: 'late', at: () => G.miles >= 1950,
    beat: (c) => { changeMorale(5);
      return { title: '"Best I ever made"', text: c.name + ' runs a hand along the keg\'s staves, scarred and stained from two thousand miles. "She\'s held," ' + c.name + ' says. "Best I ever made."', aftermath: 'Spirits up.', bad: false }; } },

  // ── more moments: each game uses only a few of these ─────────────
  { rk: 'hop_farmer', id: 'hop4', phase: 'early', at: () => G.miles >= 160 && G.miles < 650 && !G.pathFlags.inMordor,
    beat: (c) => { G.supplies.food += 20; changeMorale(4);
      return { title: c.name + ' sets snares', text: c.name + ' slips off at dusk with a length of twine and comes back with two fat coneys and a pocketful of wild thyme. "Proper supper tonight."', aftermath: '+20 lbs food.', bad: false }; } },
  { rk: 'hop_farmer', id: 'hop5', phase: 'mid', at: () => G.miles >= 750 && G.miles < 1500 && !['moria'].includes(landOf()),
    beat: (c) => ({ decision: {
      title: c.name + ' and the ponies',
      body: c.name + ' has taken over the ponies: brushing them down every night, picking stones out of their hooves, talking to them more than to anyone else.\n\n"They\'re carrying everything we own. Least we can do."',
      choices: [
        { label: 'Give the ponies a rest day', note: '1 day · ponies stronger', handler: () => { G.day += 1; settleDays(); G.pathFlags.poniesRested = G.day; changeMorale(3); UI.log('A day of grazing and sun. The ponies look ten years younger, and so does ' + c.name + '.', 'good'); } },
        { label: '"They\'re fine. Keep going."', note: '', handler: () => { UI.log(c.name + ' gives the lead pony an apple from their own ration and says nothing.', 'dim'); } },
      ] } }) },
  { rk: 'hop_farmer', id: 'hop6', phase: 'late', at: () => landOf() === 'ithilien' || (G.miles >= 2000 && G.miles < 2300 && !G.pathFlags.inMordor),
    beat: (c) => { healAll(6); changeMorale(6);
      return { title: 'Herbs in a green land', text: 'In a land of cedars and wild herbs, ' + c.name + ' finds sage, bay and something like parsley, and makes a stew that smells like a Shire kitchen. Even the ponies look interested.', aftermath: 'Everyone feels better.', bad: false }; } },

  { rk: 'maltster', id: 'malt4', phase: 'early', at: () => G.miles >= 120 && G.miles < 500,
    beat: (c) => ({ decision: {
      title: c.name + ' has a map',
      body: c.name + ' has been studying a map bought in the Shire and is sure there\'s a quicker way: across country, cutting off a long bend in the road.',
      choices: [
        { label: 'Trust the map', note: 'Could save a day — or cost one', handler: () => { if (Math.random() < 0.55) { G.miles += 20; UI.log('It works! ' + c.name + ' is unbearable about it for a week. +20 miles.', 'good'); } else { G.day += 1; settleDays(); UI.log('The map was wrong. A bog, a bramble-thicket, and a long way back. Lose 1 day.', 'bad'); } } },
        { label: 'Stick to the road', note: '', handler: () => UI.log(c.name + ' folds the map away, muttering.', 'dim') },
      ] } }) },
  { rk: 'maltster', id: 'malt5', phase: 'mid', at: () => G.miles >= 700 && G.miles < 1600,
    beat: (c) => { const f = 30 + Math.round(Math.random() * 20); G.supplies.food += f;
      return { title: c.name + ' counts everything', text: c.name + ' insists on a full stock-take, to everyone\'s annoyance, and finds a sack of oatmeal and two cheeses at the bottom of a pack that everyone had forgotten.', aftermath: '+' + f + ' lbs food.', bad: false }; } },
  { rk: 'maltster', id: 'malt6', phase: 'late', at: () => G.miles >= 1900 && G.miles < 2250 && !G.pathFlags.inMordor && G.beer >= 3,
    beat: (c) => ({ decision: {
      title: 'Thirsty soldiers',
      body: 'A company of Gondor\'s soldiers shares your camp. They haven\'t had a decent drink in months, and ' + c.name + ' has noticed.',
      choices: [
        { label: 'Let ' + c.name + ' sell them a taste', note: '−2% brew · coin', handler: () => { spillBrew(2); const k = 12 + Math.round(Math.random() * 10); G.supplies.coin += k; UI.log(c.name + ' charges by the thimble. +' + k + ' coin.', 'good'); } },
        { label: 'Pour it for free', note: '−2% brew · they\'ll guard the road ahead for a few days', handler: () => { spillBrew(2); changeAttention(-8); changeMorale(4); guardRoad('the soldiers of Gondor', 160); G.brewSharedWith.push('the soldiers of Gondor'); UI.log('The soldiers toast the Shire, and ride out ahead of you to clear the road for the next few days.', 'good'); } },
        { label: 'Keep it for Mordor', note: '', handler: () => UI.log(c.name + ' looks pained, but agrees.', 'dim') },
      ] } }) },

  { rk: 'taproom_hand', id: 'tap4', phase: 'early', at: () => G.location === 'Bree' || (G.miles >= 230 && G.miles < 420),
    beat: (c) => ({ decision: {
      title: c.name + ' is talking',
      body: 'In a crowded common room, ' + c.name + ' has an audience — and is telling them all about the keg, where it\'s going, and why.',
      choices: [
        { label: 'Let ' + c.name + ' enjoy it', note: 'Free drinks · but everyone hears', handler: () => { G.supplies.coin += 6; changeMorale(5); changeAttention(10); UI.log('Free drinks all night — and half of Bree now knows exactly what you\'re carrying.', 'bad'); } },
        { label: 'Drag ' + c.name + ' off to bed', note: '', handler: () => { changeMorale(-2); UI.log('"I was just getting to the good part!"', 'dim'); } },
      ] } }) },
  { rk: 'taproom_hand', id: 'tap5', phase: 'mid', at: () => landOf() === 'moria',
    beat: (c) => { changeAttention(12); if (typeof addDrums === 'function') addDrums(20);
      return { title: 'A stone down a well', text: c.name + ' drops a stone into a deep shaft, just to hear it land. It falls for a long time. Then, far below, something begins to knock — tap, tom, tap — and doesn\'t stop.', aftermath: 'The Enemy\'s attention rises.', bad: true }; } },
  { rk: 'taproom_hand', id: 'tap6', phase: 'late', at: () => G.location === 'Edoras' || G.location === 'Minas Tirith' || (G.miles >= 1700 && G.miles < 2100),
    beat: (c) => { const f = 25 + Math.round(Math.random() * 15); G.supplies.food += f; changeMorale(5);
      return { title: 'A crowd of children', text: c.name + ' tells the local children about the Shire — second breakfasts, mushroom-thieving, the Party Field — until their mothers come looking, and then go home and come back with food for the strange little travellers.', aftermath: '+' + f + ' lbs food.', bad: false }; } },

  { rk: 'cellarman_c', id: 'cel4', phase: 'early', at: () => G.miles >= 90 && G.miles < 600,
    beat: (c) => { G.brewShaken = 0; G.brewQ = clamp(G.brewQ + 2, 0, 100);
      return { title: c.name + '\'s method', text: c.name + ' insists the keg be turned a quarter-turn every morning and rested on a folded blanket every night. Everyone laughs. Then they taste it.', aftermath: 'The keg is settled.', bad: false }; } },
  { rk: 'cellarman_c', id: 'cel5', phase: 'mid', at: () => G.miles >= 700 && G.miles < 1800 && G.weather && G.weather.type !== 'snow',
    beat: (c) => ({ decision: {
      title: 'A cold spring',
      body: c.name + ' finds a spring welling up icy-cold among the rocks, and wants to sink the keg in it for a night to cool it right down.',
      choices: [
        { label: 'Stop for the night', note: '1 day · brew quality up', handler: () => { G.day += 1; settleDays(); G.brewQ = clamp(G.brewQ + 5, 0, 100); G.brewShaken = 0; UI.log('By morning the keg is beaded with cold and the brew is the best it\'s tasted in weeks.', 'good'); } },
        { label: 'No time', note: '', handler: () => UI.log(c.name + ' fills a waterskin from it, longingly.', 'dim') },
      ] } }) },
  { rk: 'cellarman_c', id: 'cel6', phase: 'late', at: () => G.miles >= 1900,
    beat: (c) => { ail(c, 'sleepless'); changeMorale(-3);
      return { title: c.name + ' won\'t sleep', text: c.name + ' sits up every night with a hand on the keg, convinced something will take it. Dark rings under the eyes. Nobody can talk them out of it.', aftermath: c.name + ' is sleepless.', bad: true }; } },

  { rk: 'cooper', id: 'coop4', phase: 'early', at: () => G.miles >= 100 && G.miles < 600,
    beat: (c) => { changeMorale(4); G.pathFlags.walkingStaves = true;
      return { title: 'Walking staffs', text: c.name + ' cuts and shapes a good ash staff for everyone in the party, each one a little different. "For the hills," ' + c.name + ' says.', aftermath: 'Spirits up.', bad: false }; } },
  { rk: 'cooper', id: 'coop5', phase: 'mid', at: () => G.miles >= 700 && G.miles < 1800 && !['moria'].includes(landOf()),
    beat: (c) => ({ decision: {
      title: 'A broken cart',
      body: 'A family of farmers sits beside the road with a cart on its side and a split wheel. ' + c.name + ' is already rolling up their sleeves.',
      choices: [
        { label: 'Stop and mend it', note: '1 day', handler: () => { G.day += 1; settleDays(); const f = 30 + Math.round(Math.random() * 20); G.supplies.food += f; changeMorale(6); UI.log('The wheel runs true by evening. The farmers press ' + f + ' lbs of food on you and won\'t take no.', 'good'); } },
        { label: 'Keep going', note: '', handler: () => { changeMorale(-3); UI.log(c.name + ' keeps looking back over their shoulder for a mile.', 'dim'); } },
      ] } }) },
  { rk: 'cooper', id: 'coop6', phase: 'late', at: () => G.miles >= 1950,
    beat: (c) => { const gone = G.companions.filter(x => x.health <= 0).map(x => x.name); changeMorale(gone.length ? 8 : 4);
      return gone.length
        ? { title: 'Names on the keg', text: 'One night ' + c.name + ' carves small letters into the keg\'s head with a knife-point: ' + gone.join(', ') + '. "So they get there too."', aftermath: 'Spirits up.', bad: false }
        : { title: 'A mark on the keg', text: c.name + ' carves a tiny mountain into the head of the keg, and a hobbit-hole beneath it. "There and back," ' + c.name + ' says.', aftermath: 'Spirits up.', bad: false }; } },
  // ── a few more, so each journey draws from a bigger pool ─────────
  { rk: 'hop_farmer', id: 'hop7', phase: 'mid', at: () => G.miles >= 600 && G.miles < 1800 && !['moria'].includes(landOf()) && !(G.weather && G.weather.type === 'storm'),
    beat: (c) => { healAll(3); G.miles = Math.max(0, G.miles - 8);
      return { title: c.name + ' smells the weather', text: c.name + ' stops, sniffs, and looks at the sky for a long time. "Rain by dark. Big rain." You make camp early under an overhang, and at dusk the heavens open on everything but you.', aftermath: 'A dry night. Lose 8 miles.', bad: false }; } },
  { rk: 'maltster', id: 'malt7', phase: 'early', at: () => G.miles >= 60 && G.miles < 700 && ['shire', 'eriador'].includes(landOf()),
    beat: (c) => { const f = 15 + Math.round(Math.random() * 10); G.supplies.food += f;
      return { title: 'A sack of oats', text: c.name + ' falls to talking with a farmer about the barley harvest, and walks away an hour later with a sack of oats and an invitation to come back for the wedding.', aftermath: '+' + f + ' lbs food.', bad: false }; } },
  { rk: 'taproom_hand', id: 'tap7', phase: 'mid', at: () => G.miles >= 500 && G.miles < 2200,
    beat: (c) => { changeMorale(6);
      return { title: 'A riddle game', text: c.name + ' starts a riddle game by the fire. It goes on far too long, gets very silly, and ends with everyone accusing everyone else of cheating.', aftermath: 'Spirits up.', bad: false }; } },
  { rk: 'cellarman_c', id: 'cel7', phase: 'early', at: () => G.miles >= 250 && G.miles < 900,
    beat: (c) => { changeMorale(3);
      return { title: c.name + ' tastes the keg', text: c.name + ' draws off a thimbleful, holds it to the light, sniffs, sips, and thinks for a long minute. "She\'ll do," is all ' + c.name + ' will say. From a cellarman, that\'s high praise.', aftermath: '', bad: false }; } },
  { rk: 'cooper', id: 'coop7', phase: 'mid', at: () => G.miles >= 700 && G.miles < 2000,
    beat: (c) => { G.supplies.parts += 1;
      return { title: 'Scrap iron', text: 'At an abandoned forge by the road, ' + c.name + ' finds a heap of old iron, lights the hearth for an hour, and beats out a hoop and two pony-shoes.', aftermath: '+1 spare gear.', bad: false }; } },
];

// Personal moments should feel special. Each game draws only 3–5 of them
// from the whole pool (at most one per companion), favouring a spread across
// the road, and they come at least two weeks apart. The most familiar ones
// (the songs, the hop cutting) are drawn half as often.
function storyPlan() {
  if (G._storyPlan) return G._storyPlan;
  const want = 3 + Math.floor(Math.random() * 3);
  const plan = {}, usedRk = new Set(), phaseN = {}; let song = false;
  let pool = STORY.slice();
  while (Object.keys(plan).length < want && pool.length) {
    pool = pool.filter(b => !usedRk.has(b.rk) && !(b.tag === 'song' && song) && (phaseN[b.phase] || 0) < 2);
    if (!pool.length) break;
    const total = pool.reduce((a, b) => a + (b.weight || 1), 0);
    let r = Math.random() * total, b = pool[0];
    for (const x of pool) { r -= (x.weight || 1); if (r <= 0) { b = x; break; } }
    plan[b.id] = true; usedRk.add(b.rk); phaseN[b.phase] = (phaseN[b.phase] || 0) + 1; if (b.tag === 'song') song = true;
  }
  return (G._storyPlan = plan);
}

// One personal moment at a time, at least two weeks apart.
function storyTick() {
  if (G.day - (G._lastStoryDay == null ? -99 : G._lastStoryDay) < 14) return null;
  G._story = G._story || {};
  const plan = storyPlan();
  for (const b of STORY) {
    if (G._story[b.id] || !plan[b.id]) continue;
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
  cellarman_c: (c) => c.name + ' became cellarman at the Green Dragon, and still checked every cask with the back of a hand.',
  cooper: (c) => c.name + ' went back to the cooperage. Every keg after carried a little carved mountain on the head.',
};
const REMEMBERED = {
  leader: (c) => c.name + ' led them as far as anyone could. They finished it in ' + c.name + '\'s name.',
  hop_farmer: (c) => c.name + '\'s hop-gardens went wild. Every spring the bines climb higher than anyone can remember.',
  maltster: (c) => 'In Bree, they still tell of the hobbit who out-haggled Butterbur. ' + c.name + ' would have liked that.',
  taproom_hand: (c) => 'Nobody sings ' + c.name + '\'s songs quite right. They sing them anyway.',
  cellarman_c: (c) => 'No keg has ever been kept as well as ' + c.name + ' kept the old girl.',
  cooper: (c) => 'The keg ' + c.name + ' made is still the finest the Shire has seen.',
};

function epilogueHtml(won) {
  const gone = G.pathFlags && G.pathFlags.killedGollum ? ['<li class="lost">Nobody ever spoke of the creature they caught by the keg one night, or of what was done to it.</li>'] : [];
  const took = (G.fallenLeaders || []).length && G.health > 0
    ? ['<li>' + Graves.esc(G.playerName) + (won ? ' carried the keg the rest of the way, and never once said it was heavy.' : ' led the company home.') + '</li>'] : [];
  const lines = gone.concat(took).concat(G.companions.map(c => {
    const alive = c.health > 0;
    if (alive && c._leftYou) return '<li>' + Graves.esc(c.name) + ' walked home without you.</li>';
    const f = alive ? (won ? EPILOGUE[c.rk] : null) : REMEMBERED[c.rk];
    return f ? '<li class="' + (alive ? '' : 'lost') + '">' + Graves.esc(f(c)) + '</li>' : '';
  })).filter(Boolean);
  return lines.length ? '<div class="epilogue"><div class="epilogue-head">What became of them</div><ul>' + lines.join('') + '</ul></div>' : '';
}
