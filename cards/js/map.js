// map.js — map generation, rendering, and navigation

const ACT_NAMES = ['The Mash', 'Fermentation', 'Conditioning'];

// ── Map shape (Slay the Spire style) ──
// Each act is a grid MAP_COLS wide and MAP_FLOORS tall, plus a boss floor.
// MAP_PATHS random paths are walked from the first floor to the last; wherever
// they overlap they merge, wherever they separate you get a fork.
const MAP_FLOORS = 10;
const MAP_COLS   = 7;
const MAP_PATHS  = 6;
const MAP_EXTRA_FORK = 0.6;    // chance a node gets an extra diagonal fork

// Weighted odds for floors that aren't fixed (see assignNodeTypes for the rules)
const NODE_WEIGHTS = {
  battle: 40, event: 14, draft: 10, festival: 9, rest: 8, shop: 10,
  barrel: 3, collab: 3, lab: 3, taproom: 3, contract: 3, disaster: 5,
};
// These shouldn't follow themselves on a path
const NO_REPEAT = ['rest', 'shop', 'festival'];

const NODE_ICONS = {
  battle: '⚔',
  draft:  '🃏',
  shop:   '🛒',
  event:  '❔',
  rest:     '🛌',
  boss:     '💀',
  festival: '🎪',
  barrel:   '🛢',
  collab:   '🤝',
  lab:      '🔬',
  taproom:  '🍺',
  contract: '📜',
  disaster: '🔧',
};

const NODE_NAMES = {
  battle:'Rival Brewery', draft:'Draft', shop:'Shop', event:'Event', rest:'Rest Stop', boss:'Act Boss',
  festival:'Beer Festival (elite)', barrel:'Barrel Room', collab:'Collab Brew', lab:'Quality Lab',
  taproom:'Taproom Night', contract:'Supplier Contract', disaster:'Brew Day Disaster',
};

const NODE_COLORS = {
  battle: '#c0392b',
  draft:  '#2980b9',
  shop:   '#f39c12',
  event:  '#8e44ad',
  rest:     '#27ae60',
  boss:     '#e74c3c',
  festival: '#e67e22',
  barrel:   '#a1887f',
  collab:   '#16a085',
  lab:      '#4fc3f7',
  taproom:  '#d4af37',
  contract: '#95a5a6',
  disaster: '#ff7043',
};

// ── Run state additions ──
let mapState = {
  act:         0,       // 0,1,2
  currentNode: null,    // { layer, index }
  nodes:       [],      // 3D array [act][layer][index]
  gold:        100,
  visited:     {},      // key: "act-layer-index"
  edges:       [],      // [{from, to}] connections
};

// ── Map generation ──

function generateMap() {
  mapState.nodes = [];
  mapState.edges = [];
  for (let act = 0; act < 3; act++) generateAct(act);
}

function generateAct(act) {
  // 1. Walk random paths across the grid
  const cells = new Set();            // "floor:col" that have a node
  const links = new Set();            // "floor:col>col2" edges between floors
  let firstStart = -1;
  for (let p = 0; p < MAP_PATHS; p++) {
    let col = Math.floor(Math.random() * MAP_COLS);
    // The first two paths start apart, so there's always a real first choice
    if (p === 1) while (col === firstStart) col = Math.floor(Math.random() * MAP_COLS);
    if (p === 0) firstStart = col;
    cells.add(`0:${col}`);
    for (let f = 0; f < MAP_FLOORS - 1; f++) {
      const steps = shuffle([-1, 0, 1]).filter(d => col + d >= 0 && col + d < MAP_COLS);
      // Never cross an existing diagonal edge
      const step = steps.find(d => d === 0 || !links.has(`${f}:${col + d}>${col}`)) ?? 0;
      links.add(`${f}:${col}>${col + step}`);
      col += step;
      cells.add(`${f + 1}:${col}`);
    }
  }

  // 2. Build node objects floor by floor (sorted left to right)
  const actNodes = [];
  for (let f = 0; f < MAP_FLOORS; f++) {
    const cols = [...cells].filter(k => +k.split(':')[0] === f).map(k => +k.split(':')[1]).sort((x, y) => x - y);
    actNodes.push(cols.map((col, idx) => ({
      act, layer: f, index: idx, col, type: null,
      id: `${act}-${f}-${idx}`,
      accessible: f === 0 && act === mapState.act,
    })));
  }
  const at = (f, col) => actNodes[f].find(n => n.col === col);

  // Extra forks: sometimes link a node to a neighbouring node on the next floor too,
  // as long as the new line doesn't cross an existing one
  for (let f = 0; f < MAP_FLOORS - 1; f++) {
    for (const node of actNodes[f]) {
      if (Math.random() >= MAP_EXTRA_FORK) continue;
      for (const d of shuffle([-1, 1])) {
        const c2 = node.col + d;
        if (!at(f + 1, c2) || links.has(`${f}:${node.col}>${c2}`)) continue;
        if (links.has(`${f}:${c2}>${node.col}`)) continue;                 // would cross
        links.add(`${f}:${node.col}>${c2}`);
        break;
      }
    }
  }
  links.forEach(k => {
    const [f, rest] = k.split(':');
    const [c1, c2] = rest.split('>').map(Number);
    mapState.edges.push({ from: at(+f, c1).id, to: at(+f + 1, c2).id });
  });

  // 3. Boss floor: one node, every last-floor node leads to it
  const boss = { act, layer: MAP_FLOORS, index: 0, col: (MAP_COLS - 1) / 2, type: 'boss', id: `${act}-${MAP_FLOORS}-0` };
  actNodes.push([boss]);
  actNodes[MAP_FLOORS - 1].forEach(n => mapState.edges.push({ from: n.id, to: boss.id }));

  mapState.nodes.push(actNodes);
  assignNodeTypes(act, actNodes);
  actNodes.flat().forEach(n => { n.rival = assignRival(n); n.rivalSize = rivalSizeFor(n); n.rule = assignRule(n); n.goal = assignGoal(n); });
}

function parentsOf(node) {
  return mapState.edges.filter(e => e.to === node.id).map(e => findNodeById(e.from)).filter(Boolean);
}
function childrenOf(node) {
  return mapState.edges.filter(e => e.from === node.id).map(e => findNodeById(e.to)).filter(Boolean);
}

// Room rules, modeled on Slay the Spire:
//   • floor 1 is always a fight, the floor before the boss is always a rest stop
//   • no festivals (elites) or rests on the first 3 floors, no shops on the first 2
//   • rests, shops and festivals never follow themselves on a path
//   • nodes that share a parent are different types, so forks are real choices
function assignNodeTypes(act, actNodes) {
  for (let f = 0; f < MAP_FLOORS; f++) {
    for (const node of actNodes[f]) {
      if (f === 0)              { node.type = 'battle'; continue; }
      if (f === MAP_FLOORS - 1) { node.type = 'rest';   continue; }
      const banned = new Set();
      if (f < 3) { banned.add('festival'); banned.add('rest'); }
      if (f < 2) { banned.add('shop'); banned.add('disaster'); }
      if (f === MAP_FLOORS - 2) banned.add('rest');            // a rest row is coming
      const parents = parentsOf(node);
      parents.forEach(p => { if (NO_REPEAT.includes(p.type)) banned.add(p.type); });
      // Siblings: other children of my parents that already have a type
      parents.forEach(p => childrenOf(p).forEach(c => { if (c !== node && c.type) banned.add(c.type); }));
      node.type = weightedPick(nodeWeights(), banned);
    }
  }
}

// Brewery run perks that change the map
function nodeWeights() {
  const w = { ...NODE_WEIGHTS };
  if (runBrewery() === 'taproom')  w.shop   = Math.round(w.shop * 1.6);
  if (bm(7)) w.rest = BM_REST_WEIGHT;                                   // Brewmaster 7: Short Season
  if (runBrewery() === 'contract') w.collab = 8;
  return typeof modNodeWeights === 'function' ? modNodeWeights(w) : w;
}

function weightedPick(weights, banned) {
  const opts = Object.entries(weights).filter(([t]) => !banned.has(t));
  if (!opts.length) return 'battle';
  let r = Math.random() * opts.reduce((s, [, w]) => s + w, 0);
  for (const [t, w] of opts) { r -= w; if (r <= 0) return t; }
  return opts[opts.length - 1][0];
}

function getBossNode(act) {
  const floors = mapState.nodes[act];
  return floors ? floors[floors.length - 1][0] : null;
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function getNode(act, layer, index) {
  return mapState.nodes[act]?.[layer]?.[index];
}

function isVisited(node) {
  return !!mapState.visited[node.id];
}

function isAccessible(node) {
  // First layer of current act is always accessible
  if (node.layer === 0 && node.act === mapState.act) return true;
  // Must be reachable via a forward edge from a visited node
  return mapState.edges.some(e =>
    e.to === node.id &&
    mapState.visited[e.from]
  );
}

function canVisit(node) {
  // Can only visit if accessible and not already visited
  // Also enforce forward-only: layer must be > current node's layer
  if (isVisited(node)) return false;
  if (!isAccessible(node)) return false;
  // Enforce forward movement — can't go to a lower or equal layer
  if (mapState.currentNode && node.layer <= mapState.currentNode.layer) return false;
  return true;
}

function markVisited(node) {
  mapState.visited[node.id] = true;
  mapState.currentNode = node;
}

// ── Map Screen ──

function showMapScreen() {
  setScreen('map-screen');
  mapState.barrelBroker = false;
  mapState.barrelCulture = false;
  saveRun({ screen: 'map' });
  setTimeout(() => renderMap(), 50);
}

function renderMap() {
  const act      = mapState.act;
  const actNodes = mapState.nodes[act];
  const el       = document.getElementById('map-container');
  if (!el || !actNodes) return;

  document.getElementById('map-gold').textContent      = `💰 ${mapState.gold}`;
  const bossNode = actNodes[actNodes.length - 1][0];
  const boss     = bossNode && getRivalDef(bossNode.rival);
  document.getElementById('map-act-name').textContent  = ACT_NAMES[act].toUpperCase();
  const subEl = document.getElementById('map-act-sub');
  if (subEl) subEl.textContent = `Act ${act + 1} of ${ACT_NAMES.length}${boss ? ` · boss: ${boss.name}` : ''}`;
  document.getElementById('map-deck-count').textContent= `🃏 ${draftState.deck.length}`;
  document.getElementById('map-deck-count').title = `${draftState.deck.length} cards in your deck`;
  const repEl = document.getElementById('map-rep');
  if (repEl) {
    repEl.textContent = `⭐ ${mapState.rep}/${mapState.maxRep}`;
    repEl.classList.toggle('low', mapState.rep <= mapState.maxRep * 0.3);
    repEl.title = 'Reputation. Lose a battle and it drops; hit 0 and the run is over.';
  }
  const extras = [];
  if (mapState.barrel && mapState.barrel.length) extras.push(`🛢 ${mapState.barrel.length} aging`);
  if (mapState.contract) extras.push(`📜 ${mapState.contract} contract`);
  const extraEl = document.getElementById('map-extras');
  const bDef = BREWERIES.find(b => b.id === runBrewery());
  const bIcon = bDef ? `<span class="relic-icon" title="${bDef.name} | Passive: ${bDef.passive} | Ability: ${bDef.ability.name}: ${bDef.ability.desc} | Perk: ${bDef.perk}">${bDef.icon}</span>` : '';
  if (extraEl) {
    extraEl.innerHTML = bIcon + ' ' + bmBadgeHtml() + ' ' + (typeof modsBadgeHtml === 'function' ? modsBadgeHtml() : '') + ' ' + extras.join(' ') + ' ' + relicIconsHtml();
    extraEl.style.display = extraEl.textContent.trim() || extraEl.querySelector('span') ? '' : 'none';
  }
  const noticeEl = document.getElementById('map-notice');
  if (noticeEl) { noticeEl.textContent = mapState.notice || ''; mapState.notice = ''; }

  const W      = Math.min(Math.max((el.clientWidth || 0) - 20, 320), 700);
  const layers = actNodes.length;
  const layerH = 72;
  const H      = layers * layerH + 70;
  const pos    = n => ({ x: nodeX(n, W), y: nodeY(n.layer, H, layers) });
  const choices = new Set(actNodes.flat().filter(canVisit).map(n => n.id));
  const reach   = reachableFrom(choices);

  let svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" style="display:block;margin:0 auto;">`;

  // Edges: your path solid purple, the ways you can go next bright gold, the rest faint
  mapState.edges.forEach(edge => {
    const from = findNodeById(edge.from), to = findNodeById(edge.to);
    if (!from || !to || from.act !== act) return;
    const a = pos(from), b = pos(to);
    const walked = mapState.visited[edge.from] && mapState.visited[edge.to];
    const next   = choices.has(edge.to) && !!mapState.currentNode && mapState.currentNode.id === edge.from;
    const ahead  = reach.has(edge.from) && reach.has(edge.to);
    const stroke = walked ? '#e1ae81' : next ? '#ffd700' : '#8a6748';
    svg += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${stroke}"
      stroke-width="${walked || next ? 2.5 : 1.2}" stroke-dasharray="${walked || next ? 'none' : '3,4'}"
      opacity="${walked || next ? 0.95 : ahead ? 0.7 : 0.22}"/>`;
  });

  // Nodes: your path (gold) and your next choices (full color) stand out.
  // Rooms you can still reach get a faint tint of their type; rooms you can't reach any more go grey.
  actNodes.flat().forEach(node => {
    const { x, y } = pos(node);
    const visited  = isVisited(node);
    const canClick = choices.has(node.id);
    const color    = NODE_COLORS[node.type] || '#555';
    const icon     = NODE_ICONS[node.type]  || '?';
    const isBoss   = node.type === 'boss';
    const r        = isBoss ? 26 : 17;
    const isHere   = mapState.currentNode && mapState.currentNode.id === node.id;
    const state    = visited ? 'path' : canClick ? 'next' : reach.has(node.id) ? 'ahead' : 'gone';
    const look = {
      path:  { fill: color + '30', stroke: '#ffd700', sw: 2.5, icon: '#ffd700', op: 1 },
      next:  { fill: color + '50', stroke: color,     sw: 2.5, icon: color,     op: 1 },
      ahead: { fill: color + '1c', stroke: color + '70', sw: 1.5, icon: color, op: 0.75 },
      gone:  { fill: '#31251a',    stroke: '#5a4533', sw: 1.2, icon: '#777',    op: 0.4 },
    }[state];

    svg += `<g transform="translate(${x},${y})" class="map-node map-node-${state}" ${isHere || (canClick && !mapState.currentNode) ? 'data-focus="1"' : ''}
      ${canClick ? `onclick="clickMapNode('${node.id}')" style="cursor:pointer"` : ''}>
      <title>${nodeTooltip(node)}</title>
      ${canClick ? `<circle r="${r + 5}" fill="none" stroke="${color}" stroke-width="1.5" class="map-node-pulse"/>` : ''}
      <g opacity="${look.op}" ${state === 'gone' ? 'class="map-node-grey"' : ''}>
        <circle r="${r}" fill="${look.fill}" stroke="${look.stroke}" stroke-width="${look.sw}"/>
        <text text-anchor="middle" dominant-baseline="central" font-size="${isBoss ? 20 : 15}" fill="${look.icon}">${icon}</text>
      </g>
      ${isBoss
        ? `<text text-anchor="middle" y="${r + 14}" font-size="15" fill="#e74c3c" class="map-label">${(getRivalDef(node.rival) || {}).short || ''}</text>`
        : ''}
      ${mapNodeBadges(node, r, canClick, x, W)}
    </g>`;
  });

  svg += '</svg>';

  const LEGEND_ORDER = ['battle', 'festival', 'event', 'draft', 'shop', 'rest', 'lab', 'barrel', 'collab', 'taproom', 'contract', 'disaster', 'boss'];
  // Legend: every stop type, always in the same order; ones that aren't on this act's map are dimmed
  const here = new Set(actNodes.flat().filter(Boolean).map(n => n.type));
  const legend = `<div class="map-legend">${LEGEND_ORDER.map(t => here.has(t)
    ? `<span style="color:${NODE_COLORS[t]}">${NODE_ICONS[t]} ${NODE_NAMES[t]}</span>`
    : `<span class="legend-absent" style="color:${NODE_COLORS[t]}" title="Not on this act's map">${NODE_ICONS[t]} ${NODE_NAMES[t]}</span>`).join('')}</div>`;

  el.innerHTML = legend + mapUpcomingHtml(actNodes.flat().filter(n => choices.has(n.id))) + svg;

  // Keep where you are (or your first choice) in view
  const focus = el.querySelector ? el.querySelector('[data-focus]') : null;
  if (focus && focus.scrollIntoView) focus.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

// Spells out the rules and challenges on the stops you can pick next (works without hover on phones)
function mapUpcomingHtml(nextNodes) {
  const lines = [], seen = new Set();
  nextNodes.forEach(n => {
    const rule = n.rule && COMP_RULES[n.rule];
    if (rule && !seen.has('r' + n.rule)) { seen.add('r' + n.rule); lines.push(`<span class="up-rule">${rule.icon} <b>${rule.name}</b>: ${rule.desc}</span>`); }
    const goal = n.goal && typeof JUDGE_GOALS !== 'undefined' && JUDGE_GOALS[n.goal];
    if (goal && !seen.has('g' + n.goal)) { seen.add('g' + n.goal); lines.push(`<span class="up-goal">🎯 <b>Judge's Challenge, ${goal.name}</b>: ${goal.desc} Bonus reward if you do.</span>`); }
  });
  return lines.length ? `<div class="map-upcoming"><div class="up-head">ON YOUR NEXT STOPS</div>${lines.join('')}</div>` : '';
}

// Little markers for a battle's Competition Rule and Judge's Challenge
function mapNodeBadges(node, r, canClick, x = 0, W = 0) {
  const marks = [];
  if (node.rule && COMP_RULES[node.rule]) marks.push({ icon: COMP_RULES[node.rule].icon, label: COMP_RULES[node.rule].short, color: '#81d4fa' });
  if (node.goal && typeof JUDGE_GOALS !== 'undefined' && JUDGE_GOALS[node.goal]) marks.push({ icon: '🎯', label: 'Challenge', color: '#ffd700' });
  if (!marks.length) return '';
  const tip = [node.rule && COMP_RULES[node.rule] ? `${COMP_RULES[node.rule].name}: ${COMP_RULES[node.rule].desc}` : '',
               node.goal && typeof JUDGE_GOALS !== 'undefined' && JUDGE_GOALS[node.goal] ? `Judge's Challenge, ${JUDGE_GOALS[node.goal].name}: ${JUDGE_GOALS[node.goal].desc}` : ''].filter(Boolean).join('\n');
  let out = `<title>${tip.replace(/</g, '&lt;')}</title>`;
  marks.forEach((m, i) => {
    const bx = r - i * 19, by = -r + 1;
    out += `<circle cx="${bx}" cy="${by}" r="9.5" fill="#1f150d" stroke="${m.color}" stroke-width="1.5"/>
      <text x="${bx}" y="${by}" text-anchor="middle" dominant-baseline="central" font-size="11">${m.icon}</text>`;
  });
  // Under nodes you can pick next, spell the rule out so you can plan your route
  // (phones skip this: nodes sit close together there, and the panel above the map explains them)
  if (canClick && !(typeof phoneUI === 'function' && phoneUI())) {
    // Near the map's edges, anchor the label inward so it isn't clipped
    const anchor = W && x < 60 ? 'start' : W && x > W - 60 ? 'end' : 'middle';
    const dx = anchor === 'start' ? -r : anchor === 'end' ? r : 0;
    // One line per mark (a rule and a challenge stack), each in its own colour
    marks.forEach((m, i) => {
      out += `<text text-anchor="${anchor}" x="${dx}" y="${r + 13 + i * 13}" font-size="${marks.length > 1 ? 12 : 14}" fill="${m.color}" class="map-label">${i ? '+ ' : ''}${m.label}</text>`;
    });
  }
  return out;
}

// Every room you could still get to from your next choices (following the paths forward)
function reachableFrom(startIds) {
  const seen = new Set(startIds), queue = [...startIds];
  while (queue.length) {
    const id = queue.shift();
    mapState.edges.forEach(e => { if (e.from === id && !seen.has(e.to)) { seen.add(e.to); queue.push(e.to); } });
  }
  return seen;
}

function nodeTooltip(node) {
  const base = NODE_NAMES[node.type] || node.type;
  if (node.type === 'disaster') return `${base}: no rival, but something breaks every turn. Fix things with budget or gold. Score for reward tiers.`;
  const r = node.rival && getRivalDef(node.rival);
  if (!r) return base;
  const trait = r.traitName ? ` | ${r.traitName}: ${r.traitDesc}` : '';
  const rule  = node.rule && COMP_RULES[node.rule] ? ` | RULE: ${COMP_RULES[node.rule].name}. ${COMP_RULES[node.rule].desc}` : '';
  const goal  = node.goal && JUDGE_GOALS[node.goal] ? ` | CHALLENGE: ${JUDGE_GOALS[node.goal].name}. ${JUDGE_GOALS[node.goal].desc}` : '';
  return `${base}: ${r.name} (${r.style}, ${node.rivalSize} cards)${trait}${rule}${goal}`;
}

// Horizontal position comes from the node's grid column, with a small fixed
// wobble so the map looks hand-drawn rather than ruled.
function nodeX(node, W) {
  const padding = 40;
  const floor = mapState.nodes[node.act][node.layer];
  const col = node.col !== undefined ? node.col
            : floor.length > 1 ? node.index / (floor.length - 1) * (MAP_COLS - 1)
            : (MAP_COLS - 1) / 2;                           // older saves without columns
  const wobble = node.type === 'boss' ? 0 : ((node.layer * 7 + Math.round(col) * 13) % 9) - 4;
  return padding + (col / (MAP_COLS - 1)) * (W - padding * 2) + wobble;
}

function nodeY(layer, H, totalLayers) {
  const top = 34, bottom = 58;   // extra room at the bottom for the boss's name
  return top + (layer / (totalLayers - 1)) * (H - top - bottom);
}

function clickMapNode(nodeId) {
  const [act, layer, index] = nodeId.split('-').map(Number);
  const node = getNode(act, layer, index);
  if (!node || !canVisit(node)) return;
  markVisited(node);
  mapState.nodeCount = (mapState.nodeCount || 0) + 1;
  checkBarrel();
  saveRun({ screen: 'node', nodeId: node.id });   // a refresh re-enters this node
  handleNode(node);
}

// ── Node handlers ──

function handleNode(node) {
  switch (node.type) {
    case 'battle':
    case 'boss':
    case 'festival':
      startMapBattle(node);
      break;
    case 'barrel':   showBarrelRoom(); break;
    case 'collab':   showCollab();     break;
    case 'lab':      showLab();        break;
    case 'taproom':  showTaproom();    break;
    case 'contract': showContract();   break;
    case 'disaster': startDisaster(node); break;
    case 'draft':
      showMapDraft(node);
      break;
    case 'shop':
      showMapShop(node);
      break;
    case 'event':
      showMapEvent(node);
      break;
    case 'rest':
      showMapRest(node);
      break;
  }
}

// ── Battle node ──

// Contamination owed from Wild Cellar event gambles joins this battle only
function wildPendingContam() {
  const n = mapState.pendingContam || 0;
  for (let k = 0; k < n; k++) shuffleIntoRemainingDeck('p', 'contamination');
  if (n) addLog(`🦠 ${n} Contamination crept in from your cellar.`, 'warn');
  mapState.pendingContam = 0;
}

function startMapBattle(node) {
  // Build rival deck scaled to node.rivalSize
  const rivalDeck = buildRivalDeck(node.rival, node.rivalSize, node.act, node.type === 'boss');
  const rival     = getRivalDef(node.rival);

  setScreen('game-screen');
  // Festival rivals are crowd favorites; Old Town Brewpub has its regulars
  let rivalBonus = 0, rivalBonusName = '';
  if (node.type === 'festival')            { rivalBonus = 10; rivalBonusName = 'Crowd Favorite'; }
  if (rival && rival.trait === 'regulars') { rivalBonus = 15; rivalBonusName = 'The Regulars'; }
  // Contract Brewing Deal: rivals know you're stretched thin
  if (hasRelicNow('contractdeal')) { rivalBonus += CONTRACT_RIVAL_BONUS; rivalBonusName = rivalBonusName || 'Contract Rumors'; }
  // Brewmaster 1 (Tough Crowd) and 8 (Headliners)
  if (bm(1)) { rivalBonus += BM_RIVAL_BONUS; rivalBonusName = rivalBonusName || 'Tough Crowd'; }
  if (bm(4)) { rivalBonus += BM_RIVAL_MORE; rivalBonusName = rivalBonusName || 'Sharp Rivals'; }
  if (bm(8) && node.type === 'boss') { rivalBonus += BM_BOSS_BONUS; rivalBonusName = rivalBonusName || 'Headliner'; }
  const gauntlet = typeof modBossBonus === 'function' ? modBossBonus(node) : 0;   // Gauntlet final bosses
  if (gauntlet) { rivalBonus += gauntlet; rivalBonusName = rivalBonusName || 'Gauntlet'; }
  initGame({ rivalDeck, node, rival, rivalBonus, rivalBonusName });
  wildPendingContam();
  if (typeof lateHopsStart === 'function') lateHopsStart();
}

function initGameWithRival(rivalDeck, node) {
  initGame({ rivalDeck, node });
}

// ── Draft node ──

function showMapDraft(node) {
  setScreen('map-draft-screen');
  mapDraftState.node    = node;
  mapDraftState.offer   = generateMapOffer();
  renderMapDraft();
}

let mapDraftState = { node: null, offer: [] };

// How often each rarity shows up in card offers
const RARITY_WEIGHTS = {
  normal:   { common: 65, uncommon: 30, rare: 5 },     // battle rewards and draft rooms
  festival: { common: 0,  uncommon: 60, rare: 40 },    // Beer Festival prizes
};
const RARITY_PRICE = { common: 30, uncommon: 60, rare: 100 };
const SHOP_NEW_CARD_CHANCE = 0.9;    // chance each shop slot shows a card you don't own yet (if any are left)

// Builds a card offer: each slot rolls a rarity, then a random card of that rarity
function generateMapOffer(kind = 'normal') {
  // A supplier contract focuses the next offer on one category, with 4 picks
  const contract = mapState.contract;
  // Hop House run perk: one extra option on every card offer
  const size = (contract ? 4 : 3) + (runBrewery() === 'hophouse' ? 1 : 0) - (bm(2) ? BM_OFFER_LESS : 0)   // Brewmaster 2
             + (typeof modOfferExtra === 'function' ? modOfferExtra() : 0);   // Bumper Crop, Homebrew Only
  mapState.contract = null;
  const pool = CARD_POOL.filter(c => c.rarity !== 'legendary' &&
    copiesInDeck(c.id) < MAX_COPIES && c.cat !== 'token' && (!contract || c.cat === contract));
  const offer = [];
  while (offer.length < size) {
    const left = pool.filter(c => !offer.some(o => o.id === c.id));
    if (!left.length) break;
    const rarity = rollRarity(RARITY_WEIGHTS[kind], left);
    const options = left.filter(c => c.rarity === rarity);
    offer.push({ ...options[Math.floor(Math.random() * options.length)] });
  }
  offer.splice(0, offer.length, ...scroungeLean(offer, pool));
  if (typeof modStyleLean === 'function') offer.splice(0, offer.length, ...modStyleLean(offer, pool));   // Single Style
  // Stout House run perk: always at least one roasty card on offer
  if (runBrewery() === 'stouthouse' && offer.length && !offer.some(c => c.tags && c.tags.includes('roasty'))) {
    const roasty = pool.filter(c => c.tags && c.tags.includes('roasty') && !offer.some(o => o.id === c.id));
    if (roasty.length) offer[offer.length - 1] = { ...roasty[Math.floor(Math.random() * roasty.length)] };
  }
  return offer;
}

// Garage Brewer passive (Scrounger): at least half of every shop and card offer shares
// one of your deck's 3 most common tags, so a pile of random commons can grow into a style
const SCROUNGE_TAGS = 3;
function deckTopTags(n = SCROUNGE_TAGS) {
  const cnt = {};
  (draftState.deck || []).forEach(c => (c.tags || []).forEach(t => cnt[t] = (cnt[t] || 0) + 1));
  return Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
}
function scroungeLean(list, pool) {
  if (runBrewery() !== 'garage' || !list.length) return list;
  const top = deckTopTags();
  const fits = c => (c.tags || []).some(t => top.includes(t));
  const out = [...list];
  const need = Math.ceil(out.length / 2);
  for (let i = out.length - 1; i >= 0 && out.filter(fits).length < need; i--) {
    if (fits(out[i])) continue;
    // Swap in a fitting card of the same rarity if there is one, else any fitting card
    const spare = pool.filter(c => fits(c) && !out.some(o => o.id === c.id));
    const pick = spare.find(c => c.rarity === out[i].rarity) || spare[0];
    if (pick) out[i] = { ...pick };
  }
  return out;
}

// Picks a rarity by weight, skipping rarities with no cards left
function rollRarity(weights, cards) {
  const avail = Object.entries(weights).filter(([r, w]) => w > 0 && cards.some(c => c.rarity === r));
  if (!avail.length) return cards[0].rarity;
  let roll = Math.random() * avail.reduce((s, [, w]) => s + w, 0);
  for (const [r, w] of avail) { roll -= w; if (roll <= 0) return r; }
  return avail[avail.length - 1][0];
}

// Festival prize: premium (cost 3+) cards
// Festival prize: mostly uncommons and rares
function generateRareOffer() {
  return generateMapOffer('festival');
}

function pickMapCard(idx) {
  const card = mapDraftState.offer[idx];
  if (!card) return;
  if (draftState.deck.length >= MAX_DECK_SIZE) {
    document.getElementById('map-draft-msg').textContent = `Deck is full (${MAX_DECK_SIZE}/${MAX_DECK_SIZE})!`;
    return;
  }
  draftState.deck.push({ ...card });
  showMapScreen();
}

function skipMapDraft() {
  showMapScreen();
}

function renderMapDraft() {
  const el = document.getElementById('map-draft-offer');
  el.innerHTML = mapDraftState.offer.map((c, i) => {
    const pts  = c.points >= 0 ? `+${c.points}` : `${c.points}`;
    const lane = c.lane === 'both' ? 'HOT/COLD' : c.lane === 'hot' ? 'HOT SIDE' : 'COLD SIDE';
    return `<div class="card cat-${c.cat}" onclick="pickMapCard(${i})" style="width:130px;">
      <div class="card-cost-gem">${c.cost}</div>
      <div class="card-pts-gem">${pts}</div>
      ${cardArtHtml(c)}
      ${rarityBar(c)}<div class="card-name-banner">${c.name}</div>
      <div class="card-tags-row">${tagHtml(c.tags)}</div>
      <div class="card-effect-text"><span>${richDesc(c.desc)}</span></div>
      <div class="card-restrict">${lane}${rarityLabel(c)}</div>
    </div>`;
  }).join('');
  document.getElementById('map-draft-count').textContent =
    `🃏 ${draftState.deck.length}/${MAX_DECK_SIZE}`;
}

// ── Shop node ──

function showMapShop(node) {
  setScreen('map-shop-screen');
  const um = document.getElementById('shop-unlock-msg');
  if (um) um.textContent = '';
  shopInventory   = generateShopInventory();
  shopRemovalUsed = false;
  shopHalfUsed    = false;
  shopRemoving    = false;
  renderMapShop();
}

// Shop stock: 3 commons, 2 uncommons, 1 rare (topped up from any rarity if one runs out)
function generateShopInventory() {
  const pool = shuffle(CARD_POOL.filter(c => c.cat !== 'token' && c.rarity !== 'legendary' && copiesInDeck(c.id) < MAX_COPIES));
  // Cards you haven't unlocked yet are favoured, so shops keep offering something new to collect
  const pickN = (r, n) => {
    const ofRarity = pool.filter(c => c.rarity === r);
    const picks = [];
    for (let k = 0; k < n; k++) {
      const left   = ofRarity.filter(c => !picks.includes(c));
      const fresh  = left.filter(c => !isOwned(c.id));
      const source = fresh.length && Math.random() < SHOP_NEW_CARD_CHANCE ? fresh : left;
      if (source.length) picks.push(source[0]);
    }
    return picks;
  };
  let stock = [...pickN('common', 3), ...pickN('uncommon', 2), ...pickN('rare', 1)];
  for (const c of pool) { if (stock.length >= 6) break; if (!stock.includes(c)) stock.push(c); }
  stock = scroungeLean(stock, pool);
  if (typeof modStyleLean === 'function') stock = modStyleLean(stock, pool);   // Single Style
  return stock.map(c => ({ ...c, price: getCardPrice(c) }));
}

// Price by rarity, nudged up a little for pricier cards
function getCardPrice(c) {
  const base = RARITY_PRICE[c.rarity] || RARITY_PRICE.common;
  return base + 5 * Math.max(0, c.cost - 2);
}

let shopInventory   = [];
let shopRemovalUsed = false;   // one cleanout per shop visit
let shopRemoving    = false;   // is the removal picker open?

function getRemovalPrice() {
  const p = 50 + 25 * (mapState.removals || 0);
  let base = bm(3) ? Math.ceil(p * BM_SHOP_MULT) : p;   // Brewmaster 3
  if (typeof modShopPrice === 'function') base = modShopPrice(base);   // Bumper Crop
  return taproomHalf(base);
}
// Taproom run perk: the first purchase in each shop (a card or a removal) is half price
function taproomHalf(price) { return runBrewery() === 'taproom' && !shopHalfUsed ? Math.ceil(price / 2) : price; }

function renderMapShop() {
  document.getElementById('shop-gold').textContent = `💰 ${mapState.gold}`;
  const dc = document.getElementById('shop-deck-count');
  if (dc) { dc.textContent = `🃏 ${draftState.deck.length}`; dc.title = `${draftState.deck.length} cards in your deck`; }
  renderShopRemoval();
  const el = document.getElementById('map-shop-items');
  el.innerHTML = shopInventory.map((c, i) => {
    const canAfford = mapState.gold >= shopPrice(c);
    const full      = draftState.deck.length >= MAX_DECK_SIZE;
    const maxed     = copiesInDeck(c.id) >= MAX_COPIES;
    const disabled  = !canAfford || full || maxed;
    const pts       = c.points >= 0 ? `+${c.points}` : `${c.points}`;
    const lane      = c.lane === 'both' ? 'HOT/COLD' : c.lane === 'hot' ? 'HOT SIDE' : 'COLD SIDE';
    return `<div class="card cat-${c.cat} ${disabled ? 'card-disabled' : ''}"
      onclick="${disabled ? 'void(0)' : `buyCard(${i})`}"
      style="width:110px;position:relative;">
      <div class="card-cost-gem">${c.cost}</div>
      <div class="card-pts-gem">${pts}</div>
      ${cardArtHtml(c)}
      ${rarityBar(c)}<div class="card-name-banner">${c.name}</div>
      <div class="card-tags-row">${tagHtml(c.tags)}</div>
      <div class="card-effect-text"><span>${richDesc(c.desc)}</span></div>
      <div class="card-restrict">${lane}${rarityLabel(c)}</div>
      <div class="shop-price ${canAfford ? '' : 'cant-afford'}">💰 ${shopPrice(c) < c.price ? `<s style="opacity:0.5">${c.price}</s> ${shopPrice(c)}` : shopPrice(c)}</div>
      ${isOwned(c.id) ? '' : '<div class="unlock-badge">🔓 UNLOCKS FOREVER</div>'}
    </div>`;
  }).join('');
}

// Taproom run perk: the first purchase in each shop is half price
let shopHalfUsed = false;
function shopPrice(c) {
  let base = bm(3) ? Math.ceil(c.price * BM_SHOP_MULT) : c.price;   // Brewmaster 3
  if (typeof modShopPrice === 'function') base = modShopPrice(base);   // Bumper Crop
  return taproomHalf(base);
}

function buyCard(idx) {
  const card = shopInventory[idx];
  if (!card) return;
  if (mapState.gold < shopPrice(card)) return;
  if (draftState.deck.length >= MAX_DECK_SIZE) return;
  if (copiesInDeck(card.id) >= MAX_COPIES) return;
  mapState.gold -= shopPrice(card);
  const bought = { ...card };
  delete bought.price;
  draftState.deck.push(bought);
  shopInventory.splice(idx, 1);
  const isNew = unlockCard(card.id);
  if (isNew) trackUnlock(card.name);
  if (runBrewery() === 'taproom') shopHalfUsed = true;
  renderMapShop();
  if (isNew) {
    const msg = document.getElementById('shop-unlock-msg');
    if (msg) msg.textContent = `🔓 ${card.name} is now in your collection for deck building!`;
  }
}

function leaveShop() {
  shopInventory = [];
  showMapScreen();
}

// ── Card removal (shared by shop and rest) ──

// ── Hover preview for deck lists (rest stops, shop removal, barrel, collab, lab, events) ──
// Shows the card exactly as it is in your deck right now: upgrades, aging and all.
function deckPreviewEl() {
  let el = document.getElementById('deck-preview');
  if (!el) {
    el = document.createElement('div');
    el.id = 'deck-preview';
    el.className = 'deck-preview';
    document.body.appendChild(el);
  }
  return el;
}

function showCardHover(idx, ev) {
  const c = draftState.deck[idx];
  if (!c) return;
  const def   = getCardDef(c.id);
  const notes = [];
  if (c._upgraded)   notes.push(`★ Upgraded (+${c._upgradeBonus || REST_UPGRADE})`);
  if (c._barrelAged) notes.push(`🛢 Barrel-aged (+${BARREL_BONUS}, oaky)`);
  if (c._victoryBonus) notes.push(`🏅 Victories (+${c._victoryBonus})`);
  if (c._propagated)   notes.push(`🧫 Propagated (+${PROP_GROWTH} growth per turn)`);
  if (c._panelTag)     notes.push(`👃 Sensory Panel (+${c._panelTag} tag)`);
  if (def && c.points !== def.points && !notes.length) notes.push(`Printed: ${def.points} pts`);
  const el = deckPreviewEl();
  el.innerHTML = cardHtml(c, idx, 'view') + (notes.length ? `<div class="deck-preview-notes">${notes.join('<br>')}</div>` : '');
  el.style.display = 'block';
  moveCardHover(ev);
}

function moveCardHover(ev) {
  const el = document.getElementById('deck-preview');
  if (!el || el.style.display !== 'block' || !ev) return;
  const w = 150, h = 260, pad = 18;
  let x = ev.clientX + pad, y = ev.clientY - h / 2;
  if (x + w > window.innerWidth) x = ev.clientX - w - pad;           // flip to the left near the edge
  y = Math.max(8, Math.min(y, window.innerHeight - h - 8));
  el.style.left = x + 'px';
  el.style.top  = y + 'px';
}

function hideCardHover() {
  const el = document.getElementById('deck-preview');
  if (el) el.style.display = 'none';
}

function canRemoveCard() {
  return draftState.deck.length > MIN_DECK_SIZE;
}

// Renders the deck as a clickable list. onPick is the name of a global function taking an index.
function deckPickerHtml(onPick, rowExtra) {
  return draftState.deck
    .map((c, i) => ({ c, i }))
    .sort((a, b) => a.c.cat.localeCompare(b.c.cat) || a.c.name.localeCompare(b.c.name))
    .map(({ c, i }) => {
      const pts = c.points >= 0 ? `+${c.points}` : `${c.points}`;
      const extra = rowExtra ? rowExtra(c) : { html: pts, disabled: false };
      return `<div class="deck-list-row" onmouseenter="showCardHover(${i}, event)" onmousemove="moveCardHover(event)" onmouseleave="hideCardHover()"
        ${extra.disabled ? 'style="padding:6px 8px;opacity:0.4;cursor:default;"'
                         : `onclick="hideCardHover();${onPick}(${i})" style="cursor:pointer;padding:6px 8px;"`}>
        <span class="deck-list-art">${cardArtMini(c)}</span>
        <span class="deck-list-name">${c.name}${c._upgraded ? ' ★' : ''}</span>
        <span class="deck-list-extra">${extra.html}</span>
      </div>`;
    }).join('');
}

function renderShopRemoval() {
  const el = document.getElementById('shop-removal');
  if (!el) return;
  const price = getRemovalPrice();
  if (shopRemovalUsed) {
    el.innerHTML = `<div class="service"><span>🧹 Clean out the cellar</span><span class="service-note">done for this shop</span></div>`;
  } else if (!canRemoveCard()) {
    el.innerHTML = `<div class="service"><span>🧹 Clean out the cellar: remove a card</span><span class="service-note">deck is at the minimum (${MIN_DECK_SIZE})</span></div>`;
  } else if (shopRemoving) {
    el.innerHTML = `<div class="service active"><span>🧹 Choose a card to remove</span><span class="service-price">💰 ${price}</span></div>
      <div class="removal-list">${deckPickerHtml('shopRemoveCard')}</div>
      <div class="scr-foot"><button class="btn btn-primary" onclick="shopRemoving=false;renderMapShop();">Cancel</button></div>`;
  } else {
    const afford = mapState.gold >= price;
    el.innerHTML = `<div class="service ${afford ? 'can' : 'cant'}" onclick="${afford ? 'shopRemoving=true;renderMapShop();' : 'void(0)'}">
      <span>🧹 Clean out the cellar: remove a card</span><span class="service-price">💰 ${price}</span></div>`;
  }
}

function shopRemoveCard(idx) {
  const price = getRemovalPrice();
  if (shopRemovalUsed || !canRemoveCard() || mapState.gold < price) return;
  const [removed] = draftState.deck.splice(idx, 1);
  mapState.gold -= price;
  mapState.removals = (mapState.removals || 0) + 1;
  shopRemovalUsed = true;
  if (runBrewery() === 'taproom') shopHalfUsed = true;
  shopRemoving    = false;
  renderMapShop();
  const msg = document.getElementById('shop-removal');
  if (msg && removed) msg.innerHTML = `<div class="service done"><span>🧹 ${removed.name} removed from your deck.</span></div>`;
}

// ── Event node ──

// ── Event pickers: options where the player chooses cards ──
const BULK_MALT_PRICE = 10;
const BULK_MALT_MAX   = 3;
let bulkBought = [];

// Taproom: the first malt in a bulk deal is half price too
function bulkMaltPrice() { return runBrewery() === 'taproom' && !bulkBought.length ? Math.ceil(BULK_MALT_PRICE / 2) : BULK_MALT_PRICE; }
function bulkMaltChoices() {
  return BASE_MALT_IDS.map(getCardDef).filter(c => c && copiesInDeck(c.id) < MAX_COPIES);
}

function showBulkMaltPicker() {
  const left   = BULK_MALT_MAX - bulkBought.length;
  const canBuy = left > 0 && mapState.gold >= bulkMaltPrice() && draftState.deck.length < MAX_DECK_SIZE;
  document.getElementById('event-result').textContent =
    `Picked ${bulkBought.length}/${BULK_MALT_MAX} · 💰 ${mapState.gold} gold · next malt ${bulkMaltPrice()} gold` +
    (bulkBought.length ? ` · ${bulkBought.join(', ')}` : '');
  document.getElementById('event-options').innerHTML =
    (canBuy ? `<div class="special-cards">${bulkMaltChoices().map(c =>
      specialCardHtml(c, `buyBulkMalt('${c.id}')`)).join('')}</div>` : '') +
    `<button class="btn btn-gold" onclick="finishEvent(bulkBought.length ? 'Added ' + bulkBought.join(', ') + ' to your deck!' : 'You passed on the deal.')">${bulkBought.length ? 'Done' : 'Never mind'}</button>`;
}

function buyBulkMalt(id) {
  const c = getCardDef(id);
  if (!c || bulkBought.length >= BULK_MALT_MAX || mapState.gold < bulkMaltPrice()) return;
  if (copiesInDeck(id) >= MAX_COPIES || draftState.deck.length >= MAX_DECK_SIZE) return;
  mapState.gold -= bulkMaltPrice();
  draftState.deck.push({ ...c });
  bulkBought.push(c.name);
  showBulkMaltPicker();
}

function showHopSalePicker() {
  document.getElementById('event-result').textContent = 'Which hop do you sell for 30 gold?';
  document.getElementById('event-options').innerHTML =
    `<div class="removal-list" style="width:100%;max-width:400px;">${deckPickerHtml('sellHop', c => c.cat === 'hop'
      ? { html: '<span style="color:var(--gold)">sell +30</span>', disabled: false }
      : { html: '', disabled: true })}</div>
     <button class="btn btn-primary" onclick="renderMapEvent()">← Back</button>`;
}

function sellHop(idx) {
  const c = draftState.deck[idx];
  if (!c || c.cat !== 'hop' || !canRemoveCard()) return;
  draftState.deck.splice(idx, 1);
  mapState.gold += 30;
  finishEvent(`Sold ${c.name} for 30 gold!`);
}

const MAP_EVENTS = [
  {
    title: 'Mystery Grain Delivery',
    desc: 'A shipment arrives with no label. Could be amazing, could be terrible.',
    options: [
      { label: 'Accept it (add random card)', action: () => {
        const pool = CARD_POOL.filter(c => c.cat !== 'token' && c.rarity !== 'legendary' && copiesInDeck(c.id) < MAX_COPIES);
        const card = pool[Math.floor(Math.random() * pool.length)];
        if (!card || draftState.deck.length >= MAX_DECK_SIZE) return 'The shipment was empty. Odd.';
        draftState.deck.push({ ...card });
        return `Added ${card.name} to your deck!`;
      }},
      { label: 'Decline', action: () => 'You turned it down. Safe choice.' },
    ]
  },
  {
    title: 'Hop Shortage',
    desc: 'Your hop supplier is out of stock. Sell a hop card for gold?',
    options: [
      { label: 'Sell a hop of your choice (+30 gold)',
        can: () => canRemoveCard() && draftState.deck.some(c => c.cat === 'hop'),
        picker: () => showHopSalePicker() },
      { label: 'Keep your hops', action: () => 'You held on to your hops.' },
    ]
  },
  {
    title: 'Brewery Inspection',
    desc: 'A health inspector arrives unexpectedly. Pay them off or risk losing a card.',
    options: [
      { label: 'Pay 25 gold', can: () => mapState.gold >= 25, action: () => {
        mapState.gold -= 25;
        return 'Paid 25 gold. Inspector satisfied.';
      }},
      { label: 'Risk it (50%: lose a random card)', action: () => {
        if (Math.random() < 0.5) return 'The inspector found nothing. Lucky!';
        if (!canRemoveCard()) return 'The inspector took pity on your tiny brewery.';
        const idx = Math.floor(Math.random() * draftState.deck.length);
        const lost = draftState.deck.splice(idx, 1)[0];
        return `The inspector confiscated ${lost.name}!`;
      }},
    ]
  },
  {
    title: 'Fermentation Festival',
    desc: 'A local festival is offering prizes for experimental beers.',
    options: [
      { label: 'Enter (+20 gold, add wild yeast)', action: () => {
        mapState.gold += 20;
        if (draftState.deck.length < MAX_DECK_SIZE && copiesInDeck('brett') < MAX_COPIES) {
          draftState.deck.push({ ...getCardDef('brett') });
          return 'Won 20 gold and a Brettanomyces card!';
        }
        return 'Won 20 gold!';
      }},
      { label: 'Skip the festival', action: () => 'You stayed home and brewed quietly.' },
    ]
  },
  {
    title: 'Bulk Grain Deal',
    desc: 'A supplier offers you a deal on base malts.',
    options: [
      { label: `Choose up to ${BULK_MALT_MAX} base malts (${BULK_MALT_PRICE} gold each)`,
        can: () => mapState.gold >= bulkMaltPrice() && bulkMaltChoices().length > 0 && draftState.deck.length < MAX_DECK_SIZE,
        picker: () => { bulkBought = []; showBulkMaltPicker(); } },
      { label: 'Pass', action: () => 'You passed on the deal.' },
    ]
  },
];

let currentEvent = null;

function showMapEvent(node) {
  currentEvent = pickMapEvent();   // events.js: avoids repeats within a run
  setScreen('map-event-screen');
  renderMapEvent();
}

// "🌿 Hop Farm Tour" → icon 🌿, title "Hop Farm Tour" (the icon gets its own spot above the title)
function splitIcon(title) {
  const m = title.match(/^(\p{Extended_Pictographic}[\p{Extended_Pictographic}\u200d\ufe0f]*)\s*(.*)$/u);
  return m ? { icon: m[1], text: m[2] } : { icon: '', text: title };
}
// "Accept it (add random card)" → main label + what it does, shown on the right of the button
function optionLabelHtml(label) {
  const m = label.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
  return m && m[1] ? `<span>${m[1]}</span><small>${m[2]}</small>` : `<span>${label}</span>`;
}

function renderMapEvent() {
  const t = splitIcon(currentEvent.title);
  const iconEl = document.getElementById('event-icon');
  if (iconEl) { iconEl.textContent = t.icon; iconEl.style.display = t.icon ? '' : 'none'; }
  document.getElementById('event-title').textContent  = t.text;
  document.getElementById('event-desc').textContent   = currentEvent.desc;
  document.getElementById('event-result').textContent = '';
  const el = document.getElementById('event-options');
  // Options you can't take (not enough gold, deck too small) are shown greyed out
  el.innerHTML = eventOptions().map((opt, i) => (!opt.can || opt.can())
    ? `<button class="btn btn-primary" onclick="chooseEvent(${i})">${optionLabelHtml(opt.label)}</button>`
    : `<button class="btn btn-primary" style="opacity:0.4;cursor:not-allowed;">${optionLabelHtml(opt.label)}</button>`
  ).join('');
}

// Wild Cellar run perk: every event gets its own wild option (events.js, WILD_EVENT_OPTIONS)
function eventOptions() {
  if (runBrewery() !== 'wildcellar' && !(typeof modOn === 'function' && modOn('strange'))) return currentEvent.options;   // or Strange Brew
  const wild = WILD_EVENT_OPTIONS[splitIcon(currentEvent.title).text];
  return wild ? [...currentEvent.options, wild] : currentEvent.options;
}

function chooseEvent(idx) {
  const opt = eventOptions()[idx];
  if (!opt || (opt.can && !opt.can())) return;
  if (opt.picker) { opt.picker(); return; }          // options where you choose a card
  finishEvent(opt.action());
}

function finishEvent(result) {
  document.getElementById('event-result').textContent = result;
  document.getElementById('event-options').innerHTML =
    `<button class="btn btn-gold" onclick="showMapScreen()">Continue →</button>`;
}

// ── Rest node ──

const REST_UPGRADE = 5;

// Lagerhaus run perk: bigger rest-stop upgrades
function restUpgradeAmount() {
  return runBrewery() === 'lagerhaus' ? 8 : REST_UPGRADE;
}

function showMapRest(node) {
  setScreen('map-rest-screen');
  document.getElementById('rest-result').textContent = '';
  document.getElementById('rest-card-list').innerHTML = '';
  document.getElementById('rest-card-list').style.display = 'none';
  document.getElementById('rest-sub').textContent = 'Take a breather. Choose one:';
  const removeOk = canRemoveCard();
  const missing  = mapState.maxRep - mapState.rep;
  const opt = (ok, onclick, label, note) => ok
    ? `<button class="btn btn-primary" onclick="${onclick}"><span>${label}</span><small>${note}</small></button>`
    : `<button class="btn btn-primary" style="opacity:0.4;cursor:not-allowed;"><span>${label}</span><small>${note}</small></button>`;
  document.getElementById('rest-choices').innerHTML =
    opt(missing > 0, 'restRecover()', '😌 Recover', missing > 0 ? `+${Math.min(REST_HEAL, missing)} reputation (⭐ ${mapState.rep}/${mapState.maxRep})` : 'reputation is full') +
    opt(true, "renderMapRest('upgrade')", '⬆ Upgrade a card', `+${restUpgradeAmount()} pts for the rest of the run`) +
    opt(removeOk, "renderMapRest('remove')", '🧹 Remove a card', removeOk ? 'trim your deck for free' : `deck is at minimum (${MIN_DECK_SIZE})`);
  document.getElementById('rest-confirm').innerHTML =
    `<button class="btn btn-primary" onclick="showMapScreen()">Skip</button>`;
}

function renderMapRest(mode) {
  const list = document.getElementById('rest-card-list');
  document.getElementById('rest-choices').innerHTML = '';
  list.style.display = '';
  document.getElementById('rest-confirm').innerHTML =
    `<button class="btn btn-primary" onclick="showMapRest()">← Back</button>`;
  if (mode === 'upgrade') {
    document.getElementById('rest-sub').textContent = `Choose a card to upgrade (+${restUpgradeAmount()} pts for this run)`;
    list.innerHTML = deckPickerHtml('upgradeCard', c => {
      const pts = c.points >= 0 ? `+${c.points}` : `${c.points}`;
      return c._upgraded
        ? { html: `${pts} (already upgraded)`, disabled: true }
        : { html: `<span style="color:var(--green)">${pts} → +${c.points + restUpgradeAmount()}</span>`, disabled: false };
    });
  } else {
    document.getElementById('rest-sub').textContent = 'Choose a card to remove from your deck';
    list.innerHTML = deckPickerHtml('restRemoveCard', c => ({ html: '<span style="color:var(--red)">remove</span>', disabled: false }));
  }
}

function finishRest(message) {
  document.getElementById('rest-result').textContent = message;
  document.getElementById('rest-card-list').innerHTML = '';
  document.getElementById('rest-card-list').style.display = 'none';
  document.getElementById('rest-confirm').innerHTML =
    `<button class="btn btn-gold" onclick="showMapScreen()">Continue →</button>`;
}

function restRecover() {
  const healed = healRep(REST_HEAL);
  finishRest(`A good night's sleep. +${healed} reputation (⭐ ${mapState.rep}/${mapState.maxRep}).`);
}

function upgradeCard(idx) {
  const card = draftState.deck[idx];
  if (!card || card._upgraded) return;
  const bonus = restUpgradeAmount();
  card.points += bonus;
  card._upgraded = true;
  card._upgradeBonus = bonus;
  finishRest(`${card.name} upgraded to +${card.points} pts!`);
}

function restRemoveCard(idx) {
  if (!canRemoveCard()) return;
  const [card] = draftState.deck.splice(idx, 1);
  if (card) finishRest(`${card.name} removed from your deck.`);
}

// ── Act transition ──

function advanceAct() {
  mapState.act++;
  mapState.currentNode = null;
  if (mapState.act >= 3) {
    showFinalJudging();
  } else {
    // Make act 0 layer accessible
    mapState.nodes[mapState.act][0].forEach(n => n.accessible = true);
    showMapScreen();
  }
}

function showFinalJudging() {
  // Build a full 30 card rival for the final boss
  const rivalDeck = shuffle(buildEnemyDeck());
  const fakeNode  = { type:'boss', rivalSize:30, id:'final-boss', layer:99, act:99 };
  initGameWithRival(rivalDeck, fakeNode);
}

// ── Battle result handlers ──
// Called from game.js when a battle ends

// Victory Malt / Award Entry payoffs when you win a battle
const VICTORY_GROWTH = 3;
const AWARD_GOLD     = 25;

function applyBattleWinCards() {
  (state.victoryWins || []).forEach(i => {
    const c = draftState.deck[i];
    if (!c || c.id !== 'victory') return;
    c._victoryBonus = (c._victoryBonus || 0) + VICTORY_GROWTH;
    c.points += VICTORY_GROWTH;
    addLog(`🏅 Victory Malt grows: now ${c.points} pts for the rest of the run!`, 'player');
  });
  if (state.awardWon) {
    mapState.gold += AWARD_GOLD;
    addLog(`🏆 Award Entry: your winning beer takes a medal, +${AWARD_GOLD} gold!`, 'player');
  }
}

function onBattleWin(node) {
  if (typeof achBattleWon === 'function') achBattleWon();
  // Gold reward scaled to rival size
  const goldReward = Math.floor(node.rivalSize * 2 + Math.random() * 20);
  mapState.gold += goldReward;
  addLog(`Victory! +${goldReward} gold earned.`, 'player');

  applyBattleWinCards();
  lastGoalMsg = payGoal(node);
  let equipGold = 0;
  if (hasRelicNow('canningline'))  equipGold += CANNING_GOLD;
  if (hasRelicNow('contractdeal')) equipGold += CONTRACT_GOLD;
  if (equipGold) { mapState.gold += equipGold; lastGoalMsg = `🥫 Equipment pays out: +${equipGold} gold.` + (lastGoalMsg ? `<br>${lastGoalMsg}` : ''); }
  trackBattleWin(node, goldReward);
  if (node.type === 'boss') {
    if (mapState.act < 2) {
      healRep(BOSS_HEAL);
      saveRun({ screen: 'relic', gold: goldReward });
      showRelicChoice(goldReward);   // boss reward: pick a piece of equipment
    } else {
      showRunWin();
    }
  } else {
    saveRun({ screen: 'reward', gold: goldReward, nodeId: node.id });
    showBattleReward(node, goldReward);
  }
}

// ── Reputation (run health) ──
// Losing a regular fight costs Reputation based on how badly you lost.
// Losing a boss fight, or running out of Reputation, ends the run.
const START_REP = 100;
const REST_HEAL = 30;
const BOSS_HEAL = 25;

function repDamage(gap) {
  return Math.min(35, 5 + Math.floor(Math.max(0, gap) / 3));
}

function healRep(amount) {
  const before = mapState.rep;
  mapState.rep = Math.min(mapState.maxRep, mapState.rep + amount);
  return mapState.rep - before;
}

function onBattleLoss() {
  const node = state.currentNode;
  if (typeof modOn === 'function' && modOn('onebatch') && node && node.type !== 'boss') {
    trackBattleLoss(true);
    showRunLoss(`One Bad Batch: ${state.rivalName} beat you, and one loss ends the run.`);
    return;
  }
  if (!node || node.type === 'boss') {
    trackBattleLoss(true);
    showRunLoss('The judges crowned your rival. The boss must be beaten.');
    return;
  }
  const sc   = state.lastRoundScore || { p: 0, e: 0 };
  const gap  = sc.e - sc.p;
  const loss = Math.ceil(repDamage(gap) * (bm(5) ? BM_LOSS_MULT : 1));   // Brewmaster 5
  mapState.rep -= loss;
  trackBattleLoss(mapState.rep <= 0);
  if (mapState.rep <= 0) {
    mapState.rep = 0;
    showRunLoss(`Your reputation hit zero after losing to ${state.rivalName} by ${gap}.`);
    return;
  }
  saveRun({ screen: 'map' });
  setScreen('battle-lost-screen');
  document.getElementById('lost-detail').textContent =
    gap > 0 ? `${state.rivalName} beat you ${sc.e} to ${sc.p} (by ${gap}).` : `A tie with ${state.rivalName}, the judges weren't impressed.`;
  document.getElementById('lost-rep').textContent =
    `⭐ −${loss} reputation · ${mapState.rep}/${mapState.maxRep} left`;
}

let rewardOffer = [];
let lastGoalMsg = '';

function showBattleReward(node, goldReward) {
  setScreen('battle-reward-screen');
  const festival = node.type === 'festival';
  // Gold earned, then any challenge or equipment payouts, each as its own chip
  const chips = [`<span class="res-chip gold">${festival ? `🎪 Festival winner! +${goldReward} gold` : `💰 +${goldReward} gold`}</span>`];
  if (lastGoalMsg) lastGoalMsg.split('<br>').forEach(m => {
    const missed = /missed/i.test(m);
    chips.push(`<span class="res-chip ${missed ? 'dim' : 'good'} reward-goal">${m}</span>`);
  });
  document.getElementById('reward-gold').innerHTML = chips.join('');
  lastGoalMsg = '';
  rewardOffer = festival ? generateRareOffer() : generateMapOffer();
  document.getElementById('reward-card-offer').innerHTML =
    rewardOffer.map((c, i) => specialCardHtml(c, `pickRewardCard(${i})`)).join('');
}

function pickRewardCard(idx) {
  const card = rewardOffer[idx];
  if (card && draftState.deck.length < MAX_DECK_SIZE) {
    draftState.deck.push({ ...getCardDef(card.id) });
  }
  rewardOffer = [];
  showMapScreen();
}

function skipReward() {
  showMapScreen();
}

function showActTransition(goldReward) {
  setScreen('act-transition-screen');
  document.getElementById('act-transition-title').textContent =
    `Act ${mapState.act + 1} Complete!`;
  const nextBossNode = mapState.nodes[mapState.act + 1] && getBossNode(mapState.act + 1);
  const nextBoss = nextBossNode && getRivalDef(nextBossNode.rival);
  document.getElementById('act-transition-next').textContent =
    `Next: ${ACT_NAMES[mapState.act + 1]}${nextBoss ? ` · Boss: ${nextBoss.name}` : ''}`;
  document.getElementById('act-transition-deck').textContent = `🃏 ${draftState.deck.length}`;
  document.getElementById('act-transition-gold').textContent = `💰 ${mapState.gold}`;
  document.getElementById('act-transition-rep').textContent  = `⭐ ${mapState.rep}/${mapState.maxRep}`;
  document.getElementById('act-transition-note').textContent = `Beating the boss restored ${BOSS_HEAL} reputation.`;
  saveRun({ screen: 'act', gold: goldReward });
}

function showRunWin() {
  clearRun();
  setScreen('run-win-screen');
  showRunSummary(true);
}

function showRunLoss(reason) {
  clearRun();
  setScreen('run-loss-screen');
  showRunSummary(false, reason);
}

// ── Start a run ──

// startRun is defined in draft.js as startRunWithDeck
