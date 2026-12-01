// breweries.js — the brewery you run as. Each has three tiers:
//   • Passive  — always on during battles
//   • Ability  — once per turn, costs budget (like a Hearthstone hero power)
//   • Run perk — changes the map, rests, rewards or events
// Any deck can be used with any brewery.
//
// Where each hook lives:
//   passives  → battle.js resolvePlay, effects.js softenContamination
//   abilities → this file (useAbility / abilityPickTarget), ui.js renderActions
//   run perks → map.js (rest upgrade, offers, events), draft.js selectBrewery

const BREWERIES = [
  {
    id: 'lagerhaus', name: 'Lagerhaus', icon: '🍺', subtitle: 'Patience and consistency.',
    passive: 'Lagering gives +4 per budget instead of +3.',
    ability: { name: 'Cold Condition', cost: 1, desc: 'Choose a yeast on your cold side. It gains +3.' },
    perk:    'Rest-stop upgrades give +8 instead of +5.',
    unlocked: true,
  },
  {
    id: 'hophouse', name: 'Hop House', icon: '🌿', subtitle: 'Speed and card draw.',
    passive: 'Your first hop each turn gets +2.',
    ability: { name: 'Hop Scout', cost: 3, desc: 'Draw a card. If it is a hop, it costs 1 less this turn.' },
    perk:    'Card rewards show 1 extra option.',
    unlocked: true,
  },
  {
    id: 'wildcellar', name: 'Wild Cellar', icon: '🦠', subtitle: 'Risk for power.',
    passive: 'Contamination on your side is only −5.',
    ability: { name: 'Spontaneous', cost: 0, desc: 'Once per round: pay 5 Reputation to draw 2 cards.' },
    perk:    'Start with 80 max Reputation. Every event has an extra wild option of its own.',
    unlocked: true,
  },

  // ── Unlocked by playing ──
  {
    id: 'taproom', name: 'Taproom', icon: '🍻', subtitle: 'Money talks.',
    passive: 'Tap List: at judging, +3 for every different tag on your board beyond 12. The more chaotic the beer, the better.',
    ability: { name: 'Sell a Pint', cost: 1, desc: `Once per turn: gain 6 gold.` },
    perk:    'More shops on the map. Your first purchase in each shop (a card or a removal) is half price, and so is the first malt in a bulk deal.',
    unlock:  { text: 'Win a run.', test: p => p.wins >= 1 },
  },
  {
    id: 'stouthouse', name: 'Stout House', icon: '☕', subtitle: 'Darker is better.',
    passive: 'Your roast limit is 1 higher.',
    ability: { name: 'Roast It', cost: 1, desc: 'Gain 1 roast token. Your best roasty card gets +3.' },
    perk:    'Every card offer includes at least one roasty card.',
    unlock:  { text: 'Beat 5 bosses (across all runs).', test: p => p.bossesBeaten >= 5 },
  },
  {
    id: 'contract', name: 'Contract Brewer', icon: '🤝', subtitle: 'Borrow everything.',
    passive: 'Process cards cost 1 less.',
    ability: { name: 'Reverse-Engineer', cost: 2, desc: "Copy the rival's highest-scoring card on its board into your hand." },
    perk:    'More Collab Brew rooms, and collabs let you keep your card instead of trading it away.',
    unlock:  { text: 'Win runs with 2 different breweries.', test: p => Object.keys(p.winsBy).filter(k => p.winsBy[k] > 0).length >= 2 },
  },
  {
    id: 'garage', name: 'Garage Brewer', icon: '🏚', subtitle: 'Hard mode. Make it work.',
    passive: 'Scrounger: at least half of every shop and card offer shares one of your 3 most common tags.',
    ability: { name: 'Improvise', cost: 0, desc: 'Once per round: discard your hand and draw that many new cards.' },
    perk:    'Your deck is 15 random commons, you start with 2 random pieces of equipment, and 70 max Reputation.',
    unlock:  { text: 'Win 3 runs.', test: p => p.wins >= 3 },
  },
];

const GARAGE_REP = 70;
const ROAST_IT_BONUS = 3;
const STOUT_HOUSE_LIMIT = 1;

// Starting breweries are always open; the rest unlock from your profile (or playtest mode)
function isBreweryUnlocked(b) {
  if (b.unlocked) return true;
  if (typeof loadCollection === 'function' && loadCollection().unlockAll) return true;
  return !!(b.unlock && typeof loadProfile === 'function' && b.unlock.test(loadProfile()));
}

const WILD_START_REP   = 80;
const WILD_ABILITY_REP = 5;

// The brewery for this run (map-level perks)
function runBrewery() {
  return typeof draftState !== 'undefined' && draftState.brewery ? draftState.brewery.id : null;
}

// The brewery during a battle — only in map runs, not practice games
function activeBrewery() {
  if (typeof state === 'undefined' || !state || !state.currentNode) return null;
  return runBrewery();
}

// Same as activeBrewery, usable while a battle is being set up
function activeBreweryAt() { return activeBrewery(); }

function breweryDef() {
  return BREWERIES.find(b => b.id === activeBrewery()) || null;
}

// ── Brewery Ability ──

function abilityKey() { return `${state.round}:${state.turn}`; }

// Can the ability be used right now? Returns { ok, reason }
function abilityStatus() {
  const b = breweryDef();
  if (!b) return { ok: false, reason: '' };
  if (state.phase !== 'play' || !state.playerTurn)     return { ok: false, reason: 'Not your turn' };
  if (state.abilityUsed)                               return { ok: false, reason: 'Already used this turn' };
  if (playerMustPlayContamination())                   return { ok: false, reason: 'Pour the Contamination first' };
  if (pendingChoiceActive())                           return { ok: false, reason: 'Finish choosing for your card first' };
  if (b.ability.cost > state.budget - state.budgetUsed) return { ok: false, reason: 'Not enough budget' };
  if (b.id === 'lagerhaus' && !getLaneCards('cold', 'p').some(c => c.cat === 'yeast'))
    return { ok: false, reason: 'No yeast on your cold side' };
  if (b.id === 'hophouse' && !state.pDeck.length && !state.pDiscard.some(c => c.cat !== 'token'))
    return { ok: false, reason: 'Nothing left to draw' };
  if (b.id === 'wildcellar' && state.wildUsedRound)    return { ok: false, reason: 'Already used this round' };
  if (b.id === 'taproom' && (!state.currentNode || typeof mapState === 'undefined' || !mapState))
    return { ok: false, reason: 'Only during a run' };
  if (b.id === 'stouthouse' && isBurnt('p'))           return { ok: false, reason: 'Already Burnt' };
  if (b.id === 'contract' && !LANES.some(l => state.field[l].e.some(c => c.cat !== 'token')))
    return { ok: false, reason: 'Nothing on the rival board to copy' };
  if (b.id === 'garage' && state.garageUsedRound)      return { ok: false, reason: 'Already used this round' };
  if (b.id === 'garage' && !state.pHand.some(c => !isContamination(c))) return { ok: false, reason: 'No cards in hand' };
  if (b.id === 'wildcellar' && (typeof mapState === 'undefined' || !mapState || mapState.rep <= WILD_ABILITY_REP))
    return { ok: false, reason: 'Not enough Reputation' };
  return { ok: true, reason: '' };
}

const SELL_PINT_GOLD = 6;

// ── Taproom: Tap List ──
// A taproom does well with variety: at judging, +TAP_LIST_POINTS for every different tag on
// your board beyond the first TAP_LIST_FLOOR. Focused beers rarely pass the floor; chaotic ones do.
// (A budget bonus for deck variety was tested first, but chaotic decks run out of cards, not budget.)
const TAP_LIST_POINTS = 3;
const TAP_LIST_FLOOR  = 12;

function boardTagCount(who) {
  return new Set(LANES.flatMap(l => state.field[l][who].filter(c => c.cat !== 'token').flatMap(c => c.tags || []))).size;
}
function tapListPoints(who) {
  return who === 'p' && state.taproomActive ? Math.max(0, boardTagCount(who) - TAP_LIST_FLOOR) * TAP_LIST_POINTS : 0;
}

function finishAbility(b) {
  state.budgetUsed += b.ability.cost;
  state.abilityUsed = true;
  state.abilityTargeting = false;
  render();
}

function useAbility() {
  const b = breweryDef();
  if (!b) return;
  // Clicking again while choosing a target cancels
  if (state.abilityTargeting) { state.abilityTargeting = false; render(); return; }
  if (!abilityStatus().ok) return;
  selectedCard = null;

  switch (b.id) {
    case 'lagerhaus':
      // Needs a target: highlight your yeasts and wait for a click
      state.abilityTargeting = true;
      addLog('Cold Condition: click a yeast on your cold side.', 'player');
      render();
      return;

    case 'hophouse': {
      const before = state.pHand.length;
      drawForPlayer(1);
      const drawn = state.pHand.length > before ? state.pHand[state.pHand.length - 1] : null;
      if (drawn && drawn.cat === 'hop') {
        drawn._scoutKey = abilityKey();
        addLog(`Hop Scout: drew ${drawn.name}, it costs 1 less this turn!`, 'player');
      } else if (drawn) {
        addLog(`Hop Scout: drew ${drawn.name}.`, 'player');
      }
      checkContaminationInHand('p');
      finishAbility(b);
      return;
    }

    case 'taproom':
      mapState.gold += SELL_PINT_GOLD;
      state.pintsSold = (state.pintsSold || 0) + 1;
      addLog(`Sell a Pint: +${SELL_PINT_GOLD} gold (💰 ${mapState.gold}).`, 'player');
      finishAbility(b);
      return;

    case 'stouthouse': {
      // Darker is better: push your roast up a notch (risky!)
      addRoastToken('p', 1);
      const roasty = LANES.flatMap(l => state.field[l].p.filter(c => c.tags && c.tags.includes('roasty')).map(c => ({ c, l })));
      if (roasty.length) {
        const best = roasty.reduce((a, x) => effectivePoints(x.c, x.l, 'p') > effectivePoints(a.c, a.l, 'p') ? x : a);
        best.c.points += ROAST_IT_BONUS;
        addLog(`Roast It: +1 roast, ${best.c.name} +${ROAST_IT_BONUS}!`, 'player');
      } else addLog('Roast It: +1 roast.', 'player');
      finishAbility(b);
      return;
    }

    case 'contract': {
      const theirs = LANES.flatMap(l => state.field[l].e.filter(c => c.cat !== 'token').map(c => ({ c, l })));
      const best = theirs.reduce((a, x) => effectivePoints(x.c, x.l, 'e') > effectivePoints(a.c, a.l, 'e') ? x : a);
      const copy = { ...(getCardDef(best.c.id) || best.c) };
      state.pHand.push(copy);
      state.newCards = state.newCards || new Set();
      state.newCards.add(copy);
      addLog(`Reverse-Engineer: copied ${copy.name} into your hand.`, 'player');
      finishAbility(b);
      return;
    }

    case 'garage': {
      const keep = state.pHand.filter(isContamination);
      const toss = state.pHand.filter(c => !isContamination(c));
      state.pDiscard.push(...toss);
      state.pHand = keep;
      drawForPlayer(toss.length);
      state.garageUsedRound = true;
      addLog(`Improvise: tossed ${toss.length} card(s) and drew fresh.`, 'player');
      checkContaminationInHand('p');
      finishAbility(b);
      return;
    }

    case 'wildcellar':
      mapState.rep -= WILD_ABILITY_REP;
      state.wildUsedRound = true;
      addLog(`Spontaneous: −${WILD_ABILITY_REP} Reputation (⭐ ${mapState.rep}) to draw 2.`, 'warn');
      drawForPlayer(2);
      checkContaminationInHand('p');
      finishAbility(b);
      return;
  }
}

// Called when you click a highlighted card on your board
function abilityPickTarget(lane, idx) {
  const b = breweryDef();
  if (!b || !state.abilityTargeting) return;
  const card = state.field[lane].p[idx];
  if (b.id === 'lagerhaus' && card && lane === 'cold' && card.cat === 'yeast') {
    card.points += 3;
    addLog(`Cold Condition: ${card.name} +3!`, 'player');
    finishAbility(b);
  }
}

// Which of your board cards can be clicked as a target right now
function isAbilityTarget(c, lane) {
  if (!state.abilityTargeting) return false;
  const id = activeBrewery();
  return id === 'lagerhaus' && lane === 'cold' && c.cat === 'yeast';
}

// ── Brewery select screen ──

function breweryCardHtml(b) {
  return `
    <div class="brewery-card ${isBreweryUnlocked(b) ? '' : 'locked'}" onclick="${isBreweryUnlocked(b) ? `selectBrewery('${b.id}')` : 'void(0)'}">
      <div class="brewery-icon">${b.icon}</div>
      <div class="brewery-name">${b.name}</div>
      <div class="brewery-sub">${b.subtitle}</div>
      ${isBreweryUnlocked(b) ? `
        <div class="brewery-tier"><span>PASSIVE</span>${b.passive}</div>
        <div class="brewery-tier"><span>ABILITY · ${b.ability.name} · ${b.ability.cost ? `costs ${b.ability.cost} budget` : 'free'}</span>${b.ability.desc}</div>
        <div class="brewery-tier"><span>RUN PERK</span>${b.perk}</div>
        ${bmPickerHtml(b)}`
      : `<div class="brewery-bonus">🔒 LOCKED</div><div class="brewery-tier"><span>TO UNLOCK</span>${b.unlock ? b.unlock.text : ''}</div>`}
    </div>`;
}
