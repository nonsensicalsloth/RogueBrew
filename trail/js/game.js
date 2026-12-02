// ═══════════════════════════════════════════ GAME CONTROLLER
const Game = (() => {

  // Tick pacing: milliseconds per day of travel, by speed setting
  const SPEEDS = { slow: 1600, normal: 1000, fast: 450 };
  const SPEED_ORDER = ['slow', 'normal', 'fast'];

  let _tickTimer = null;
  let _traveling = false;
  let _afterFork = null;       // callback to resume travel after a fork decision
  let _currentChoices = null;  // for decision panel
  let _onContinue = null;      // what Continue button does (besides start travel)
  let _decisionActive = false; // true when a fork/decision panel is showing
  let _afterDeath = null;      // what to do once a death has been mourned

  const esc = s => Graves.esc(s);

  // ── BOOT ──────────────────────────────────────────────────────────
  function start() {
    UI.init();
    showTitle();
  }

  function showTitle() {
    const n = Graves.count();
    const sv = Save.info();
    UI.showModal('The Brewery Trail',
      '<div class="splash">' +
      '<div class="splash-title">The Brewery Trail</div>' +
      '<div class="splash-sub">FROM THE SHIRE TO MOUNT DOOM</div>' +
      '<p>Legend says a brew carried all the way to the fires of Orodruin becomes the finest ever made. No one has ever tried. Six of you will carry a keg 2,900 miles across Middle-earth to find out.</p>' +
      '<p class="splash-quote">"It\'s a dangerous business, going out your door."</p>' +
      (n ? '<p class="splash-graves">✝ ' + n + ' grave' + (n === 1 ? '' : 's') + ' of earlier travellers mark the road.</p>' : '') +
      '<p class="splash-legal">Unofficial fan project. Not affiliated with or endorsed by the Tolkien Estate, Middle-earth Enterprises, or any Lord of the Rings rights holder. <a href="../privacy.html">Privacy</a></p>' +
      '</div>',
      (sv ? '<button class="btn" onclick="Game.resume()">Continue: ' + esc(sv.player) + ', day ' + sv.day + ', ' + esc(sv.location) + '</button>' : '') +
      '<button class="' + (sv ? 'btn-sec' : 'btn') + '" onclick="Game.newJourney()">' + (sv ? 'New journey' : 'Begin →') + '</button>' +
      '<button class="btn-sec" onclick="Game.showTopTen()">Top Ten</button>',
      true
    );
  }

  function newJourney() {
    Sound.play('title');
    if (Save.info() && !confirm('Start a new journey? Your saved journey will be lost.')) return;
    Save.clear();
    setupBrew();
  }

  function resume() {
    Sound.play('click');
    if (!Save.load()) { UI.closeModal(); return setupBrew(); }
    UI.closeModal();
    UI.log('— Journey resumed —', 'dim');
    UI.updateConditions();
    UI.drawScene();
    promptContinue();
  }

  function showTopTen(fromEnd) {
    UI.showModal('The Shire\'s Finest Brewers',
      '<p class="hint">The best journeys to Mount Doom, in this browser.</p>' + TopTen.html(G._rankId),
      fromEnd ? '<button class="btn" onclick="location.reload()">Play Again</button>'
              : '<button class="btn-sec" onclick="Game.backToTitle()">Back</button>', true);
  }
  function backToTitle() { UI.closeModal(); showTitle(); }

  // ── SETUP ─────────────────────────────────────────────────────────
  function setupBrew() {
    const styleOpts = Object.keys(STYLES).map(s => '<option>' + s + '</option>').join('');
    const monthOpts = DEPART_MONTHS.map(m =>
      '<option value="' + m.mo + '"' + (m.mo === 8 ? ' selected' : '') + '>' + m.label + '</option>').join('');
    UI.showModal('Name Your Brew',
      '<p>Before you set out, name the brew — the one the legend will be about. It travels with you, and how it arrives is up to you.</p>' +
      '<div class="form-row"><label>Brew name</label><input id="bn" type="text" maxlength="24" placeholder="Bywater Best"></div>' +
      '<div class="form-row"><label>Style</label><select id="bs" onchange="Game.styleHint()">' + styleOpts + '</select></div>' +
      '<p class="hint" id="bs-hint">' + STYLES['Pale Ale'].desc + '</p>' +
      '<div class="form-row"><label>Leave in</label><select id="bm" onchange="Game.styleHint()">' + monthOpts + '</select></div>' +
      '<p class="hint" id="bm-hint">' + DEPART_MONTHS.find(m => m.mo === 8).note + '</p>',
      '<button class="btn" onclick="Game.setupRole()">Pack the keg →</button>',
      true
    );
  }

  function styleHint() {
    const s = document.getElementById('bs'), m = document.getElementById('bm');
    if (s) document.getElementById('bs-hint').textContent = STYLES[s.value].desc;
    if (m) document.getElementById('bm-hint').textContent = DEPART_MONTHS.find(d => d.mo === +m.value).note;
  }

  function setupRole() {
    const name  = document.getElementById('bn').value.trim() || 'Shire Best';
    const style = document.getElementById('bs').value;
    G.brew = { name, style };
    G.startMonth = +document.getElementById('bm').value;
    if (G.startMonth === 8) addAch('as_frodo', 'Set out in September, as Frodo did');

    const items = Object.entries(ROLES).map(([k, r]) =>
      '<button class="role-btn" onclick="Game.pickRole(\'' + k + '\')">' +
      '<span class="rb-label">' + r.label + '</span>' +
      '<span class="rb-note">Starts with ' + r.coin + ' coin · Score ×' + r.mult + '</span>' +
      '<span class="rb-desc">' + r.desc + '</span>' +
      '</button>'
    ).join('');

    UI.showModal('Who are you?',
      '<p>Your role determines starting coin and final score multiplier.</p>' +
      '<div class="role-list">' + items + '</div>',
      '', true
    );
  }

  const ROLE_PERKS = {
    hop_farmer:   'knows the land: bigger hunts, finds food when you rest in the wild',
    maltster:     'knows grain and grain-sellers: cheaper shops, saves spoiling food',
    taproom_hand: 'keeps spirits up, and sells jugs of brew for more',
    cellarman_c:  'keeps the keg cool: heat and age spoil it slower',
    cooper:       'mends loose hoops for free, and lashes the keg so it shakes less',
  };

  function pickRole(k) {
    G.role = k;
    G.supplies.coin = ROLES[k].coin;

    const inputs = CROLES.map((c, i) =>
      '<div class="form-row"><label>' + c.role + '<small>' + ROLE_PERKS[c.rk] + '</small></label>' +
      '<input id="cn' + i + '" type="text" maxlength="12" placeholder="' + c.def + '"></div>'
    ).join('');

    UI.showModal('Name Your Companions',
      '<p>Five hobbits travel with you, each with a trade. Keep them alive to keep their skills.</p>' +
      '<div class="form-row"><label>Your name</label><input id="pn" type="text" maxlength="12" placeholder="Frodo"></div>' +
      inputs,
      '<button class="btn" onclick="Game.confirmParty()">Set out →</button>',
      true
    );
  }

  function confirmParty() {
    G.playerName = document.getElementById('pn').value.trim() || 'Frodo';
    G.companions = CROLES.map((c, i) => ({
      name: document.getElementById('cn' + i).value.trim() || c.def,
      role: c.role,
      rk: c.rk,
      health: 100,
      maxHealth: 100,
      status: '',
    }));
    G.runId = Date.now();
    G._fedDay = G.day;
    initRouteState();
    outfitter();
  }

  function outfitter() {
    openShop('Michel Delving — Outfitter',
      '"Off to Mordor, is it? With a <i>keg?</i>" Old Hob Brockhouse leans on his counter. "Well, you\'ll need everything, then. ' +
      'Ponies first — you can\'t carry more than a few days\' food on your own backs, and each pony takes ' + CARRY.pony + ' lbs. ' +
      'Six of you eat near enough eighteen pounds a day at full rations, so fill the ponies up. Arrows for hunting in the wild country; a blade or two, for there\'s worse than wolves out there; ' +
      'spare hoops for that keg and shoes for the ponies. And keep some coin back — Bree and Rivendell sell food, at a price."',
      checkKit);
  }

  // Oregon Trail let you leave with nothing. So do we — but not without a word.
  function checkKit() {
    const warn = [];
    if (G.supplies.food < 100) warn.push(G.supplies.food ? 'only ' + G.supplies.food + ' lbs of food' : 'no food');
    if (G.supplies.ponies === 0) warn.push('no ponies — the keg will have to be carried by hand');
    if (!warn.length) return beginJourney();
    UI.showModal('Leave like this?',
      '<p>"You\'re setting out with ' + warn.join(', and ') + '?" Hob shakes his head. "It\'s two hundred miles to Bree."</p>',
      '<button class="btn-sec" onclick="Game.backToOutfitter()">Back to the shop</button><button class="btn" onclick="Game.setOutAnyway()">Set out anyway</button>', true);
  }

  function beginJourney() {
    UI.closeModal();
    UI.logClear();
    UI.log('Set out from the Shire.', 'bold');
    UI.log(G.companions.map(c => c.name).join(', ') + ' shoulder their packs.', '');
    UI.log('The keg — ' + G.brew.name + ', ' + G.brew.style + ' — is lashed to the lead pony.', 'dim');
    UI.log('2,900 miles to Mount Doom.', 'dim');
    UI.updateConditions();
    UI.drawScene();
    showFork('The Shire');
  }

  // ── DEATHS ─────────────────────────────────────────────────────────
  // Returns true if a death (or game over) was handled; `then` runs after
  // the mourning, so interrupted flows (e.g. fleeing to Rivendell) resume.
  function deathGate(then) {
    flushPostDeathFlags();
    if (window._pendingMoraleBreak && !window._pendingPlayerDeath && !(window._deathQueue || []).length) {
      window._pendingMoraleBreak = false;
      G._lostHeart = true; G.gameOver = true;
      stopTravel(); endGame(false);
      return true;
    }
    if (window._pendingPlayerDeath) {
      window._pendingPlayerDeath = false;
      if (G.companions.some(c => c.health > 0)) { stopTravel(); showSuccession(then); }
      else { G.gameOver = true; endGame(false); }
      return true;
    }
    if (window._deathQueue.length) {
      stopTravel();
      _afterDeath = then || null;
      announceDeath(window._deathQueue.shift());
      return true;
    }
    return false;
  }

  function proceed(fn) {
    settleDays();
    checkDeaths();
    UI.updateConditions();
    if (deathGate(fn)) return;
    fn();
  }

  // ── TRAVEL TICK LOOP ───────────────────────────────────────────────
  // Is this a night-time happening? (Shown with a night sky and the campfire.)
  const NIGHT = /night|in the dark|eyes|precious|rider|nazg|wolves|howl|thie|watch/i;

  function startTravel() {
    if (_traveling) return;
    Scene.setTime('day');
    // Never set off without a destination (would walk forever).
    if (!LANDMARKS.find(l => l.name === G.targetLandmarkName)) {
      const idx = LANDMARKS.findIndex(l => l.name === G.location);
      const next = LANDMARKS.slice(idx + 1).find(l => !l.altPath) || LANDMARKS[LANDMARKS.length - 1];
      G.targetLandmarkName = next.name;
    }
    _traveling = true;
    UI.setMoving(true);
    UI.hideDecision();
    UI.setContinueEnabled(false);
    UI.log('On the trail...', 'dim');
    UI.updateConditions();
    scheduleTick();
  }

  function stopTravel() {
    _traveling = false;
    UI.setMoving(false);
    UI.updateConditions();
    if (_tickTimer) { clearTimeout(_tickTimer); _tickTimer = null; }
  }

  function scheduleTick() {
    _tickTimer = setTimeout(tick, SPEEDS[G.speed] || SPEEDS.normal);
  }

  function tick() {
    if (!_traveling) return;
    _tickTimer = null;

    const prevMiles = G.miles;
    const prevSeason = seasonLabel();
    travelDay();
    takeNews().forEach(([t, c]) => UI.log(t, c));
    if (seasonLabel() !== prevSeason) UI.log('It is ' + seasonLabel().toLowerCase() + '.', 'dim');
    UI.updateConditions();

    if (deathGate()) return;

    // Landmark arrival
    const lm = landmarkReached();
    if (lm) {
      stopTravel();
      UI.drawScene();
      return arriveLandmark(lm);
    }

    // A grave from an earlier journey
    const grave = Graves.passing(prevMiles, G.miles);
    if (grave) {
      stopTravel();
      return showGrave(grave);
    }

    // A companion's own moment on the road
    const sEv = storyTick();
    if (sEv) {
      stopTravel();
      if (sEv.decision) return showRouteDecision(sEv.decision);
      return applyOneShot(sEv);
    }

    // Gollum, once he's found you
    const gEv = gollumTick();
    if (gEv) {
      stopTravel();
      if (gEv.decision) return showRouteDecision(gEv.decision);
      return applyOneShot(gEv);
    }

    // Route-scheduled dailyRoll (may return event, decision, or null)
    const routeResult = routeTick();
    if (routeResult) {
      stopTravel();
      if (routeResult.decision) return showRouteDecision(routeResult.decision);
      return applyOneShot(routeResult);
    }

    // Random travel event
    const ev = rollEventForRoute();
    if (ev) {
      stopTravel();
      if (ev.decision) return showRouteDecision(ev.decision);
      return handleEvent(ev);
    }

    // Starvation halt
    if (G.supplies.food === 0 && G.starveDays >= 2) {
      stopTravel();
      UI.log('The party is starving. No food left. Hunt, trade, or press on and pray.', 'bad');
      return promptContinue();
    }

    // Quiet days still feel like a journey
    if (Math.random() < 0.14) UI.log(flavorLine(), 'dim');

    Sound.play('step');
    Save.save();
    scheduleTick();
  }

  const FLAVOR = {
    shire:    ['Hedgerows and smoke from distant chimneys.', 'A farmer waves from behind a fence.', 'The road is soft and the walking easy.', 'Someone starts a walking song. Everyone joins in.'],
    plains:   ['Grass to the horizon, bending in the wind.', 'Long empty miles. The sky is very big out here.', 'Hoofprints in the mud — a lot of riders, not long ago.'],
    forest:   ['The trees close in. Nobody talks much.', 'Something moves between the trunks and is gone.', 'Moss on everything. The light is green and dim.'],
    mountain: ['The path narrows to a ledge. Lead the ponies carefully.', 'Thin air. Every step is work.', 'Wind howls through the rocks above.'],
    river:    ['The sound of running water, somewhere ahead.', 'Reeds and wet stones. Boots soaked again.'],
    marsh:    ['Mud to the knees. The ponies hate it.', 'Will-o\'-the-wisps flicker out on the water. Don\'t look at them.', 'Midges. Endless midges.'],
    dark:     ['Darkness and dripping water. Footsteps echo for a long time.', 'A pebble skitters away into a shaft. Everyone freezes.', 'Halls so vast the torchlight cannot find the roof.'],
    mordor:   ['Ash on the wind. Everyone coughs.', 'Nothing grows here. Nothing at all.', 'The mountain grumbles. The ground answers.', 'You feel watched, always.'],
  };
  function flavorLine() { return pick(FLAVOR[Scene.currentKey()] || FLAVOR.shire); }

  // Decisions returned by a route's dailyRoll or a landmark interaction.
  function showRouteDecision(dec, afterFn) {
    const choices = dec.choices.map(c => ({
      label: c.label,
      note:  c.disabled ? (c.disabledNote || 'Unavailable') : c.note,
      disabled: !!c.disabled,
      _handler: () => {
        if (c.disabled) return;
        UI.hideDecision();
        _decisionActive = false;
        const h0 = partyHealthTotal();
        const finish = () => {
          if (partyHealthTotal() < h0) G.lastHarm = G.lastHarm && G.lastHarm.day === G.day ? G.lastHarm : { title: dec.title, day: G.day };
          proceed(() => { if (afterFn) afterFn(); else promptContinue(); });
        };
        const r = c.handler();               // action scenes return a Promise
        if (r && typeof r.then === 'function') r.then(finish); else finish();
      },
    }));
    _currentChoices = choices;
    _decisionActive = true;
    Scene.setTime(NIGHT.test(dec.title + ' ' + dec.body) ? 'night' : 'dusk');
    UI.showDecision(dec.title, dec.body, choices);
  }

  // ── EVENTS ─────────────────────────────────────────────────────────
  function handleEvent(ev) {
    const h0 = partyHealthTotal();
    const out = ev.apply(ev.ctx) || '';
    const o = typeof out === 'string' ? { after: out } : out;
    const title = o.title || ev.title, text = o.text || ev.text;
    if (partyHealthTotal() < h0) G.lastHarm = { title, day: G.day };
    changeMorale(ev.bad ? -4 : 3);
    Sound.play(ev.bad ? 'bad' : 'good');
    Scene.setTime(NIGHT.test(title + ' ' + (text || '')) ? 'night' : 'dusk');
    UI.log(title, ev.bad ? 'bad' : 'good');
    if (text) UI.log(text, '');
    if (o.after) UI.log('→ ' + o.after, 'dim');
    proceed(promptContinue);
  }

  function applyOneShot(ev) {
    const h0 = partyHealthTotal();
    if (ev.sideEffect) ev.sideEffect(G);
    Sound.play(ev.bad ? 'bad' : 'good');
    if ((partyHealthTotal() < h0 || (ev.bad && /wound|injur|hurt/i.test(ev.aftermath || ''))) && !INJURY_EVENTS.includes(ev.id)) G.lastHarm = { title: ev.title, day: G.day };
    changeMorale(ev.bad ? -4 : 3);
    UI.log(ev.title, ev.bad ? 'bad' : 'good');
    UI.log(ev.text, '');
    if (ev.aftermath) UI.log('→ ' + ev.aftermath, 'dim');
    proceed(promptContinue);
  }

  function promptContinue() {
    settleDays();
    checkDeaths();
    if (deathGate()) return;
    if (!_traveling && Scene.time() !== 'night') Scene.setTime('dusk');   // night lasts until you set off
    UI.setContinueLabel('Continue');
    UI.setContinueEnabled(true);
    UI.setTimeOutEnabled(true);
    UI.updateConditions();
    _onContinue = () => startTravel();
    Save.save();
  }

  function flushPostDeathFlags() {
    if (window._entDraughtFired) {
      window._entDraughtFired = false;
      UI.log('Ent draught — green and earthy, glowing in the gut. The party is whole again.', 'good');
      UI.updateConditions();
    }
  }

  // ── WHEN THE LEADER FALLS ──────────────────────────────────────────
  // Like Sam at Cirith Ungol: someone takes up the burden — or the company
  // turns for home. Only when no one is left is the journey simply over.
  let _afterSuccession = null;
  function showSuccession(then) {
    _afterSuccession = then || null;
    const fallen = G.playerName, cause = G.causes[fallen] || 'The hardships of the road';
    Sound.play('death');
    UI.log(fallen + ' has died. (' + cause + ')', 'bad');
    UI.updateConditions();
    const alive = G.companions.map((c, i) => ({ c, i })).filter(x => x.c.health > 0)
      .sort((a, b) => b.c.health - a.c.health);
    const keen = alive[0].c;                                   // the healthiest steps forward first
    const options = alive.map(({ c, i }) =>
      '<div class="end-option"><div><b>' + esc(c.name) + '</b> the ' + c.role + ' <small>· health ' + Math.round(c.health) + '</small>' +
      (c === keen ? '<br><small>"I\'ll carry it," ' + esc(c.name) + ' says. "Somebody has to."</small>' : '') +
      '</div><button class="btn" onclick="Game.chooseSuccessor(' + i + ')">' + esc(c.name) + ' takes up the keg</button></div>').join('');
    UI.showModal(esc(fallen) + ' has fallen',
      '<div class="death">' +
      '<div class="death-icon">†</div>' +
      '<div class="death-name">' + esc(fallen) + '</div>' +
      '<div class="death-cause">' + esc(cause) + ' · ' + G.location + ' · ' + gameDate() + '</div>' +
      '<p>You bury ' + esc(fallen) + ' by the road. What do you carve on the marker?</p>' +
      '<input id="epitaph" type="text" maxlength="60" placeholder="Led us this far">' +
      '</div>' +
      '<p>The company gathers around the grave. ' + (2900 - G.miles) + ' miles still lie between you and the Mountain. Someone must lead now — or you can all turn for home.</p>' +
      options +
      '<p class="hint">Whoever takes the lead keeps their trade. If the company turns back, the journey ends here.</p>',
      '<button class="btn-sec" onclick="Game.turnBack()">Turn back for the Shire</button>', true);
  }

  function chooseSuccessor(i) {
    const inp = document.getElementById('epitaph');
    const fallen = G.playerName, c = G.companions[i];
    if (!c || c.health <= 0) return;
    Graves.record(fallen, inp ? inp.value.trim() : '');
    // The fallen leader joins the dead; the successor steps out of the line and leads.
    G.companions.splice(i, 1);
    G.companions.push({ name: fallen, role: 'Leader', rk: 'leader', health: 0, maxHealth: 100, status: 'dead' });
    G.fallenLeaders = (G.fallenLeaders || []).concat(fallen);
    G.playerName = c.name; G.health = c.health; G.maxHealth = c.maxHealth || 100; G.leaderRk = c.rk;
    changeMorale(-10);
    UI.closeModal();
    UI.log(c.name + ' the ' + c.role + ' takes up the keg. The journey goes on.', 'bold');
    UI.updateConditions();
    Save.save();
    const then = _afterSuccession; _afterSuccession = null;
    if (deathGate(then)) return;                               // anyone else lost in the same moment
    (then || promptContinue)();
  }

  function turnBack() {
    G._turnedBack = true;
    G.gameOver = true;
    UI.closeModal();
    endGame(false);
  }

  // ── DEATH & GRAVES ─────────────────────────────────────────────────
  function announceDeath(name) {
    const cause = G.causes[name] || 'The hardships of the road';
    Sound.play('death');
    UI.log(name + ' has died. (' + cause + ')', 'bad');
    UI.updateConditions();
    UI.showModal('A Death in the Party',
      '<div class="death">' +
      '<div class="death-icon">†</div>' +
      '<div class="death-name">' + esc(name) + '</div>' +
      '<div class="death-cause">' + esc(cause) + ' · ' + G.location + ' · ' + gameDate() + '</div>' +
      '<p>You bury ' + esc(name) + ' by the road. What do you carve on the marker?</p>' +
      '<input id="epitaph" type="text" maxlength="60" placeholder="Never missed a second breakfast">' +
      '<p class="hint">Future parties on this road will pass this grave.</p>' +
      '</div>',
      '<button class="btn" onclick="Game.resumeAfterDeath(\'' + esc(name).replace(/'/g, "\\'") + '\')">Bury and press on</button>',
      true
    );
  }

  function resumeAfterDeath(name) {
    const inp = document.getElementById('epitaph');
    Graves.record(name, inp ? inp.value.trim() : '');
    UI.closeModal();
    const then = _afterDeath; _afterDeath = null;
    if (deathGate(then)) return;
    if (then) then(); else promptContinue();
  }

  function showGrave(g) {
    _currentChoices = [
      { label: 'Pay your respects', note: 'Continue on the trail',
        _handler: () => { UI.hideDecision(); _decisionActive = false; UI.log('Passed the grave of ' + g.name + '.', 'dim'); promptContinue(); } },
      { label: 'Pour one out for them', note: '−1% brew · morale up', disabled: G.beer < 1,
        _handler: () => { UI.hideDecision(); _decisionActive = false; spillBrew(1); changeMorale(5);
          UI.log('Poured a little of the ' + G.brew.name + ' on the grave of ' + g.name + '.', 'good'); promptContinue(); } },
    ];
    _decisionActive = true;
    UI.showDecision('A grave by the road', Graves.tombstone(g), _currentChoices);
  }

  // ── LANDMARK ARRIVAL ───────────────────────────────────────────────
  const BLURBS = {
    'Brandywine River':   'The broad brown Brandywine marks the edge of the Shire. Beyond it, the world gets bigger.',
    'Bree':               'A crossroads town of Men and hobbits. The Prancing Pony serves a decent pint — but yours is better.',
    'Weathertop':         'The ruined watchtower of Amon Sûl. You can see for miles from the top. So can others.',
    'Hoarwell River':     'Cold grey water out of the northern moors.',
    'Ford of Bruinen':    'The last crossing before Rivendell. The river here is said to answer to the Elves.',
    'Rivendell':          'The Last Homely House east of the Sea. Rest, food, and very old songs.',
    'Redhorn Gate':       'The road climbs toward Caradhras, the Cruel. Snow lingers here even in summer.',
    'Caradhras Pass':     'The high pass. Wind like knives.',
    'West-gate of Moria': 'Dark water and a sheer wall of rock. Somewhere here are doors.',
    'Khazad-dûm':         'The great halls of the Dwarves, long fallen silent. Mostly silent.',
    'Glanduin':           'A quick cold river running out of the mountains, far from any road.',
    'Fords of Isen':      'The gateway to Rohan, in the shadow of Isengard.',
    'Lothlórien':         'The Golden Wood. Time moves differently under the mallorn trees.',
    'Argonath':           'Two stone kings tower over the river, hands raised in warning.',
    'Entwash':            'The river spreads into a maze of channels across the plain.',
    'Fangorn':            'An old, old forest. The trees seem to be listening.',
    'Edoras':             'The golden hall of Meduseld on its green hill. Horse country.',
    'Minas Tirith':       'The White City, seven walls high. Beyond it, the shadow.',
    'Dead Marshes':       'Faces in the water. Don\'t follow the lights.',
    'Black Gate':         'The Morannon. Iron and stone and a very great many orcs.',
    'Minas Morgul':       'The tower of sorcery glows a sickly green in the dark.',
    'Cirith Ungol':       'The stair climbs into the mountains. Something has spun webs here.',
    'Crossings of Poros': 'A lonely river on the borders of Harad.',
    'Nargil Pass':        'A forgotten pass into the south of Mordor.',
    'Nurn':               'The slave-fields of Mordor. Grim, but there is food here, of a sort.',
    'Plateau of Gorgoroth':'A wasteland of ash and pits. Mount Doom looms ahead.',
  };

  function arriveLandmark(lm) {
    UI.log('Arrived at ' + lm.name + '.', 'landmark');
    Sound.play('landmark');

    // Towns clear only exhaustion (the act of stopping); no free heal.
    if (lm.town) {
      Object.keys(G.illnesses).forEach(n => {
        if (G.illnesses[n] === 'exhaustion') delete G.illnesses[n];
      });
      changeMorale(8);
    }

    // Where you are changes who is watching
    if (lm.name === 'Rivendell' || lm.name === 'Lothlórien') {
      if (G.attention > 0) UI.log('Under the protection of the Elves, the Enemy loses your trail.', 'good');
      G.attention = 0;
    } else if (lm.name === 'Bree') {
      changeAttention(12);
      UI.log('Bree is full of talk. Too many people saw you come in.', 'dim');
    } else if (lm.name === 'Weathertop') {
      changeAttention(8);
    }

    if (lm.river) {
      const depth = rollRiverDepth(lm.river);
      G.pathFlags[lm.river + 'Depth'] = depth;
      // Is there a Ranger at this crossing? Likely if you have a friend among them.
      G.pathFlags._rangerHere = Math.random() < (rangerFriend() ? 0.6 : 0.08) ? lm.name : null;
    }

    G.currentRoute = null;
    G.location = lm.name;
    mapArrive(lm.name);
    UI.drawScene();
    UI.updateConditions();

    if (lm.name === 'Mount Doom') {
      // The last climb, then the choice
      return Battle.start('doom').then(res => { resolveDoomScene(res); UI.updateConditions(); finalChoice(); });
    }
    showArrivalCard(lm, () => showFork(lm.name));
  }

  function showArrivalCard(lm, then) {
    const graves = Graves.atLandmark(lm.name);
    UI.showModal(lm.name,
      '<canvas id="arrive-canvas" class="arrive-canvas" width="320" height="110"></canvas>' +
      '<p class="arrive-blurb">' + (BLURBS[lm.name] || '') + '</p>' +
      '<p class="arrive-meta">' + gameDate() + ' · ' + seasonLabel().toLowerCase() + ' · mile ' + G.miles + ' of ' + TOTAL_MILES +
        (lm.town ? ' · <strong>shop and trade here</strong>' : '') + '</p>' +
      (graves.length ? '<div class="arrive-graves">' + graves.slice(-3).map(Graves.tombstone).join('') + '</div>' : ''),
      '<button class="btn" id="arrive-ok">Look around →</button>', true);
    const pic = document.getElementById('arrive-canvas');
    if (!Landmarks.paint(pic, lm.name)) Scene.still(pic, Scene.paletteFor(lm.name));
    document.getElementById('arrive-ok').onclick = () => { UI.closeModal(); then(); };
  }

  // What the mountains will be like when you get there.
  function passOutlook() {
    const d = passDanger();
    const when = seasonLabel().toLowerCase();
    if (d <= 0.2) return 'It is ' + when + '. The high pass is as open as it ever gets.';
    if (d <= 0.5) return 'It is ' + when + '. The pass is open, but the weather up there can turn.';
    if (d <= 1)   return 'It is ' + when + '. Snow is likely on Caradhras — expect at least one blizzard.';
    return 'It is ' + when + '. The pass is deep in snow. Caradhras will fight you every step.';
  }

  // ── RIVER CROSSINGS ────────────────────────────────────────────────
  function riverPanel(here) {
    const r = RIVERS[here.river];
    const depth = G.pathFlags[here.river + 'Depth'] || r.baseDepth;
    const wx = G.weather ? G.weather.label : 'Clear';
    const waterTop = 30, scale = 7;                         // px per foot
    const bottom = waterTop + depth * scale;
    const hobbitTop = waterTop + Math.max(0, depth - 3.5) * scale; // a hobbit is ~3½ ft tall
    return '<div class="river-panel"><svg viewBox="0 0 300 100" preserveAspectRatio="none">' +
      '<rect x="0" y="0" width="300" height="100" fill="#cfe4ee"/>' +
      '<path d="M0 30 L40 30 L60 ' + bottom + ' L240 ' + bottom + ' L260 30 L300 30 L300 100 L0 100 Z" fill="#7a6a40"/>' +
      '<path d="M40 30 L260 30 L240 ' + bottom + ' L60 ' + bottom + ' Z" fill="#3a6a9a" opacity="0.85"/>' +
      '<rect x="146" y="' + (bottom - 3.5 * scale) + '" width="8" height="' + (3.5 * scale) + '" fill="#6a3a1a"/>' +
      '<circle cx="150" cy="' + (bottom - 3.5 * scale - 3) + '" r="4" fill="#e8b890"/>' +
      (depth > 3.5 ? '<text x="160" y="' + (hobbitTop + 12) + '" font-size="9" fill="#fff">over a hobbit\'s head</text>' : '') +
      '</svg><div class="river-stats">Width: <b>' + r.width + ' ft</b> · Depth: <b>' + depth + ' ft</b> · Weather: <b>' + wx + '</b></div></div>';
  }

  // Adds Oregon-Trail-style crossing options next to a river's ford option.
  // They reuse the ford route (so destinations and story flags still work)
  // but decide the risk themselves via fordRisk()'s override.
  function augmentRiver(routes, here) {
    const ford = routes.find(r => !r._wait && r.apply && /^(ford|cross)/i.test(r.label) && !/bridge/i.test(r.label));
    if (!ford) return routes;
    const depth = G.pathFlags[here.river + 'Depth'] || RIVERS[here.river].baseDepth;
    const floatRisk = clamp(0.10 + Math.max(0, depth - 2) * 0.04, 0.10, 0.40);
    const guideRisk = Math.round(fordRisk(depth) * 0.25 * 100) / 100;
    const guideCost = Math.round(15 * priceMult());

    const withOutcome = (risk, before, after) => (G) => {
      before && before(G);
      const bad = Math.random() < risk;
      G.pathFlags._fordRiskOverride = bad ? 1 : 0;
      try { ford.apply(G); } finally { G.pathFlags._fordRiskOverride = null; }
      after && after(G, bad);
    };

    const float = Object.assign({}, ford, {
      label: 'Caulk the keg and float it across',
      note: Math.round(floatRisk * 100) + '% chance of trouble · safer in deep water, but the keg takes the risk',
      requires: ford.requires, requiresNote: ford.requiresNote,
      apply: withOutcome(floatRisk,
        () => UI.log('Sealed the keg with pitch and floated it across on a raft of packs.', 'dim'),
        (G, bad) => {
          if (bad) {
            const lost = Math.round(spillBrew(rand(8, 16), 4));
            UI.log('The raft spun in the current and the keg cracked a stave. −' + lost + '% brew.', 'bad');
          }
        }),
    });

    // A Ranger guide — only if one happens to be here
    const opts = [float];
    if (G.pathFlags._rangerHere === here.name) {
      const friend = rangerFriend();
      opts.push(Object.assign({}, ford, friend ? {
        label: friend + ' will guide you across',
        note: 'Your Ranger friend was waiting · ' + Math.round(guideRisk * 100) + '% chance of trouble',
        apply: withOutcome(guideRisk,
          () => UI.log(friend + ' steps out of the reeds as if he had been waiting all along. "This way. Step where I step."', 'good'),
          null),
      } : {
        label: 'Ask the Ranger by the ford to guide you',
        note: guideCost + ' coin · ' + Math.round(guideRisk * 100) + '% chance of trouble',
        requires: (G) => G.supplies.coin >= guideCost && (!ford.requires || ford.requires(G)),
        requiresNote: 'Need ' + guideCost + ' coin',
        apply: withOutcome(guideRisk,
          (G) => { G.supplies.coin -= guideCost; UI.log('A grim Ranger shows you where the stones lie. −' + guideCost + ' coin.', 'dim'); },
          null),
      }));
    }

    const i = routes.indexOf(ford);
    return routes.slice(0, i + 1).concat(opts, routes.slice(i + 1));
  }

  // ── FORKS ──────────────────────────────────────────────────────────
  function showFork(fromName, note) {
    const fork = forkFor(fromName);
    if (!fork) {
      const idx = LANDMARKS.findIndex(l => l.name === fromName);
      const next = LANDMARKS[idx + 1];
      G.targetLandmarkName = next ? next.name : 'Mount Doom';
      promptContinue();
      return;
    }

    let routes = forkRoutes(fork);
    let body   = forkBody(fork);
    if (fromName === 'Rivendell' || fromName === 'Redhorn Gate') body += '\n\n' + passOutlook();
    if (fromName === 'Cirith Ungol Shelob' && G.gollum.stage === 'guide') body += '\n\nSméagol has slipped away into the dark. You have a horrible feeling you know exactly where he has led you.';

    const here = LANDMARKS.find(l => l.name === fromName);
    if (here && here.river && G.location === fromName) {
      routes = augmentRiver(routes, here);
      body = riverPanel(here) + body;
      if (G.pathFlags._rangerHere === here.name) body += rangerFriend()
        ? '\n\nA grey-green cloak among the reeds: ' + rangerFriend() + ' is here, keeping an eye out for you.'
        : '\n\nA Ranger is resting by the ford. He might show you the way across — for a price.';
    }

    // In a town's own menu: trading and talking, right alongside staying and leaving
    const townHere = here && here.town && G.location === fromName;
    if (townHere) {
      const town = [
        { label: 'Trade with the locals', note: 'Traders, the store, sell a jug', _townAction: 'trade' },
        { label: 'Talk to the locals', note: 'News of the road ahead', _townAction: 'talk' },
      ];
      const leaveAt = routes.findIndex(r => r._chainTo !== fromName);
      routes = leaveAt < 0 ? routes.concat(town) : routes.slice(0, leaveAt).concat(town, routes.slice(leaveAt));
    }
    if (note) body = note + '\n\n' + body;

    const choices = routes.map(r => {
      const blocked = r.disabled || (r.requires && !r.requires(G));
      const noteVal = typeof r.note === 'function' ? r.note(G) : r.note;
      return {
        label: r.label,
        note:  blocked ? (r.requiresNote || 'Unavailable') : noteVal,
        disabled: blocked,
        _route: r,
      };
    });

    _currentChoices = choices;
    const onPick = (idx) => {
      const route = choices[idx]._route;
      UI.hideDecision();
      _decisionActive = false;

      if (route._townAction === 'trade') return showTradePanel(() => showFork(fromName));
      if (route._townAction === 'talk')  return showTalkPanel(3, () => showFork(fromName));

      // Action scene first (e.g. Shelob's webs), then carry on with the leg.
      if (route.scene) {
        return route.scene(G).then(() => {
          choices[idx] = Object.assign({}, choices[idx], { _route: Object.assign({}, route, { scene: null }) });
          proceed(() => onPick(idx));
        });
      }

      // Special: "wait a day" pseudo-route re-rolls river depth
      if (route._wait) {
        G.day += 1;
        const here = LANDMARKS.find(l => l.name === fromName);
        if (here && here.river) {
          const current = G.pathFlags[here.river + 'Depth'];
          const newDepth = rollRiverDepth(here.river, current);
          G.pathFlags[here.river + 'Depth'] = newDepth;
          UI.log('Waited a day. The ' + here.name + ' is now ' + newDepth + ' ft deep.', 'dim');
        }
        return proceed(() => showFork(fromName));
      }

      // Inns and elven halls feed you: days passed in a "no food cost" stay are free.
      let picked = route;
      if (route.apply && /no food cost/i.test(choices[idx].note || '')) {
        const orig = route.apply;
        picked = Object.assign({}, route, { apply: (g) => { const d0 = G.day; orig(g); G.freeMeals = (G.freeMeals || 0) + (G.day - d0); } });
      }
      const h0 = partyHealthTotal();
      const atRiver = LANDMARKS.find(l => l.name === fromName && l.river);
      if (atRiver && !/bridge|ferry/i.test(route.label)) Sound.play('splash');
      UI.capture(true);
      setRoute(fromName, picked);
      const happened = UI.capture(false);
      if (partyHealthTotal() < h0) G.lastHarm = { title: fork.title || fromName, day: G.day };

      // Weathertop Nazgûl trigger: apply() may have set this flag during a rest
      if (window._weathertopNazgul) {
        window._weathertopNazgul = false;
        UI.log('Chose: ' + route.label, 'dim');
        UI.updateConditions();
        G.currentRoute = null;
        const enc = buildNazgulEncounter();
        return showRouteDecision(enc.decision, () => showFork('Weathertop'));
      }

      // Bruinen Nazgûl trigger: Riders catch up while waiting at the ford.
      if (window._bruinenNazgul) {
        window._bruinenNazgul = false;
        UI.log('Chose: ' + route.label, 'dim');
        UI.updateConditions();
        G.currentRoute = null;
        const enc = buildBruinenFleeDecision();
        return showRouteDecision(enc.decision, () => {
          G.location = 'Rivendell';
          G.miles = 690;
          G.targetLandmarkName = 'Rivendell';
          G.pathFlags.bruinenDaysWaited = 0;
          arriveLandmark(LANDMARKS.find(l => l.name === 'Rivendell'));
        });
      }

      // Watcher in the Water trigger: rest at West-gate may have woken it.
      if (window._watcherAttack) {
        window._watcherAttack = false;
        UI.log('Chose: ' + route.label, 'dim');
        UI.updateConditions();
        G.currentRoute = null;
        const enc = buildWatcherEncounter();
        return showRouteDecision(enc.decision, () => {
          // Driven through the doors: start the road through the mines, with the deep already listening
          const enter = forkFor('West-gate of Moria').routes(G)[0];
          G.targetLandmarkName = 'Khazad-dûm';
          setRoute('West-gate of Moria', Object.assign({}, enter, { apply: () => { moriaEnter('torches', 30); } }));
          UI.log('The doors crash shut behind you. Far below, a drum answers.', 'bad');
          promptContinue();
        });
      }

      // Fords of Isen Uruk-hai ambush
      if (window._isenUrukhaiAmbush) {
        window._isenUrukhaiAmbush = false;
        UI.log('Chose: ' + route.label, 'dim');
        UI.updateConditions();
        G.currentRoute = null;
        const enc = buildIsenAmbushDecision();
        return showRouteDecision(enc.decision, () => {
          // Re-arm the leg WITHOUT re-running the crossing (which would
          // roll the ford again and re-trigger this ambush later).
          G.targetLandmarkName = route.to;
          setRoute('Fords of Isen', Object.assign({}, route, { apply: null }));
          promptContinue();
        });
      }

      // _chainTo shows another fork without travel.
      if (route._chainTo) {
        UI.log('Chose: ' + route.label, 'dim');
        UI.updateConditions();
        G.currentRoute = null;
        // Straight on to the next menu, with what just happened at the top —
        // no extra Continue press (which looked like setting off, and wasn't).
        if (route.apply) return proceed(() => showFork(route._chainTo, happened.join(' ')));
        showFork(route._chainTo);
        return;
      }

      G.targetLandmarkName = route.to;
      UI.log('Chose: ' + route.label, 'dim');
      proceed(promptContinue);
    };
    _afterFork = onPick;

    _decisionActive = true;
    UI.showDecision(fork.title, body, choices);
  }

  function _pickDecision(idx) {
    const c = _currentChoices && _currentChoices[idx];
    if (!c || c.disabled) return;
    Sound.play('click');
    // Menus and encounters carry their own handler; fork choices go through _afterFork.
    if (c._handler) { _afterFork = null; c._handler(); return; }
    if (_afterFork) { const f = _afterFork; _afterFork = null; f(idx); }
  }

  // ── BUTTON HANDLERS ────────────────────────────────────────────────
  function pressContinue() {
    if (_onContinue) { const f = _onContinue; _onContinue = null; f(); }
  }

  function pressTimeOut() {
    if (_decisionActive) return;
    stopTravel();
    showTrailMenu();
  }

  function toggleSound() { Sound.toggle(); UI.updateConditions(); }

  function cycleSpeed() {
    const i = SPEED_ORDER.indexOf(G.speed);
    G.speed = SPEED_ORDER[(i + 1) % SPEED_ORDER.length];
    UI.updateConditions();
  }

  // Shared helper: a camp sub-menu that returns to camp/trail when done.
  function campChoices(extra) {
    return extra.concat([{ label: 'Back', _handler: () => { UI.hideDecision(); _decisionActive = false; showTrailMenu(); } }]);
  }

  function showTrailMenu() {
    Scene.setTime('night');
    const choices = [
      { label: 'Resume travel',  note: 'Continue on the trail', _handler: () => { UI.hideDecision(); _decisionActive = false; promptContinue(); } },
      ...(atTown() ? [
        { label: 'Trade in ' + G.location, note: 'Traders, the store, sell a jug', _handler: () => { UI.hideDecision(); _decisionActive = false; showTradePanel(); } },
        { label: 'Talk to the locals', note: 'News of the road ahead', _handler: () => { UI.hideDecision(); _decisionActive = false; actTalk(); } },
      ] : []),
      { label: 'Pour a round',   note: canPourRound() ? '−' + ROUND_COST + '% brew · heal & lift morale' : (G.beer < ROUND_COST ? 'The keg is dry' : 'Already poured today'),
        disabled: !canPourRound(),
        _handler: () => { UI.hideDecision(); _decisionActive = false; actPourRound(); } },
      { label: 'Rest the party', note: '1 day · heal · eat food', _handler: () => { UI.hideDecision(); _decisionActive = false; restDay(); proceed(promptContinue); } },
      { label: 'Hunt for food',  note: '1 day · ' + G.supplies.arrows + ' arrows', _handler: () => { UI.hideDecision(); _decisionActive = false; actHunt(); } },
      { label: G.coldCamp ? 'Light the campfires again' : 'Make cold camps (no fires)',
        note: G.coldCamp ? 'Heal and keep warm again · easier to spot' : 'Harder to spot · no healing, lower morale, cold nights hurt',
        _handler: () => { UI.hideDecision(); _decisionActive = false; G.coldCamp = !G.coldCamp;
          UI.log(G.coldCamp ? 'No more fires. You eat cold and sleep close together.' : 'You light a fire again. Warmth, and light that can be seen for miles.', 'dim');
          UI.updateConditions(); promptContinue(); } },
      { label: 'Change pace',    note: 'Current: ' + PACE[G.pace].label, _handler: () => { UI.hideDecision(); _decisionActive = false; actPace(); } },
      { label: 'Change rations', note: 'Current: ' + RATIONS[G.rations].label, _handler: () => { UI.hideDecision(); _decisionActive = false; actRations(); } },
    ];
    const sick = Object.keys(G.illnesses);
    if (sick.length > 0 && G.supplies.athelas > 0) {
      choices.splice(3, 0, {
        label: 'Use athelas on the sick',
        note: sick.length + ' ill · ' + G.supplies.athelas + ' athelas',
        _handler: () => { UI.hideDecision(); _decisionActive = false; actAthelas(); },
      });
    }
    _currentChoices = choices;
    _decisionActive = true;
    UI.showDecision('Time Out — make camp', 'Day ' + G.day + ' · ' + G.location + ' · Morale: ' + moraleLabel() + ' · ' + attentionLabel() + (G.coldCamp ? ' · cold camps' : ''), choices);
  }

  function actPourRound() {
    const msg = pourRound();
    if (msg) { Sound.play('pour'); UI.log(msg, 'good'); }
    else UI.log(G.beer < ROUND_COST ? 'The keg is dry.' : 'You already poured a round today.', 'dim');
    UI.updateConditions();
    promptContinue();
  }

  // ── NAV BAR (left) ─────────────────────────────────────────────────
  // ── MAP: drag to pan, pinch / scroll-wheel / buttons to zoom ────────
  let _mapZoom = 2;                 // 1 = whole map fits the width
  const MAP_ZOOM_MIN = 1, MAP_ZOOM_MAX = 6;

  function navMap() {
    const pct = Math.round((G.miles / TOTAL_MILES) * 100);
    const mapData = renderMap();

    const html =
      '<div class="map-wrap">' +
      '<div class="map-progress"><div class="map-bar" style="width:' + pct + '%"></div></div>' +
      '<div class="map-pct">' + G.location + ' · ' + G.miles + ' of ' + TOTAL_MILES + ' miles (' + pct + '%)</div>' +
      '<div class="map-container">' +
        '<div class="map-inner" style="width:' + (_mapZoom * 100) + '%">' +
          '<img src="img/map.jpeg" alt="Map of Middle-earth" draggable="false" onerror="this.style.display=\'none\'">' +
          '<svg viewBox="0 0 ' + mapData.mapW + ' ' + mapData.mapH + '" preserveAspectRatio="xMinYMin meet">' +
            mapData.svg +
          '</svg>' +
        '</div>' +
      '</div>' +
      '<div class="map-hint">Drag to move · pinch or scroll to zoom · double-click to zoom in</div>' +
      '</div>';

    UI.showModal('Map of Middle-earth', html,
      '<button class="btn-sec" onclick="Game.mapZoom(1 / 1.5)">− Zoom out</button>' +
      '<button class="btn-sec" onclick="Game.mapZoom(1.5)">+ Zoom in</button>' +
      '<button class="btn-sec" onclick="Game.mapCenter()">Find the party</button>', false);

    const container = document.querySelector('.map-container');
    attachMapGestures(container);
    const img = container.querySelector('img');
    const center = () => centerMapOn(mapData.dotPos);
    if (img.complete) setTimeout(center, 30); else img.addEventListener('load', center, { once: true });
  }

  function mapEls() {
    const c = document.querySelector('.map-container');
    return c ? { c, inner: c.querySelector('.map-inner') } : null;
  }

  // Scroll so map pixel (x, y) is in the middle of the view
  function centerMapOn(pos) {
    const m = mapEls(); if (!m) return;
    m.c.scrollLeft = (pos[0] / MAP_W) * m.inner.offsetWidth - m.c.clientWidth / 2;
    m.c.scrollTop  = (pos[1] / MAP_H) * m.inner.offsetHeight - m.c.clientHeight / 2;
  }
  function mapCenter() { centerMapOn(renderMap().dotPos); }

  // Zoom to `z`, keeping the point under screen position (ax, ay) — relative
  // to the container — fixed in place. Defaults to the centre of the view.
  function setMapZoom(z, ax, ay) {
    const m = mapEls(); if (!m) return;
    z = clamp(z, MAP_ZOOM_MIN, MAP_ZOOM_MAX);
    if (ax == null) { ax = m.c.clientWidth / 2; ay = m.c.clientHeight / 2; }
    const fx = (m.c.scrollLeft + ax) / m.inner.offsetWidth;
    const fy = (m.c.scrollTop + ay) / m.inner.offsetHeight;
    _mapZoom = z;
    m.inner.style.width = (z * 100) + '%';
    m.c.scrollLeft = fx * m.inner.offsetWidth - ax;
    m.c.scrollTop  = fy * m.inner.offsetHeight - ay;
  }
  function mapZoom(factor) { setMapZoom(_mapZoom * factor); }

  function attachMapGestures(c) {
    const pts = new Map();          // active pointers: id -> {x, y}
    let pan = null, pinch = null;
    const rel = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const startPinch = () => {
      const [a, b] = [...pts.values()];
      const r = c.getBoundingClientRect();
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: _mapZoom,
                cx: (a.x + b.x) / 2 - r.left, cy: (a.y + b.y) / 2 - r.top };
      pan = null;
    };

    c.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* not capturable (synthetic or already released) */ }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) pan = { x: e.clientX, y: e.clientY, sl: c.scrollLeft, st: c.scrollTop };
      else if (pts.size === 2) startPinch();
      c.classList.add('grabbing');
    });
    c.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size >= 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        setMapZoom(pinch.z * d / pinch.d, pinch.cx, pinch.cy);
      } else if (pan) {
        c.scrollLeft = pan.sl - (e.clientX - pan.x);
        c.scrollTop  = pan.st - (e.clientY - pan.y);
      }
    });
    const end = (e) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size === 1) { const p = [...pts.values()][0]; pan = { x: p.x, y: p.y, sl: c.scrollLeft, st: c.scrollTop }; }
      if (pts.size === 0) { pan = null; c.classList.remove('grabbing'); }
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [ax, ay] = rel(e);
      setMapZoom(_mapZoom * Math.exp(-e.deltaY * 0.0015), ax, ay);
    }, { passive: false });
    c.addEventListener('dblclick', (e) => { const [ax, ay] = rel(e); setMapZoom(_mapZoom * 1.6, ax, ay); });
  }

  function navGuide() {
    UI.showModal('Brewer\'s Guide',
      '<h4>The Journey</h4>' +
      '<p>Legend says a brew carried all the way to the fires of Orodruin becomes the finest ever made. Travel from the Shire to Mount Doom, 2,900 miles east. Days pass on their own while you travel. Press <b>Time Out</b> to make camp, and use the speed button to travel faster or slower.</p>' +
      '<h4>Supplies &amp; Carrying</h4>' +
      '<p>You start with nothing but coin, and buy everything at the Outfitter in Michel Delving. You can only carry so much food: the party carries ' + CARRY.party + ' lbs, and each pack pony ' + CARRY.pony + ' lbs more — buy more ponies to carry more. Lose a pony and you may have to leave food by the road. Restock in towns (prices rise the further you go), hunt in the wild, and plan for Mordor: nothing there to hunt, and no towns.</p>' +
      '<h4>The Enemy\'s Attention</h4>' +
      '<p>The Enemy wants what you carry. The <b>Watched</b> meter shows how close they are: Unseen, Noticed, Followed, Hunted. Spies, brigands, loud fights, main roads and gossipy towns raise it. Wild country, fog and rain, Rangers, and cold camps (no fires — but no healing either) lower it. The Elves of Rivendell and Lórien shake off any pursuit. The more you are watched, the more often you are ambushed — and arrive at the Fords of Isen hunted, and Saruman will be waiting.</p>' +
      '<h4>Seasons</h4>' +
      '<p>The month you leave decides the weather you meet. Rivers run high with spring snowmelt and low in late summer. Summer heat spoils brew and makes water bad; winter brings snow, frostbite and thin game. Caradhras is nearly kind in high summer and murderous in winter. Townsfolk will tell you what\'s ahead.</p>' +
      '<h4>Health</h4>' +
      '<p>People fall ill for reasons: poor health, thin rations, hunger, cold and wet, a hard pace, low morale. They recover on their own in time — faster with rest and filling meals. Athelas cures at once.</p>' +
      '<h4>Pace &amp; Rations</h4>' +
      '<p>Steady (18 mi/day) is balanced; Strenuous (26) and Grueling (34) are faster but wear the party down and jostle the keg. Filling rations rebuild the strength of anyone who isn\'t sick or hurt, and help the sick shake off fevers, chills and bellyaches — but no meal mends a broken arm, an adder bite or a wound; those need rest and athelas. Meager is neutral, Bare Bones hurts. Every day eats food — including days spent waiting at rivers or detouring.</p>' +
      '<h4>Morale</h4>' +
      '<p>Good food, fair weather and a round of brew keep spirits up. Deaths, hunger, illness and hard pace drag them down. The long road wears on everyone, so morale drifts back toward the middle over time. At low morale the party walks slower, falls sick more, and sneaks drinks from the keg. <b>If morale stays at Despairing (20 or below) for ' + HEART_DAYS + ' days, the company loses heart and turns back for the Shire.</b> You\'ll be warned first. Rest days lift a low company\'s spirits most.</p>' +
      '<h4>The Brew</h4>' +
      '<p>The keg has <b>volume</b> (how much is left) and <b>quality</b> (how good it still is). Spills and pours cost volume; heat, rough roads and time cost quality. Your style matters: Stout barely spoils, Wheat hates heat, IPA sells for the most, Lager heals best.</p>' +
      '<p>Spend it on the road: pour a round for the party, sell jugs to traders, or win favours from the people you meet. What reaches Mount Doom is up to you.</p>' +
      '<h4>The Crack of Doom</h4>' +
      '<p>At the end you choose what to do with the brew, and each choice rewards a different journey. <b>The Offering</b> (pour it into the fire) honours how much you carried and how quietly you came — the taste doesn\'t matter. <b>The Toast</b> (share it) honours how good it is and how many of you are left to drink it, plus the friends you made — and if no one is watching, help may come. <b>Keeping it</b> is the biggest prize of all, if nothing has followed you, the Eye hasn\'t found you, and your companions don\'t resent you for it.</p>' +
      '<h4>Your Companions</h4>' +
      '<p>Each companion has a trade, and the log tells you when it helps. The <b>Hop Farmer</b> knows the land: bigger hunts, and food foraged on rest days in the wild. The <b>Maltster</b> knows grain and the people who sell it: lower prices in shops, and damp or spoiling sacks caught in time. The <b>Taproom Hand</b> keeps everyone\'s spirits up and sells jugs for more. The <b>Cellarman</b> keeps the keg cool, so heat and age spoil it slower. The <b>Cooper</b> mends loose hoops without spare gear and lashes the keg so rough roads shake it less. Lose one, and the game will remind you what they used to do.</p>' +
      '<h4>Fighting</h4>' +
      '<p>Brigands, orcs, wolves and worse wait on the road. Your <b>fighting strength</b> decides how fights go: how many of you are fit to fight, how many carry <b>blades</b>, whether you have <b>arrows</b>, your health and morale, and any allies you\'ve won. Every fight shows your odds. Buy blades in towns, and remember: each companion you lose makes the next fight harder.</p>' +
      '<p>At the great moments — Weathertop, the Bridge of Khazad-dûm, Shelob\'s lair — you can fight it out yourself in a short action scene. Do well and everyone walks away.</p>' +
      '<h4>Hunting &amp; Rivers</h4>' +
      '<p>Hunting takes a day and arrows. You can only carry 100 lbs plus 50 per pony back to camp. At rivers, check the depth: ford, float the keg across, or wait for the water to drop. Sometimes a Ranger is at the crossing and will guide you — and if you\'ve made a friend among the Rangers, they\'ll often be waiting for you.</p>' +
      '<h4>Towns, Trading &amp; Talk</h4>' +
      '<p>Towns are like forts on the trail. Each store stocks different goods — hobbits don\'t sell swords, Edoras breeds cheap ponies, besieged Minas Tirith is short of food — and prices rise the further east you go. Stores buy back at half price.</p>' +
      '<p><b>Trade</b> in a town to see what the traders there will swap: "an Elf offers 2 athelas for 6% of your brew." New traders turn up each day. You\'ll meet Rangers, Elves, dwarves and peddlers on the road too.</p>' +
      '<p><b>Talk</b> in a town and people tell you what\'s ahead — snow in the passes, spies on the road, high rivers, where goods are cheap. They\'re usually right.</p>',
      '', false);
  }

  function navStatus() {
    const st = brewStyle();
    const q = brewQualityLabel();
    const member = (name, role, h, isPlayer) => {
      const ill = G.illnesses[name] && ILLNESSES.find(i => i.id === G.illnesses[name]);
      const dead = h <= 0;
      return '<li class="' + (dead ? 'dead' : '') + '"><span>' + esc(name) + (isPlayer ? ' (you)' : ' — ' + role) +
        (ill ? ' <em class="ill">· ' + ill.label + '</em>' : '') +
        (dead ? ' <em>· ' + esc(G.causes[name] || '') + '</em>' : '') +
        '</span><strong>' + (dead ? '†' : h + '/100') + '</strong></li>';
    };
    const partyHtml = '<ul class="party-list">' +
      member(G.playerName, '', G.health, true) +
      G.companions.map(c => member(c.name, c.role, c.health, false)).join('') + '</ul>';
    const supplyHtml = '<div class="stat-grid">' +
      '<div><span>Food</span><strong>' + G.supplies.food + ' lbs</strong></div>' +
      '<div><span>Coin</span><strong>' + G.supplies.coin + '</strong></div>' +
      '<div><span>Arrows</span><strong>' + G.supplies.arrows + '</strong></div>' +
      '<div><span>Blades</span><strong>' + G.supplies.blades + (G.pathFlags.dunedainSwords ? ' + 2 Dúnedain' : '') + '</strong></div>' +
      '<div><span>Fighting strength</span><strong>' + mightLabel() + ' (' + partyMight() + ')</strong></div>' +
      '<div><span>Spare gear</span><strong>' + G.supplies.parts + '</strong></div>' +
      '<div><span>Pack ponies</span><strong>' + G.supplies.ponies + '</strong></div>' +
      '<div><span>Athelas</span><strong>' + G.supplies.athelas + '</strong></div>' +
      '<div><span>Morale</span><strong>' + moraleLabel() + ' (' + G.morale + ')</strong></div>' +
      '<div><span>Enemy\'s attention</span><strong>' + attentionLabel() + ' (' + Math.round(G.attention) + ')' + (G.coldCamp ? ' · cold camps' : '') + '</strong></div>' +
      '</div>';
    const brewHtml = '<div class="brew-card">' +
      '<div class="brew-name">' + esc(G.brew.name) + ' <small>' + G.brew.style + '</small></div>' +
      '<div class="brew-bars">' +
        '<div><span>Volume</span><div class="bar"><i style="width:' + Math.round(G.beer) + '%;background:' + brewCondition().color + '"></i></div><b>' + Math.round(G.beer) + '%</b></div>' +
        '<div><span>Quality</span><div class="bar"><i style="width:' + Math.round(G.brewQ) + '%;background:' + q.color + '"></i></div><b>' + q.label + '</b></div>' +
      '</div>' +
      '<p class="hint">' + ((G.brewShaken || 0) >= 2 ? '<b>Shaken up</b> — rest to let it settle (about ' + Math.round(G.brewShaken) + ' points will come back). ' : '') +
        (brewConditioning() ? '<b>Still young</b> — it gets better for the first days on the road. ' : '') +
        st.desc + ' A jug sells for about ' + Math.round(jugPrice() * sellMult()) + ' coin.</p>' +
      (G.tastingNotes.length ? '<p class="notes"><b>Tasting notes:</b> ' + G.tastingNotes.map(esc).join('; ') + '.</p>' : '') +
      '</div>';
    UI.showModal('Party Status',
      '<h4>Party</h4>' + partyHtml + '<h4>The Keg</h4>' + brewHtml + '<h4>Supplies</h4>' + supplyHtml,
      '', false);
  }

  function navRations() { actRations(); }

  function atTown() {
    const here = LANDMARKS.find(l => l.name === G.location);
    const leg = G.trail && G.trail.length ? G.trail[G.trail.length - 1] : null;
    return !!(here && here.town && !(leg && !leg.done && G.miles > here.miles));
  }

  function navBuy() {
    if (_traveling) { UI.log('Make camp first (Time Out).', 'dim'); return; }
    if (atTown() || G.location === 'The Shire') {
      openShop(G.location + ' Store', 'Resupply at ' + G.location + '.', () => UI.closeModal());
    } else {
      UI.log('No store here. Wait until the next town.', 'dim');
    }
  }

  // ── ACTION BAR (right) ─────────────────────────────────────────────
  function sellMult() { return hasLiving('taproom_hand') ? 1.3 : 1; }

  // Trading: in towns, traders make Oregon-Trail-style offers (new ones each
  // day), plus you can sell brew or visit the store. Traders you meet on the
  // road come to you as events (see trade.js / events.js).
  function actTrade() {
    if (_decisionActive) { UI.log('Finish the current decision first.', 'dim'); return; }
    if (_traveling) { UI.log('Make camp first (Time Out).', 'dim'); return; }
    if (!atTown()) {
      UI.log('No one to trade with here. Towns have traders — and you\'ll meet some on the road.', 'dim');
      return;
    }
    showTradePanel();
  }

  function showTradePanel(ret) {
    const offers = townOffers();
    const jug = Math.round(jugPrice() * sellMult());
    const back = () => { UI.hideDecision(); _decisionActive = false; UI.updateConditions(); ret ? ret() : promptContinue(); };
    const again = () => { UI.hideDecision(); _decisionActive = false; UI.updateConditions(); showTradePanel(ret); };
    const open = offers.filter(o => !o.done);
    _currentChoices = open.map(o => ({
      label: 'Give ' + qtyText(o.getK, o.getN).replace('% of your brew', '% brew') + ' → get ' + qtyText(o.giveK, o.giveN),
      note: capitalize(o.who) + (canTake(o) ? ' · you have ' + have(o.getK) : ''),
      disabled: !canTake(o),
      _handler: () => { takeOffer(o); UI.log('Traded with ' + o.who + ': −' + qtyText(o.getK, o.getN).replace('% of your brew', '% brew') + ', +' + qtyText(o.giveK, o.giveN) + '.', 'good'); again(); },
    })).concat([
      { label: 'Sell a jug of ' + G.brew.name, note: G.beer >= JUG ? '−' + JUG + '% brew → +' + jug + ' coin (' + brewQualityLabel().label.toLowerCase() + ')' : 'Not enough brew',
        disabled: G.beer < JUG,
        _handler: () => { G.beer -= JUG; G.supplies.coin += jug; UI.log('Sold a jug of ' + G.brew.name + ' for ' + jug + ' coin.', 'good'); again(); } },
      { label: 'Visit the store', note: 'Buy and sell supplies',
        _handler: () => { UI.hideDecision(); _decisionActive = false; openShop(G.location + ' Store', '', () => { UI.closeModal(); showTradePanel(ret); }); } },
      { label: 'Wait a day for new traders', note: '1 day · new offers tomorrow',
        _handler: () => { G.day += 1; settleDays(); UI.log('A day in ' + G.location + '. New faces in the market.', 'dim'); again(); } },
      { label: 'Done trading', _handler: back },
    ]);
    _decisionActive = true;
    UI.showDecision('Trading in ' + G.location,
      (open.length ? open.map(offerText).join('\n') : 'No more offers today.') +
      '\n\nYou have: ' + G.supplies.food + ' lbs food · ' + G.supplies.coin + ' coin · ' + G.supplies.arrows + ' arrows · ' +
      G.supplies.blades + ' blades · ' + G.supplies.ponies + ' ponies · ' + G.supplies.parts + ' parts · ' + G.supplies.athelas + ' athelas · ' + Math.round(G.beer) + '% brew',
      _currentChoices);
  }

  function companionLine() {
    const alive = G.companions.filter(c => c.health > 0);
    if (!alive.length) return 'There is no one left to talk to. You talk to the keg instead.';
    const c = pick(alive);
    const sick = Object.keys(G.illnesses);
    let line;
    if (G.supplies.food < 100)        line = 'I could do with a proper meal. Or any meal, really.';
    else if (sick.length)             line = 'I\'m worried about ' + sick[0] + '. We should rest, or find some athelas.';
    else if (G.brewQ < 50 && G.beer)  line = 'The brew\'s turning. Drink it, sell it, or carry vinegar to Mordor.';
    else if (G.morale < 30)           line = 'What are we even doing out here? I want to go home.';
    else if (G.pace === 'grueling')   line = 'My feet. My poor feet. Can we slow down?';
    else if (G.supplies.arrows < 5)   line = 'We\'re nearly out of arrows.';
    else if (G.morale >= 75)          line = 'Not a bad road, this. Not a bad road at all.';
    else line = pick(['How much further, do you reckon?', 'I keep thinking about the Green Dragon.', 'Did anyone pack the salt?', 'The keg\'s holding up, at least.']);
    return '"' + line + '" — ' + c.name;
  }

  // Talk: in towns, three people tell you what's ahead (true, useful
  // warnings — see trade.js). At other stops there may be a traveller;
  // on the road, your companions say what's on their minds.
  function actTalk() {
    if (_decisionActive) { UI.log('Finish the current decision first.', 'dim'); return; }
    const leg = G.trail && G.trail.length ? G.trail[G.trail.length - 1] : null;
    const stopped = !_traveling && !(leg && !leg.done && G.miles > leg.fromMile);
    if (atTown()) return showTalkPanel(3);
    if (stopped && G.location !== 'The Shire') {
      G.pathFlags._talkedAt = G.pathFlags._talkedAt || {};
      if (!G.pathFlags._talkedAt[G.location] && Math.random() < 0.7) {
        G.pathFlags._talkedAt[G.location] = true;
        const l = talkLines(1)[0];
        UI.log(l.line + ' — ' + l.who, 'good');
        return;
      }
    }
    UI.log(companionLine(), '');
  }

  function showTalkPanel(n, ret) {
    stopTravel();
    G.pathFlags._talkRound = G.pathFlags._talkRound || {};
    const round = G.pathFlags._talkRound[G.location] || 0;
    const all = talkLines(9);
    const lines = all.slice(round * n, round * n + n);
    const more = all.length > (round + 1) * n;
    const back = () => { UI.hideDecision(); _decisionActive = false; ret ? ret() : promptContinue(); };
    if (!lines.length) { UI.log('You\'ve heard all the news ' + G.location + ' has to offer.', 'dim'); return ret ? ret() : promptContinue(); }
    G.pathFlags._talkRound[G.location] = round + 1;
    lines.forEach(l => UI.log(l.line + ' — ' + l.who, 'good'));
    _currentChoices = [
      { label: 'Ask around some more', note: more ? 'Others have news too' : 'That\'s everyone', disabled: !more,
        _handler: () => { UI.hideDecision(); _decisionActive = false; showTalkPanel(n, ret); } },
      { label: 'Thank them', _handler: back },
    ];
    _decisionActive = true;
    UI.showDecision('Talking with the people of ' + G.location,
      lines.map(l => capitalize(l.who) + ': ' + l.line).join('\n\n'), _currentChoices);
  }

  function actRest() {
    if (_decisionActive) { UI.log('Finish the current decision first.', 'dim'); return; }
    stopTravel();
    const back = () => { UI.hideDecision(); _decisionActive = false; };
    _currentChoices = [
      { label: 'Rest 1 day',  note: 'Heal +10 · eat food' + (G.morale <= 30 ? ' · lift spirits' : '') + ((G.brewShaken || 0) >= 2 ? ' · let the keg settle' : '') + (G.weather && G.weather.type === 'heat' ? ' · keep the keg in the shade' : ''), _handler: () => { back(); restDay(); proceed(promptContinue); } },
      { label: 'Rest 3 days', note: 'Heal +30 · eat more food', _handler: () => { back(); restDay(); restDay(); restDay(); proceed(promptContinue); } },
      { label: 'Cancel', _handler: () => { back(); promptContinue(); } },
    ];
    _decisionActive = true;
    UI.showDecision('Rest', 'Stop and rest the party.', _currentChoices);
  }

  function restDay() {
    Scene.setTime('night');
    G.day += 1;
    settleDays();
    healAll(10);
    changeMorale(G.morale < 30 ? 6 : 3);          // a low company needs the day of rest most
    if (typeof inMoria === 'function' && inMoria()) addDrums(12);   // a camp in the deep is a noisy thing
    Object.keys(G.illnesses).forEach(n => {
      if (G.illnesses[n] === 'exhaustion') delete G.illnesses[n];
    });
    rollRecoveries(true);
    takeNews().forEach(([t, c]) => UI.log(t, c));
    // The Hop Farmer knows the land: a rest day in the wild means something for the pot
    const hf = memberByRole('hop_farmer');
    if (hf && !atTown() && !G.pathFlags.inMordor && !['moria', 'mordor'].includes(landOf()) && foodRoom() > 0) {
      const lean = G.weather && G.weather.type === 'snow' ? 0.3 : gameAbundance();
      const f = Math.min(foodRoom(), Math.round((4 + Math.random() * 7) * lean));
      if (f > 0) { G.supplies.food += f; UI.log(hf.name + ' the Hop Farmer forages while you rest: ' + pick(['mushrooms and wild garlic', 'roots and a few late berries', 'nettles, sorrel and a rabbit in a snare', 'hazelnuts and crab-apples']) + '. +' + f + ' lbs food.', 'good'); }
    }
    if (G.pathFlags.ponyBittenAt != null) {
      G.pathFlags.ponyBittenAt = null;
      UI.log('The bitten pony recovered with rest.', 'good');
    }
    UI.log('Rested a day. Party recovers.', 'good');
    UI.updateConditions();
  }

  function actPace() {
    if (_decisionActive) { UI.log('Finish the current decision first.', 'dim'); return; }
    stopTravel();
    const back = () => { UI.hideDecision(); _decisionActive = false; UI.updateConditions(); promptContinue(); };
    _currentChoices = Object.entries(PACE).map(([k, p]) => ({
      label: p.label,
      note: p.miles + ' mi/day · ' + (p.foodMult === 1 ? 'normal food' : 'more food') + (k === 'grueling' ? ' · hurts, jostles the keg' : ''),
      _handler: () => { G.pace = k; UI.log('Pace set to ' + p.label + '.', 'dim'); back(); },
    }));
    _currentChoices.push({ label: 'Cancel', _handler: back });
    _decisionActive = true;
    UI.showDecision('Change pace', 'Current: ' + PACE[G.pace].label, _currentChoices);
  }

  function actRations() {
    if (_decisionActive) { UI.log('Finish the current decision first.', 'dim'); return; }
    stopTravel();
    const back = () => { UI.hideDecision(); _decisionActive = false; UI.updateConditions(); promptContinue(); };
    _currentChoices = Object.entries(RATIONS).map(([k, r]) => ({
      label: r.label,
      note: r.lbs + ' lb/person/day · ' + (r.healthMod > 0 ? 'the well get stronger · helps the sick recover' : r.healthMod < 0 ? 'weakens everyone · more sickness' : 'neutral'),
      _handler: () => { G.rations = k; UI.log('Rations set to ' + r.label + '.', 'dim'); back(); },
    }));
    _currentChoices.push({ label: 'Cancel', _handler: back });
    _decisionActive = true;
    UI.showDecision('Change rations', 'Current: ' + RATIONS[G.rations].label, _currentChoices);
  }

  function actHunt() {
    if (_decisionActive) { UI.log('Finish the current decision first.', 'dim'); return; }
    const key = Scene.currentKey();
    if (G.pathFlags.inMordor || key === 'mordor') { UI.log('Nothing lives here that you would want to eat.', 'dim'); return promptContinue(); }
    if (atTown()) { UI.log('No hunting in town. Try the store.', 'dim'); return promptContinue(); }
    if (G.pathFlags._lastHuntDay === G.day) { UI.log('Already hunted today. Try again tomorrow.', 'dim'); return promptContinue(); }
    if (G.supplies.arrows <= 0) { UI.log('No arrows left. Buy more in a town.', 'bad'); return promptContinue(); }
    stopTravel();
    G.pathFlags._lastHuntDay = G.day;
    Hunt.start(key, (carried, shotLbs, arrowsUsed) => {
      G.day += 1;               // hunting takes a day; settleDays feeds the party for it
      settleDays();
      G.supplies.food += carried;
      if (carried === 0) UI.log('Hunting: nothing brought back. A day lost. (' + arrowsUsed + ' arrows spent)', 'bad');
      else UI.log('Hunting: +' + carried + ' lbs of food. (' + arrowsUsed + ' arrows spent)', 'good');
      proceed(promptContinue);
    });
  }

  function actAthelas() {
    stopTravel();
    const names = Object.keys(G.illnesses);
    if (!names.length) { UI.log('Nobody is ill.', 'dim'); promptContinue(); return; }
    const back = () => { UI.hideDecision(); _decisionActive = false; UI.updateConditions(); promptContinue(); };
    _currentChoices = names.map(n => {
      const ill = ILLNESSES.find(i => i.id === G.illnesses[n]);
      return {
        label: 'Treat ' + n,
        note: ill.label + ' (−' + ill.dmg + '/day)',
        _handler: () => { useAthelas(n); UI.log(n + ' treated with athelas.', 'good'); back(); },
      };
    });
    _currentChoices.push({ label: 'Cancel', _handler: back });
    _decisionActive = true;
    UI.showDecision('Use athelas', 'Which of the sick?', _currentChoices);
  }

  // ── SHOP ───────────────────────────────────────────────────────────
  const SHOP_ITEMS = [
    { key: 'food',    label: 'Food',        step: 50, price: 4 },
    { key: 'arrows',  label: 'Arrows',      step: 10, price: 4 },
    { key: 'blades',  label: 'Blades',      step: 1,  price: 25 },
    { key: 'parts',   label: 'Spare Gear',  step: 1,  price: 15 },
    { key: 'ponies',  label: 'Pack Ponies', step: 1,  price: 40 },
    { key: 'athelas', label: 'Athelas',     step: 1,  price: 20 },
  ];
  const ITEM_HINT = {
    food: 'Each hobbit eats 2–3 lbs a day',
    arrows: 'For hunting',
    blades: 'Arm the party for fights',
    parts: 'Hoops for the keg, shoes for the ponies',
    ponies: 'Each carries ' + CARRY.pony + ' lbs',
    athelas: 'Cures illness at once',
  };
  const SELL_RATE = 0.5;   // stores buy back at half their selling price

  let _shopDone = null;
  let _shopBuys = {};
  let _shopTitle = '';

  function priceMult() {
    const base = G._caravanShop ? (1 + G.miles / 1500) * 1.25 : (TOWN_PRICES[G.location] || (1 + G.miles / 1500));
    return hasLiving('maltster') ? base * 0.85 : base;
  }
  // Each town stocks different goods at its own prices (TOWN_STOCK in trade.js).
  function stock() { return G._caravanShop ? null : TOWN_STOCK[G.location] || null; }
  function shopItems() { const st = stock(); return st ? SHOP_ITEMS.filter(it => st[it.key]) : SHOP_ITEMS; }
  function itemPrice(it) { const st = stock(); return Math.max(1, Math.round(it.price * priceMult() * (st && st[it.key] ? st[it.key] : 1))); }
  function sellPrice(it) { return Math.max(1, Math.floor(itemPrice(it) * SELL_RATE)); }

  let _shopIntro = '';
  function openShop(title, intro, done) {
    _shopDone = done;
    _shopIntro = intro || '';
    _shopTitle = title;
    _shopBuys = {};
    SHOP_ITEMS.forEach(it => { _shopBuys[it.key] = 0; });
    renderShop(intro);
  }

  function renderShop(intro, err, note) {
    const items = shopItems();
    const st = stock();
    const tag = (it) => { const m = st && st[it.key]; return m && m <= 0.8 ? ' <small class="deal">cheap here</small>' : m && m >= 1.3 ? ' <small class="dear">dear here</small>' : ''; };
    const rows = items.map(it =>
      '<div class="shop-row">' +
        '<span class="shop-label">' + it.label + tag(it) + ' <small>(have ' + (G.supplies[it.key] || 0) + ')</small>' + (ITEM_HINT[it.key] ? '<small class="shop-hint">' + ITEM_HINT[it.key] + '</small>' : '') + '</span>' +
        '<span class="shop-price">' + itemPrice(it) + ' coin / ' + it.step + '</span>' +
        '<span class="shop-qty">' +
          '<button onclick="Game.shopAdj(\'' + it.key + '\',-' + it.step + ')">−</button>' +
          '<span>' + _shopBuys[it.key] + '</span>' +
          '<button onclick="Game.shopAdj(\'' + it.key + '\',' + it.step + ')">+</button>' +
        '</span>' +
        '<span class="shop-cost">' + (_shopBuys[it.key] / it.step * itemPrice(it)) + ' coin</span>' +
        (G.location !== 'The Shire' || G.day > 1
          ? '<button class="shop-sellbtn" onclick="Game.shopSell(\'' + it.key + '\')"' + ((G.supplies[it.key] || 0) < it.step ? ' disabled' : '') + '>Sell ' + it.step + ' for ' + sellPrice(it) + '</button>'
          : '') +
      '</div>'
    ).join('');
    const missing = st ? SHOP_ITEMS.filter(it => !st[it.key]).map(it => it.label.toLowerCase()) : [];
    const total = shopTotal();
    const pm = priceMult();
    const jug = Math.round(jugPrice() * sellMult());
    UI.showModal(_shopTitle,
      ((intro || _shopIntro) ? '<p>' + (intro || _shopIntro) + '</p>' : '') +
      (pm > 1.05 ? '<p class="hint">Prices here are about ' + Math.round(pm * 100) + '% of Shire prices' + (hasLiving('maltster') ? ' (the Maltster haggled them down)' : '') + '.</p>' : '') +
      (missing.length ? '<p class="hint">Not sold here: ' + missing.join(', ') + '.</p>' : '') +
      (missed('maltster') && pm > 1.05 ? '<p class="hint">' + esc(missed('maltster')) + ' would have haggled these down.</p>' : '') +
      (err ? '<p class="err">' + err + '</p>' : '') + (note ? '<p class="hint"><b>' + note + '</b></p>' : '') +
      '<div class="shop">' + rows + '</div>' +
      '<div class="shop-total">Total: <strong>' + total + '</strong> coin · Have: <strong>' + G.supplies.coin + '</strong></div>' +
      (() => { const cap = carryCap(G.supplies.ponies + (_shopBuys.ponies || 0)), f = G.supplies.food + (_shopBuys.food || 0);
               return '<div class="shop-carry' + (f > cap ? ' over' : '') + '">Food after buying: <strong>' + f + '</strong> of <strong>' + cap + '</strong> lbs you can carry</div>'; })() +
      (G.location !== 'The Shire' ? '<div class="shop-sell"><button class="btn-sec" onclick="Game.sellJug()"' + (G.beer < JUG ? ' disabled' : '') + '>Sell a jug of brew (−' + JUG + '%) for ' + jug + ' coin</button> <small>Keg: ' + Math.round(G.beer) + '%</small></div>' : ''),
      (G.location === 'The Shire' && G.day <= 1 ? '<button class="btn-sec" onclick="Game.shopKit()">Suggest a kit</button>' : '') +
      '<button class="btn" onclick="Game.shopBuy()">Buy</button>' +
      '<button class="btn-sec" onclick="Game.shopDone()">Done</button>',
      true
    );
  }

  function shopSell(key) {
    const it = SHOP_ITEMS.find(i => i.key === key);
    if (!it || G.supplies[key] < it.step) return;
    G.supplies[key] -= it.step;
    G.supplies.coin += sellPrice(it);
    UI.log('Sold ' + it.step + ' ' + it.label.toLowerCase() + ' for ' + sellPrice(it) + ' coin.', 'dim');
    UI.updateConditions();
    renderShop('');
  }

  // A shop on the road (merchant caravan). Resolves when you're done.
  function openCaravan() {
    return new Promise(res => {
      G._caravanShop = true;
      openShop('Merchant Caravan', 'Road prices. They know you have nowhere else to go.', () => { G._caravanShop = false; res(); });
    });
  }

  function sellJug() {
    if (G.beer < JUG) return;
    const jug = Math.round(jugPrice() * sellMult());
    G.beer -= JUG; G.supplies.coin += jug;
    UI.log('Sold a jug of ' + G.brew.name + ' for ' + jug + ' coin.', 'good');
    UI.updateConditions();
    renderShop('');
  }

  function shopTotal() {
    return shopItems().reduce((s, it) => s + (_shopBuys[it.key] / it.step) * itemPrice(it), 0);
  }

  function shopAdj(key, delta) {
    const it = SHOP_ITEMS.find(i => i.key === key);
    let v = Math.max(0, _shopBuys[key] + delta);
    if (it && it.max != null) v = Math.min(v, Math.max(0, it.max - (G.supplies[key] || 0)));
    _shopBuys[key] = v;
    renderShop('');
  }

  // The shopkeeper's suggestion: a sensible kit for the coin you have.
  function shopKit() {
    SHOP_ITEMS.forEach(it => { _shopBuys[it.key] = 0; });
    const items = shopItems().map(i => i.key);
    const want = [['ponies', 4], ['arrows', 30], ['blades', 1], ['parts', 1], ['athelas', 1], ['blades', 2], ['parts', 2]];
    const cost = () => shopTotal();
    const budget = G.supplies.coin * 0.75;                  // keep a quarter back for the road
    for (const [k, n] of want) if (items.includes(k)) { const was = _shopBuys[k]; _shopBuys[k] = n; if (cost() > budget * 0.7) _shopBuys[k] = was; }
    while (_shopBuys.ponies > 2 && cost() > budget * 0.7) _shopBuys.ponies--;   // a poor party makes do with fewer
    const cap = carryCap(G.supplies.ponies + _shopBuys.ponies);
    while (G.supplies.food + _shopBuys.food + 50 <= cap && cost() + itemPrice(SHOP_ITEMS[0]) <= budget) _shopBuys.food += 50;
    renderShop('', null, 'A sensible kit, with a quarter of your coin kept back for the road. Change anything you like.');
  }

  function shopBuy() {
    const total = shopTotal();
    if (total > G.supplies.coin) return renderShop('', 'Not enough coin.');
    const cap = carryCap(G.supplies.ponies + (_shopBuys.ponies || 0));
    if (G.supplies.food + (_shopBuys.food || 0) > cap) return renderShop('', 'You can\'t carry that much food. Buy more ponies, or less food.');
    G.supplies.coin -= total;
    SHOP_ITEMS.forEach(it => { G.supplies[it.key] = (G.supplies[it.key] || 0) + _shopBuys[it.key]; });
    if (total > 0) UI.log('Bought supplies. −' + total + ' coin.', 'dim');
    UI.updateConditions();
    UI.closeModal();
    if (_shopDone) _shopDone();
  }

  function shopDone() {
    UI.closeModal();
    if (_shopDone) _shopDone();
  }

  // ── FINAL CHOICE / ENDING ──────────────────────────────────────────
  // The pilgrimage: legend says a brew carried all the way to the fires of
  // Orodruin becomes the finest ever made. At the Crack of Doom you choose
  // what to do with it, and each choice rewards a different kind of journey:
  //
  //   The Offering  (cast it in) — how much you carried and how quietly you
  //                 came. Taste doesn't matter: the safe choice when the brew
  //                 has turned or the party is battered.
  //   The Toast     (share it)   — how good it is × how many are here to drink,
  //                 plus friends made on the road. Unseen? The Eagles come.
  //   Keep it       (ambition)   — the biggest prize, IF nothing goes wrong:
  //                 Gollum, a watching Eye, or a bitter fellowship can ruin it.
  //
  // The choice screen shows what's at stake, so it's a decision, not a guess.

  function endingFactors() {
    const living = (G.health > 0 ? 1 : 0) + G.companions.filter(c => c.health > 0).length;
    const friends = [];
    G.brewSharedWith.forEach(n => { if (!friends.includes(n)) friends.push(n); });
    if (G.pathFlags.rangerFriend && !friends.includes(G.pathFlags.rangerFriend)) friends.push(G.pathFlags.rangerFriend);
    if (G.pathFlags.metBombadil && !friends.includes('Tom Bombadil')) friends.push('Tom Bombadil');
    return {
      living, vol: Math.round(G.beer), q: Math.round(G.brewQ), qLabel: brewQualityLabel(),
      att: Math.round(G.attention), watched: G.attention >= 45, gollum: gollumPresent(),
      bitter: G.morale < 40, friends,
    };
  }

  function finalChoice() {
    UI.log('You stand at the Crack of Doom. The road ends here.', 'landmark');
    const f = endingFactors();
    const empty = G.beer <= 0;
    const line = (ok, text) => '<li class="' + (ok === true ? 'good' : ok === false ? 'bad' : '') + '">' + text + '</li>';
    const card = (key, title, desc, lines, primary) =>
      '<div class="end-option"><div class="eo-head"><b>' + title + '</b>' +
      '<button class="' + (primary ? 'btn' : 'btn-sec') + '" onclick="Game.endWith(\'' + key + '\')">Choose</button></div>' +
      '<p>' + desc + '</p><ul>' + lines.join('') + '</ul></div>';

    let options;
    if (empty) {
      options = card('empty', 'Give the mountain the empty keg', 'There is nothing left to finish. The legend will have to wait for someone else.', [line(null, 'The keg is empty.')], true);
    } else {
      const there = f.living + ' of 6 are here to drink';
      options =
        card('cast', 'The Offering — pour it into the fire',
          'Give the brew to the mountain, as the old brewers did. This honours <b>how much you carried</b> and <b>how quietly you came</b> — not how it tastes.',
          [line(f.vol >= 50, 'You carried ' + f.vol + '% of the keg all this way.'),
           line(!f.watched, 'You are ' + attentionLabel().toLowerCase() + '.'),
           line(null, 'Its quality (' + f.qLabel.label.toLowerCase() + ') makes no difference here.')], true) +
        card('share', 'The Toast — pour the last round for the fellowship',
          'Drink it here, together, where the legend says it is finished. This honours <b>how good it is</b> and <b>who is here to share it</b>.',
          [line(f.living >= 4, there + '.'),
           line(f.q >= 70, 'The brew is ' + f.qLabel.label.toLowerCase() + '.'),
           line(f.friends.length > 0, f.friends.length ? 'Friends of the road: ' + f.friends.map(esc).join(', ') + '.' : 'You made no friends on the road.'),
           line(!f.watched, f.watched ? 'The Eye is on you — no rescue will come.' : 'No one is watching. Help may come out of the sky.')], false) +
        card('keep', 'Keep it — take the finest brew in Middle-earth home',
          'If the legend is true, this keg will make you the most famous brewer the Shire has ever known. <b>The biggest prize — if nothing goes wrong.</b>',
          [f.gollum ? line(false, 'Something has followed you a very long way. It wants the keg.') : line(true, 'Nothing has followed you here.'),
           line(!f.watched, f.watched ? 'You are ' + attentionLabel().toLowerCase() + '. The Nazgûl will come for it.' : 'The Eye has not found you.'),
           line(!f.bitter, f.bitter ? 'Morale is ' + moraleLabel().toLowerCase() + '. Your companions may not forgive you.' : 'Your companions would understand.'),
           line(f.q >= 70, 'It is ' + f.vol + '% full and ' + f.qLabel.label.toLowerCase() + '.')], false);
    }

    UI.showModal('The Crack of Doom',
      '<canvas id="arrive-canvas" class="arrive-canvas" width="320" height="110"></canvas>' +
      '<p>The fire roars below. Legend says a brew carried all the way here becomes the finest ever made. The ' + esc(G.brew.name) + ' sloshes in its keg.</p>' +
      options, '', true);
    const pic = document.getElementById('arrive-canvas');
    if (!Landmarks.paint(pic, 'Mount Doom')) Scene.still(pic, 'mordor');
  }

  // Work out exactly what happens, and the ending's share of the score.
  function resolveEnding(choice) {
    const f = endingFactors();
    const names = [G.playerName].concat(G.companions.filter(c => c.health > 0).map(c => c.name));
    const brew = esc(G.brew.name);
    const unseen = Math.round((100 - f.att) / 100 * 10);

    if (choice === 'empty') return { key: 'empty', title: 'Nothing Left', ach: ['empty', 'Arrived with an empty keg'],
      parts: { 'The empty keg': 5, 'Unseen': unseen },
      text: 'You throw the empty keg into the fire. It burns like any other firewood. The legend will have to wait for someone else — but you made it, and that is a story too.' };

    if (choice === 'cast') {
      const flare = f.vol >= 60 ? 'a pillar of golden flame roars up out of Orodruin, high enough to be seen from the Shire'
                  : f.vol >= 25 ? 'the fire flares gold and the whole mountain gives a deep, satisfied rumble'
                  : 'it takes the little that is left with a hiss and a small golden flicker';
      return { key: 'cast', title: 'The Offering', ach: ['offering', 'Gave the brew to the mountain'],
        parts: { 'The offering': Math.round(f.vol / 100 * 25), 'Unseen': unseen, 'The legend': 5 },
        text: 'You heave the keg over the lip of the Crack. For a moment it floats on the fire — then ' + flare + '. The legend was true, in its way. Brewers will tell of the night the mountain tasted the ' + brew + ' for as long as there are brewers.' };
    }

    if (choice === 'share') {
      const enough = Math.min(1, f.vol / (2 * f.living));
      const toast = Math.round(f.q / 100 * f.living / 6 * 35 * enough);
      const qline = { exceptional: 'It is the finest thing any of you has ever tasted. Nobody speaks for a long time.',
                      fine: 'It is good. Really good. Worth every mile.',
                      drinkable: 'It is not what it was in the Shire, but nobody cares.',
                      turning: 'It has started to turn. You drink it anyway, because of where you are, and who you are with.',
                      skunked: 'It has gone badly off. You drink it anyway, because of where you are, and who you are with.' }[f.qLabel.label.toLowerCase()];
      const eagles = !f.watched;
      return { key: 'share', title: eagles ? 'The Toast, and the Eagles' : 'The Toast', ach: eagles ? ['eagles', 'The Eagles came'] : ['toast', 'Shared the last round at the Crack of Doom'],
        parts: { 'The toast': toast, 'Friends of the road': Math.min(10, f.friends.length * 3), 'The Eagles': eagles ? 10 : 0 },
        text: 'You tap the keg one last time and pour for everyone who made it: ' + names.map(esc).join(', ') + '. ' + qline +
          (f.vol < 2 * f.living ? ' There is barely a mouthful each.' : '') + ' You drink to the ones you lost, by name.' +
          (eagles ? ' Then great shadows sweep over the mountain: Eagles, out of the north. Someone, somewhere, heard about a party of hobbits who shared their brew with everyone they met. They carry you home.'
                  : ' Then you start the long walk home, lighter by one keg and heavier by a great deal else.') };
    }

    // keep
    if (f.gollum) return { key: 'gollum', title: 'Precious', ach: ['gollum', 'Gollum got his precious'],
      parts: { 'The offering (sort of)': Math.round(f.vol / 100 * 25), 'Unseen': unseen, 'The legend': 5, 'A twist of fate': 5 },
      text: 'You turn your back on the fire, the keg held close. Then something hits you from behind — a wiry grey shape, all teeth and eyes. Gollum! He wrenches the keg from your arms and dances on the very lip of the Crack, crowing "Precious! Our precious!" — and steps back one step too far. Keg and Gollum fall together into the fire. Somehow, the brew got where it was going after all.' };
    if (f.watched) return { key: 'taken', title: 'Taken', ach: ['taken', 'The Nazgûl took the keg'],
      parts: { 'What you kept': 0 },
      text: 'You turn your back on the fire — and the sky screams. Black wings over the mountain: the Nazgûl had been watching you all along. A fell beast\'s claws close on the keg and tear it from your arms. Far off, in the Dark Tower, someone is going to have a very good evening. You walk home with nothing.' };
    const finest = Math.round(f.vol * f.q / 100 * 0.7);
    if (f.bitter) G.companions.forEach(c => { if (c.health > 0) c._leftYou = true; });
    if (f.bitter) return { key: 'alone', title: 'The Finest Brew, Alone', ach: ['alone', 'Kept it — and lost the fellowship'],
      parts: { 'The finest brew': finest }, alone: true,
      text: 'You turn your back on the fire, and the fellowship turns its back on you. They walk home without you. The legend was true: the ' + brew + ' wins every prize in the Shire, and brewers come from Bree to beg the recipe. You drink it alone.' };
    return { key: 'finest', title: 'The Finest Brew in the Shire', ach: ['finest', 'Brought home the finest brew in Middle-earth'],
      parts: { 'The finest brew': finest },
      text: 'You turn your back on the fire. The legend was true: whatever the mountain did to it, the ' + brew + ' comes home the finest beer ever tasted in the Shire. The Green Dragon names a room after you. Brewers come from as far as Bree to beg the recipe. You never tell.' };
  }

  function endWith(choice) {
    UI.closeModal();
    endGame(true, choice);
  }

  // The journey (up to 45) + the ending (up to 55), times the role.
  function computeScore(outcome) {
    const living = outcome && outcome.alone ? 1 : (G.health > 0 ? 1 : 0) + G.companions.filter(c => c.health > 0).length;
    const parts = {
      'Survivors': Math.round(living / 6 * 25),
      'Health':    Math.round(avgHealth() * 0.10),
      'Speed':     Math.round(clamp((320 - G.day) / 160, 0, 1) * 10),
    };
    Object.assign(parts, outcome ? outcome.parts : {});
    const base = Math.min(100, Object.values(parts).reduce((a, b) => a + b, 0));
    const mult = ROLES[G.role].mult;
    return { parts, base, mult, final: Math.round(base * mult) };
  }

  function tastingCard() {
    const q = brewQualityLabel();
    const notes = G.tastingNotes.length ? G.tastingNotes : ['nothing remarkable — it just travelled'];
    return '<div class="tasting">' +
      '<div class="tasting-head">Tasting Card</div>' +
      '<div class="tasting-name">' + esc(G.brew.name) + '</div>' +
      '<div class="tasting-style">' + G.brew.style + ' · brewed in the Shire, ' + (DEPART_MONTHS.find(m => m.mo === G.startMonth) || {}).label + ' 3018</div>' +
      '<div class="tasting-row">Arrived: <b>' + Math.round(G.beer) + '%</b> · <b style="color:' + q.color + '">' + q.label + '</b> (' + Math.round(G.brewQ) + '/100)</div>' +
      '<div class="tasting-row">Rounds poured on the road: <b>' + G.roundsPoured + '</b></div>' +
      '<div class="tasting-notes">Notes: ' + notes.map(esc).join('; ') + '.</div>' +
      (G.brewSharedWith.length ? '<div class="tasting-row">Shared with: ' + G.brewSharedWith.map(esc).join(', ') + '</div>' : '') +
      '</div>';
  }

  function endGame(won, ending) {
    G.gameOver = true;
    G.won = won;
    stopTravel();
    Save.clear();
    Sound.play(won ? 'victory' : 'lose');

    const alive = G.companions.filter(c => c.health > 0);
    const dead  = G.companions.filter(c => c.health <= 0);

    let title, body, footer;
    if (!won) {
      title = G._lostHeart ? 'The company lost heart' : G._turnedBack ? 'The company turned back' : 'Lost on the road';
      const g = { name: G.playerName, epitaph: '', cause: G.causes[G.playerName] || 'The hardships of the road', date: gameDate() };
      if (G._lostHeart) {
        const alive = [G.playerName].concat(G.companions.filter(c => c.health > 0).map(c => c.name)).map(esc);
        body = '<div class="end-fail">' +
          '<p>At mile ' + G.miles + ', on day ' + G.day + ', nobody gets up to load the ponies. Nobody says it, but everyone knows: it is over. ' +
          alive.join(', ') + ' turn west, and carry the keg home to the Shire.</p>' +
          '<p class="hint">Morale stayed at Despairing for ' + HEART_DAYS + ' days. Rest days, good food, clear weather and a few kind words keep a company going.</p>' +
          epilogueHtml(false) + tastingCard() + '</div>';
        UI.showModal(title, body, '<button class="btn" onclick="location.reload()">Play again</button>', true);
        Save.clear && Save.clear();
        return;
      }
      body = '<div class="end-fail">' +
        Graves.tombstone(g) +
        (G._turnedBack
          ? '<p>With ' + esc(G.playerName) + ' gone, the company turned for home at mile ' + G.miles + ', day ' + G.day + '. ' + G.companions.filter(c => c.health > 0).map(c => esc(c.name)).join(', ') + ' carried the keg back to the Shire.</p>'
          : '<p>You did not reach Mount Doom. Mile ' + G.miles + ' of ' + TOTAL_MILES + ', day ' + G.day + '.</p>') +
        '<p>Your epitaph:</p><input id="epitaph" type="text" maxlength="60" placeholder="Should have stayed home">' +
        epilogueHtml(false) +
        tastingCard() +
        '</div>';
      footer = '<button class="btn" onclick="Game.carveAndRestart()">Carve it &amp; play again</button>';
    } else {
      const e = resolveEnding(ending);
      addAch(e.ach[0], e.ach[1]);
      if (dead.length === 0 && G.health > 0) addAch('nobody_lost', 'Nobody left behind');
      if (G.brewQ >= 85 && G.beer > 0) addAch('pristine', 'Arrived Exceptional');
      const sc = computeScore(e);
      let grade;
      if (sc.base >= 85) grade = '🥇 Gold — Legendary';
      else if (sc.base >= 65) grade = '🥈 Silver — Remarkable';
      else if (sc.base >= 45) grade = '🥉 Bronze — Solid';
      else grade = '🍺 Participation Pour';

      title = e.title;
      body = '<div class="end-win">' +
        '<p class="end-story">' + e.text + '</p>' +
        epilogueHtml(true) +
        '<div class="end-grade">' + grade + '</div>' +
        '<p>Reached Mount Doom on day ' + G.day + ' (' + gameDate() + ').</p>' +
        tastingCard() +
        '<div class="end-party">' +
          '<div>Survivors: ' + esc([G.playerName].concat(alive.map(c => c.name)).join(', ')) + '</div>' +
          (e.alone ? '<div class="lost">Your companions went home without you.</div>' : '') +
          (dead.length ? '<div class="lost">Lost: ' + dead.map(c => esc(c.name) + ' (' + esc(G.causes[c.name] || '') + ')').join(', ') + '</div>' : '') +
        '</div>' +
        '<table class="score-table">' +
          Object.entries(sc.parts).map(([k, v]) => '<tr><td>' + k + '</td><td>' + v + '</td></tr>').join('') +
          '<tr class="sub"><td>Journey</td><td>' + sc.base + ' / 100</td></tr>' +
          '<tr><td>Role (' + ROLES[G.role].label.split(' from')[0] + ')</td><td>×' + sc.mult + '</td></tr>' +
          '<tr class="total"><td>Final Score</td><td>' + sc.final + '</td></tr>' +
        '</table>' +
        (G.achievements.length ? '<div class="achs">' + G.achievements.map(a => '<span>★ ' + a.label + '</span>').join('') + '</div>' : '') +
        '</div>';
      G._rankId = null;
      const rank = TopTen.add({ name: G.playerName, brew: G.brew.name, style: G.brew.style,
        role: ROLES[G.role].label.split(' from')[0], score: sc.final, day: G.day, ending: e.title });
      if (rank) G._rankId = TopTen.all()[rank - 1].id;
      body += rank ? '<p class="rank">You placed <b>#' + rank + '</b> among the Shire\'s Finest Brewers!</p>' : '<p class="hint">Not quite enough for the Top Ten. Next time.</p>';
      footer = '<button class="btn-sec" onclick="Game.showTopTen(true)">Top Ten</button><button class="btn" onclick="location.reload()">Play Again</button>';
    }

    UI.showModal(title, body, footer, true);
  }

  function carveAndRestart() {
    const inp = document.getElementById('epitaph');
    Graves.record(G.playerName, inp ? inp.value.trim() : '');
    location.reload();
  }

  return {
    start, setupBrew, styleHint, newJourney, resume, showTopTen, backToTitle, toggleSound, setupRole, pickRole, confirmParty, beginJourney,
    pressContinue, pressTimeOut, resumeAfterDeath, cycleSpeed, chooseSuccessor, turnBack,
    navMap, mapZoom, mapCenter, navGuide, navStatus, navRations, navBuy,
    actTrade, actTalk, actRest, inTown: () => !_traveling && !_decisionActive && atTown(), actPace, actRations, actHunt,
    shopAdj, shopBuy, shopDone, sellJug, shopSell, shopKit, setOutAnyway: () => { UI.closeModal(); beginJourney(); }, backToOutfitter: () => outfitter(),
    endWith, carveAndRestart,
    bgClose: (e) => UI.bgClose(e),
    _pickDecision,
    openCaravan,
    decide: (d) => new Promise(r => showRouteDecision(d, r)),   // nested decision; resolves when chosen
    _test: { showSuccession: (t) => showSuccession(t),  showRouteDecision: (d, a) => showRouteDecision(d, a), showFork: (n) => showFork(n), finalChoice: () => finalChoice() }, // automated tests only
  };
})();

window.addEventListener('DOMContentLoaded', () => Game.start());
