// ═══════════════════════════════════════════ MAP SYSTEM
// Renders the Middle-earth map with path lines and a moving position dot.
// Coordinates are pixel positions on map.jpeg (5517×4384).

const MAP_W = 5517;
const MAP_H = 4384;

// ── PATH DEFINITIONS ────────────────────────────────────────────────
// Raw polylines on the map image. Which ones you walked is decided by
// resolveLegPoints() below and recorded in G.trail.

const MAP_PATHS = {
  // === MAIN ROAD: SHIRE → BRANDYWINE ===
  shire_road: {
    from: 'The Shire', to: 'Brandywine River',
    arrivalPoint: 'bridge',
    points: [[325,917],[441,907],[531,865],[589,851]],
  },
  shire_xc: {
    from: 'The Shire', to: 'Brandywine River',
    arrivalPoint: 'ferry_landing',
    points: [[325,917],[435,967],[591,969]],
  },

  // === BRANDYWINE → BREE ===
  bwy_road: {
    from: 'Brandywine River', to: 'Bree',
    pathFlag: '_roadToBree',
    points: [[589,851],[630,855],[676,835],[803,831],[860,853],[913,914]],
  },
  old_forest: {
    from: 'Brandywine River', to: 'Bree',
    pathFlag: '_forestToBree',
    points: [[591,969],[625,965],[669,941],[753,966],[775,919],[913,914]],
  },
  barrow_downs: {
    from: 'Brandywine River', to: 'Bree',
    pathFlag: '_barrowDownsVisited',
    points: [[753,966],[762,1041],[833,985],[775,919]],
    style: 'detour',
  },

  // === BREE → WEATHERTOP ===
  bree_east_road: {
    from: 'Bree', to: 'Weathertop',
    pathFlag: '_roadToWT',
    points: [[913,914],[1074,893],[1287,891],[1282,837]],
  },
  midgewater: {
    from: 'Bree', to: 'Weathertop',
    pathFlag: '_marshToWT',
    points: [[913,914],[1053,833],[1221,793],[1282,837]],
  },

  // === WEATHERTOP → HOARWELL ===
  wt_road: {
    from: 'Weathertop', to: 'Hoarwell River',
    arrivalPoint: 'last_bridge',
    points: [[1282,837],[1327,883],[1527,813],[1633,806],[1696,813]],
  },
  wt_wild: {
    from: 'Weathertop', to: 'Hoarwell River',
    arrivalPoint: 'upstream',
    points: [[1282,837],[1341,755],[1566,806],[1681,665],[1750,653]],
  },

  // === HOARWELL → TROLLSHAWS → BRUINEN → RIVENDELL (shared) ===
  // Two entry points converge at Trollshaws
  hoarwell_bridge_to_trollshaws: {
    from: 'Hoarwell River', to: 'Trollshaws',
    points: [[1696,813],[1759,825]],
  },
  hoarwell_upstream_to_trollshaws: {
    from: 'Hoarwell River', to: 'Trollshaws',
    points: [[1750,653],[1759,825]],
  },
  trollshaws_to_rivendell: {
    from: 'Trollshaws', to: 'Rivendell',
    points: [[1759,825],[1906,847],[2052,868],[2118,830]],
  },

  // === RIVENDELL → REDHORN (Path 1) ===
  riv_to_redhorn: {
    from: 'Rivendell', to: 'Redhorn Gate',
    route: 'redhorn',
    points: [[2118,830],[2085,1058],[1929,1260],[2012,1409],[2042,1392]],
  },
  redhorn_to_lorien: {
    from: 'Redhorn Gate', to: 'Lothlórien',
    route: 'redhorn',
    points: [[2042,1392],[2088,1377],[2120,1461],[2258,1608],[2364,1715]],
  },

  // === RIVENDELL → MORIA (Path 2) ===
  riv_to_moria: {
    from: 'Rivendell', to: 'West-gate of Moria',
    route: 'moria',
    points: [[2118,830],[2085,1058],[1929,1260],[1916,1529],[2009,1508]],
  },
  moria_to_lorien: {
    from: 'West-gate of Moria', to: 'Lothlórien',
    route: 'moria',
    points: [[2009,1508],[2051,1505],[2109,1515],[2234,1661],[2364,1715]],
  },

  // === RIVENDELL → GAP OF ROHAN (Path 3) ===
  riv_to_glanduin: {
    from: 'Rivendell', to: 'Glanduin',
    route: 'gap',
    points: [[2118,830],[2085,1058],[1929,1260],[1878,1574],[1808,1592]],
  },
  glanduin_to_isen: {
    from: 'Glanduin', to: 'Fords of Isen',
    route: 'gap',
    points: [[1808,1592],[1661,2000],[1512,2156],[1533,2466],[1649,2555],[1782,2561]],
  },
  isen_to_edoras: {
    from: 'Fords of Isen', to: 'Edoras',
    route: 'gap',
    points: [[1782,2561],[1870,2627],[2051,2725],[2182,2856]],
  },

  // === LOTHLÓRIEN → ANDUIN PATH ===
  lorien_to_argonath: {
    from: 'Lothlórien', to: 'Argonath',
    route: 'anduin',
    points: [[2364,1715],[2493,1745],[2539,1856],[2779,1993],[2742,2113],
             [2784,2157],[2885,2125],[2910,2180],[2827,2255],[2905,2327],
             [2919,2415],[2874,2522],[2905,2655],[2925,2695]],
  },
  argonath_to_edoras: {
    from: 'Argonath', to: 'Edoras',
    route: 'anduin',
    points: [[2925,2695],[2759,2723],[2485,2854],[2182,2856]],
  },

  // === LOTHLÓRIEN → FANGORN PATH ===
  lorien_to_fangorn: {
    from: 'Lothlórien', to: 'Fangorn',
    route: 'fangorn',
    points: [[2364,1715],[2307,1890],[2228,1979],[2129,2169],[2172,2345]],
  },
  fangorn_to_edoras: {
    from: 'Fangorn', to: 'Edoras',
    route: 'fangorn',
    points: [[2172,2345],[2043,2559],[2182,2856]],
  },

  // === EDORAS → MINAS TIRITH ===
  edoras_to_mt: {
    from: 'Edoras', to: 'Minas Tirith',
    points: [[2182,2856],[2326,2986],[2398,3030],[2551,3097],[2643,3143],
             [2959,3172],[3259,3273],[3288,3320]],
  },

  // === MORDOR PATH A: NORTH ===
  mt_to_deadmarshes: {
    from: 'Minas Tirith', to: 'Dead Marshes',
    route: 'morannon',
    points: [[3288,3320],[3365,3141],[3297,2771]],
  },
  deadmarshes_to_gate: {
    from: 'Dead Marshes', to: 'Black Gate',
    route: 'morannon',
    points: [[3297,2771],[3548,2792]],
  },
  gate_to_doom: {
    from: 'Black Gate', to: 'Mount Doom',
    route: 'morannon',
    points: [[3548,2792],[3683,3142],[3808,3123]],
  },

  // === MORDOR PATH B: EAST ===
  mt_to_morgul: {
    from: 'Minas Tirith', to: 'Minas Morgul',
    route: 'cirith',
    points: [[3288,3320],[3425,3282],[3473,3271]],
  },
  morgul_to_ungol: {
    from: 'Minas Morgul', to: 'Cirith Ungol',
    route: 'cirith',
    points: [[3473,3271],[3567,3252]],
  },
  ungol_to_doom: {
    from: 'Cirith Ungol', to: 'Mount Doom',
    route: 'cirith',
    points: [[3567,3252],[3796,3226],[3808,3123]],
  },

  // === MORDOR PATH C: SOUTH ===
  mt_to_poros: {
    from: 'Minas Tirith', to: 'Crossings of Poros',
    route: 'nargil',
    points: [[3288,3320],[3311,3360],[3396,3587],[3383,3899]],
  },
  poros_to_nargil: {
    from: 'Crossings of Poros', to: 'Nargil Pass',
    route: 'nargil',
    points: [[3383,3899],[3530,4194],[4194,4188],[4221,4148]],
  },
  nargil_to_nurn: {
    from: 'Nargil Pass', to: 'Nurn',
    route: 'nargil',
    points: [[4221,4148],[4110,3699]],
  },
  nurn_to_doom: {
    from: 'Nurn', to: 'Mount Doom',
    route: 'nargil',
    points: [[4110,3699],[3966,3524],[3808,3123]],
  },
};

// ── LANDMARK PIXEL POSITIONS (for the dot) ──────────────────────────
// Derived from the path endpoints. Used to place the dot when exactly at a landmark.
const MAP_LANDMARK_PX = {
  'The Shire':          [325, 917],
  'Brandywine River':   [589, 851],  // bridge default; ferry is [591,969]
  'Bree':               [913, 914],
  'Weathertop':         [1282, 837],
  'Hoarwell River':     [1696, 813],
  'Trollshaws':         [1759, 825],
  'Ford of Bruinen':    [2052, 868],
  'Rivendell':          [2118, 830],
  'Redhorn Gate':       [2042, 1392],
  'Caradhras Pass':     [2088, 1377],
  'West-gate of Moria': [2009, 1508],
  'Khazad-dûm':         [2051, 1505],
  'Glanduin':           [1808, 1592],
  'Fords of Isen':      [1782, 2561],
  'Lothlórien':         [2364, 1715],
  'Argonath':           [2925, 2695],
  'Entwash':            [2485, 2854],
  'Fangorn':            [2172, 2345],
  'Edoras':             [2182, 2856],
  'Minas Tirith':       [3288, 3320],
  'Dead Marshes':       [3297, 2771],
  'Black Gate':         [3548, 2792],
  'Minas Morgul':       [3473, 3271],
  'Cirith Ungol':       [3567, 3252],
  'Crossings of Poros': [3383, 3899],
  'Nargil Pass':        [4221, 4148],
  'Nurn':               [4110, 3699],
  'Plateau of Gorgoroth': [3683, 3142],
  'Mount Doom':         [3808, 3123],
};

// Alternate pixel positions for landmarks that have more than one
// arrival point (used to decide whether the trail already reaches them).
const MAP_LANDMARK_ALT_PX = {
  'Brandywine River': [[589, 851], [591, 969]],
  'Hoarwell River':   [[1696, 813], [1750, 653]],
};

// ── TRAIL RECORDING ─────────────────────────────────────────────────
// The map no longer guesses where you've been from flags. Every leg is
// recorded into G.trail the moment you set out on it, and each landmark
// you actually reach is pushed onto G.visited. The map just draws those.
//
//   G.trail   = [{ base, prefix, fromMile, toMile, to, done }]
//   G.visited = [{ name, pos }]

function _pts(key, a, b) {
  const p = MAP_PATHS[key].points;
  return p.slice(a == null ? 0 : a, b == null ? p.length : b + 1);
}

function _dist(a, b) { const dx = a[0] - b[0], dy = a[1] - b[1]; return Math.sqrt(dx * dx + dy * dy); }

// Points for one leg, by where you are leaving from and where you're headed.
function resolveLegPoints(from, to, route) {
  const F = G.pathFlags;
  const ap = route ? route.arrivalPoint : null;
  switch (from + '>' + to) {
    case 'The Shire>Brandywine River':     return { key: ap === 'ferry_landing' ? 'shire_xc' : 'shire_road' };
    case 'Brandywine River>Bree':          return { key: F._forestToBree ? 'old_forest' : 'bwy_road' };
    case 'Bree>Weathertop':                return { key: F._marshToWT ? 'midgewater' : 'bree_east_road' };
    case 'Weathertop>Hoarwell River':      return { key: ap === 'upstream' ? 'wt_wild' : 'wt_road' };
    case 'Hoarwell River>Ford of Bruinen': {
      const first = F.hoarwellCrossingPoint === 'ford' ? 'hoarwell_upstream_to_trollshaws' : 'hoarwell_bridge_to_trollshaws';
      return { points: _pts(first).concat(_pts('trollshaws_to_rivendell', 1, 2)) };
    }
    case 'Ford of Bruinen>Rivendell':      return { points: _pts('trollshaws_to_rivendell', 2) };
    case 'Rivendell>Redhorn Gate':         return { key: 'riv_to_redhorn' };
    case 'Redhorn Gate>Caradhras Pass':    return { points: _pts('redhorn_to_lorien', 0, 1) };
    case 'Caradhras Pass>Lothlórien':      return { points: _pts('redhorn_to_lorien', 1) };
    case 'Rivendell>West-gate of Moria':   return { key: 'riv_to_moria' };
    case 'West-gate of Moria>Khazad-dûm':  return { points: _pts('moria_to_lorien', 0, 1) };
    case 'West-gate of Moria>Lothlórien':  return { key: 'moria_to_lorien' };
    case 'Khazad-dûm>Lothlórien':          return { points: _pts('moria_to_lorien', 1) };
    case 'Rivendell>Glanduin':             return { key: 'riv_to_glanduin' };
    case 'Glanduin>Fords of Isen':         return { key: 'glanduin_to_isen' };
    case 'Fords of Isen>Edoras':           return { key: 'isen_to_edoras' };
    case 'Lothlórien>Argonath':            return { key: 'lorien_to_argonath' };
    case 'Argonath>Entwash':               return { points: _pts('argonath_to_edoras', 0, 2) };
    case 'Argonath>Edoras':                return { key: 'argonath_to_edoras' };
    case 'Entwash>Edoras':                 return { points: _pts('argonath_to_edoras', 2) };
    case 'Lothlórien>Fangorn':             return { key: 'lorien_to_fangorn' };
    case 'Fangorn>Edoras':                 return { key: 'fangorn_to_edoras' };
    case 'Edoras>Minas Tirith':            return { key: 'edoras_to_mt' };
    case 'Minas Tirith>Dead Marshes':      return { key: 'mt_to_deadmarshes' };
    case 'Dead Marshes>Black Gate':        return { key: 'deadmarshes_to_gate' };
    case 'Black Gate>Plateau of Gorgoroth':return { points: _pts('gate_to_doom', 0, 1) };
    case 'Black Gate>Mount Doom':          return { key: 'gate_to_doom' };
    case 'Minas Tirith>Minas Morgul':      return { key: 'mt_to_morgul' };
    case 'Minas Morgul>Cirith Ungol':      return { key: 'morgul_to_ungol' };
    case 'Cirith Ungol>Mount Doom':        return { key: 'ungol_to_doom' };
    case 'Minas Tirith>Crossings of Poros':return { key: 'mt_to_poros' };
    case 'Crossings of Poros>Nargil Pass': return { key: 'poros_to_nargil' };
    case 'Nargil Pass>Nurn':               return { key: 'nargil_to_nurn' };
    case 'Crossings of Poros>Nurn':        return { points: _pts('poros_to_nargil').concat(_pts('nargil_to_nurn', 1)) };
    case 'Nurn>Plateau of Gorgoroth':      return { points: [[4110,3699],[3966,3524],[3683,3142]] };
    case 'Nurn>Mount Doom':                return { key: 'nurn_to_doom' };
    case 'Plateau of Gorgoroth>Mount Doom':return { points: [[3683,3142],[3808,3123]] };
  }
  // Unknown pairing: straight line to the destination.
  const end = MAP_LANDMARK_PX[to];
  return { points: end ? [trailEnd(), end] : [trailEnd()], fallback: true };
}

function trailEnd() {
  for (let i = G.trail.length - 1; i >= 0; i--) {
    const p = legPoints(G.trail[i]);
    if (p.length) return p[p.length - 1];
  }
  return MAP_LANDMARK_PX['The Shire'];
}

// Full points of a recorded leg (prefix connector + base path).
function legPoints(leg) {
  let base;
  if (leg.key === 'old_forest' && G.pathFlags._sentToBarrowDowns) {
    // Lost in the Old Forest, wandered through the Barrow-downs and out again.
    const f = MAP_PATHS.old_forest.points, b = MAP_PATHS.barrow_downs.points;
    base = f.slice(0, 4).concat(b.slice(1, 3), f.slice(4));
  } else if (leg.key) {
    base = MAP_PATHS[leg.key].points;
  } else {
    base = leg.points || [];
  }
  return (leg.prefix || []).concat(base);
}

// Called from setRoute() whenever the party sets off on a real leg.
function mapRecordLeg(route) {
  if (!route || !route.to) return;
  if (!G.trail) G.trail = [];
  const target = LANDMARKS.find(l => l.name === route.to);
  if (!target) return;
  const active = G.trail.length && !G.trail[G.trail.length - 1].done ? G.trail[G.trail.length - 1] : null;
  // Re-selecting the same leg (e.g. after the Isen ambush) — keep the original.
  if (active && active.to === route.to) return;
  if (active) G.trail.pop(); // abandoned leg that never got anywhere

  const from = G.location;
  const r = resolveLegPoints(from, route.to, route);
  const start = trailEnd();
  const first = r.key ? MAP_PATHS[r.key].points[0] : r.points[0];
  const prefix = first && _dist(start, first) > 4 ? [start] : [];
  G.trail.push({
    key: r.key || null, points: r.points || null, prefix, fallback: !!r.fallback,
    fromMile: G.miles, toMile: target.miles, from, to: route.to, done: false,
  });
}

// Called on arriving at a landmark.
function mapArrive(name) {
  if (!G.trail) G.trail = [];
  if (!G.visited) G.visited = [];
  const last = G.trail[G.trail.length - 1];
  if (last && !last.done) {
    last.done = true;
  } else {
    // Arrived without a recorded leg (forced moves, e.g. fleeing across the
    // Bruinen). Draw the leg from the last place we stood.
    const prev = G.visited.length ? G.visited[G.visited.length - 1].name : 'The Shire';
    const alts = MAP_LANDMARK_ALT_PX[name] || [MAP_LANDMARK_PX[name]];
    const end = trailEnd();
    if (alts[0] && !alts.some(p => _dist(p, end) < 40)) {
      const r = resolveLegPoints(prev, name, null);
      const first = r.key ? MAP_PATHS[r.key].points[0] : r.points[0];
      G.trail.push({ key: r.key || null, points: r.points || null,
        prefix: first && _dist(end, first) > 4 ? [end] : [],
        fromMile: G.miles, toMile: G.miles, from: prev, to: name, done: true });
    }
  }
  if (!G.visited.find(v => v.name === name)) G.visited.push({ name, pos: trailEnd() });
}

// ── POLYLINE HELPERS ────────────────────────────────────────────────
function polylineLength(points) {
  let L = 0;
  for (let i = 1; i < points.length; i++) L += _dist(points[i], points[i - 1]);
  return L;
}

// Returns the polyline cut at fraction t of its length.
function partialPolyline(points, t) {
  if (points.length < 2) return points.slice();
  if (t <= 0) return [points[0]];
  if (t >= 1) return points.slice();
  let target = t * polylineLength(points);
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const len = _dist(points[i], points[i - 1]);
    if (target <= len) {
      const s = len ? target / len : 0;
      out.push([points[i - 1][0] + (points[i][0] - points[i - 1][0]) * s,
                points[i - 1][1] + (points[i][1] - points[i - 1][1]) * s]);
      return out;
    }
    target -= len;
    out.push(points[i]);
  }
  return out;
}

function interpolatePolyline(points, t) {
  const p = partialPolyline(points, t);
  return p[p.length - 1];
}

function activeLegProgress(leg) {
  const span = leg.toMile - leg.fromMile;
  if (span <= 0) return 0;
  return clamp((G.miles - leg.fromMile) / span, 0, 1);
}

// ── RENDER THE MAP ──────────────────────────────────────────────────
function renderMap() {
  const trail = G.trail || [];
  const lines = [];
  let dotPos = null;

  trail.forEach(leg => {
    const pts = legPoints(leg);
    if (leg.done) { lines.push(pts); return; }
    const part = partialPolyline(pts, activeLegProgress(leg));
    if (part.length >= 2) lines.push(part);
    dotPos = part[part.length - 1];
  });
  if (!dotPos) dotPos = trailEnd();

  const lineWidth = 30, outlineWidth = lineWidth + 16, dotRadius = 36, lmRadius = 18;
  const d = pts => 'M ' + pts.map(p => Math.round(p[0]) + ' ' + Math.round(p[1])).join(' L ');
  let svg = '';
  lines.forEach(pts => {
    svg += '<path d="' + d(pts) + '" stroke="#000" stroke-width="' + outlineWidth + '" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"/>';
  });
  lines.forEach(pts => {
    svg += '<path d="' + d(pts) + '" stroke="#cc2200" stroke-width="' + lineWidth + '" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
  });

  // Markers only for places you actually reached
  (G.visited || []).forEach(v => {
    svg += '<circle cx="' + v.pos[0] + '" cy="' + v.pos[1] + '" r="' + (lmRadius + 5) + '" fill="#000" opacity="0.7"/>';
    svg += '<circle cx="' + v.pos[0] + '" cy="' + v.pos[1] + '" r="' + lmRadius + '" fill="#fff" stroke="#cc2200" stroke-width="5"/>';
  });

  // Graves of earlier travellers along roads you've walked
  (typeof Graves !== 'undefined' ? Graves.onMap() : []).forEach(g => {
    svg += '<text x="' + g.pos[0] + '" y="' + g.pos[1] + '" font-size="70" text-anchor="middle" fill="#2b1810" stroke="#f5e9c8" stroke-width="8" paint-order="stroke">✝</text>';
  });

  svg += '<circle cx="' + dotPos[0] + '" cy="' + dotPos[1] + '" r="' + (dotRadius + 16) + '" fill="none" stroke="#22cc44" stroke-width="5" opacity="0.5"/>';
  svg += '<circle cx="' + dotPos[0] + '" cy="' + dotPos[1] + '" r="' + (dotRadius + 5) + '" fill="#000" opacity="0.8"/>';
  svg += '<circle cx="' + dotPos[0] + '" cy="' + dotPos[1] + '" r="' + dotRadius + '" fill="#22cc44" stroke="#fff" stroke-width="6"/>';
  svg += '<circle cx="' + dotPos[0] + '" cy="' + dotPos[1] + '" r="10" fill="#fff" opacity="0.9"/>';

  return { svg, dotPos, mapW: MAP_W, mapH: MAP_H };
}

// Current map position of the party (used for graves).
function currentMapPos() { return renderMap().dotPos; }
