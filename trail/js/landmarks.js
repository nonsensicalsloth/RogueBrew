// ═══════════════════════════════════════════ LANDMARK PICTURES
// Every landmark gets its own picture on arrival — the Oregon Trail's most
// memorable images were its landmarks. All drawn in code from the books'
// descriptions. Green lands follow the season.
//
// The 8-bit look comes from real 8-bit constraints, applied after drawing:
//   1. each scene is drawn at HALF resolution (160×55) and scaled up with
//      hard pixel edges,
//   2. every pixel is snapped to the scene's own colours — the flat colours
//      it was drawn with, plus a small shared palette for glows and shading
//      — so there are no soft edges or in-between colours, and
//   3. skies and glows are drawn as stepped bands with checkerboard rows
//      between them, the way old games faked a gradient.

const Landmarks = (() => {
  // ── drawing helpers ─────────────────────────────────────────────
  let c, W, H;
  let REG = new Set();                         // the flat colours this scene used
  const fill = (col) => { if (typeof col === 'string' && /^#[0-9a-f]{6}$/i.test(col)) REG.add(col.toLowerCase()); c.fillStyle = col; };
  const rect = (x, y, w, h, col) => { fill(col); c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const poly = (pts, col) => { fill(col); c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.fill(); };
  const circ = (x, y, r, col) => { fill(col); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  const ell = (x, y, rx, ry, col) => { fill(col); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
  // A glow is three stepped rings, not a smooth gradient
  const glow = (x, y, r, col) => {
    const m = /rgba?\(([^)]+)\)/.exec(col); if (!m) return;
    const [rr, gg, bb, a = 1] = m[1].split(',').map(Number);
    [[1, 0.16], [0.66, 0.38], [0.36, 0.8]].forEach(([f, k]) => { c.fillStyle = 'rgba(' + rr + ',' + gg + ',' + bb + ',' + (a * k) + ')'; c.beginPath(); c.arc(x, y, r * f, 0, Math.PI * 2); c.fill(); });
  };
  const mix = (a, b, t) => {
    const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const A = p(a), B = p(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  // A 50% checkerboard of two colours on the low-res pixel grid
  const checker = (x, y, w, h, a, b) => {
    for (let yy = y; yy < y + h; yy += 2) for (let xx = x; xx < x + w; xx += 2) rect(xx, yy, 2, 2, ((xx + yy) / 2) % 2 ? a : b);
  };
  // Fill a shape with texture without spilling outside it
  const inside = (pts, fn) => { c.save(); c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.clip(); fn(); c.restore(); };
  // A dark one-pixel line along a shape's top edge, so it reads against what's behind it
  const edge = (pts, col) => { c.strokeStyle = col; c.lineWidth = 2; c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => c.lineTo(p[0], p[1])); c.stroke(); if (/^#/.test(col)) REG.add(col.toLowerCase()); };
  let SKYLOW = '#d8eef2';                      // the horizon colour, for haze
  // Lighten (+) or darken (−) a #rrggbb colour
  const shade = (hex, amt) => {
    if (typeof hex !== 'string' || hex[0] !== '#' || hex.length !== 7) return hex;
    const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
    return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
  };
  const lum = (hex) => { if (typeof hex !== 'string' || hex[0] !== '#') return 0; const n = parseInt(hex.slice(1, 7), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
  // Little pixel clouds: a few stacked puffs
  const cloud = (x, y, s) => {
    const puffs = [[0, 0, 10], [9, -3, 8], [17, 0, 9], [6, 2, 11]];
    fill('#c4d2e0'); puffs.forEach(([dx, dy, r]) => { c.beginPath(); c.ellipse(x + dx * s, y + (dy + 2) * s, r * s, r * s * 0.55, 0, 0, Math.PI * 2); c.fill(); });   // shaded underside
    fill('#f6f8fa'); puffs.forEach(([dx, dy, r]) => { c.beginPath(); c.ellipse(x + dx * s, y + dy * s, r * s, r * s * 0.5, 0, 0, Math.PI * 2); c.fill(); });
  };
  // Sky: five flat bands from top to horizon, joined by checkerboard rows
  const sky = (top, bottom, to) => {
    to = to || H; SKYLOW = bottom;
    const N = 5, bh = Math.ceil(to / N / 2) * 2;
    for (let i = 0; i < N; i++) rect(0, i * bh, W, i === N - 1 ? to - i * bh : bh, mix(top, bottom, i / (N - 1)));
    for (let i = 1; i < N; i++) checker(0, i * bh - 2, W, 2, mix(top, bottom, (i - 1) / (N - 1)), mix(top, bottom, i / (N - 1)));
    if (to < H) rect(0, to, W, H - to, bottom);                       // no gaps below the horizon
    if (lum(top) > 0.45 && to > 35) {                // daytime skies get a few clouds
      const seed = Math.round(lum(top) * 100 + lum(bottom) * 37);
      for (let i = 0; i < 3; i++) cloud(20 + i * 100 + hash(seed + i) * 60, 8 + hash(seed + i + 9) * Math.min(18, to * 0.25), 0.8 + hash(seed + i + 3) * 0.4);
    }
  };
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const ridge = (base, amp, freq, col, seed) => {
    // (drawn twice: a lighter crest line gives hills a lit edge)
    fill(shade(col, 0.18)); c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 2) c.lineTo(x, base - 1.5 - amp * (0.5 + 0.5 * Math.sin(x * freq + seed)) - amp * 0.3 * Math.sin(x * freq * 2.3 + seed * 2));
    c.lineTo(W, H); c.closePath(); c.fill();
    fill(col); c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 2) c.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x * freq + seed)) - amp * 0.3 * Math.sin(x * freq * 2.3 + seed * 2));
    c.lineTo(W, H); c.closePath(); c.fill();
  };
  const peak = (x, base, w, h, col, snow) => {
    poly([[x - w / 2, base], [x, base - h], [x + w / 2, base]], col);
    poly([[x, base - h], [x + w / 2, base], [x + w * 0.08, base]], shade(col, -0.3));      // the shadowed face
    poly([[x, base - h], [x - w * 0.18, base - h * 0.45], [x - w * 0.08, base - h * 0.5]], shade(col, 0.15));   // a lit ridge
    if (snow) poly([[x - w * 0.14, base - h * 0.72], [x, base - h], [x + w * 0.14, base - h * 0.72], [x + w * 0.04, base - h * 0.66], [x - w * 0.05, base - h * 0.7]], snow);
  };
  const roundTree = (x, y, r, col) => { rect(x - 1, y, 2, r, '#4a3020'); circ(x, y, r, col); };
  const pine = (x, y, h, col) => { poly([[x - h * 0.3, y], [x, y - h], [x + h * 0.3, y]], col); };
  // Rock / stone texture: little darker and lighter pixels scattered over an area
  const haze = (col, t) => mix(col, SKYLOW, t);             // far things fade into the sky
  const speckle = (x, y, w, h, col, n, seed) => { fill(col); for (let i = 0; i < n; i++) c.fillRect(Math.round(x + hash(i + (seed || 0)) * w), Math.round(y + hash(i * 3 + 7 + (seed || 0)) * h), 2, 2); };
  const stars = (n, maxY) => { for (let i = 0; i < n; i++) rect(Math.round(hash(i * 3) * W / 2) * 2, Math.round(hash(i * 7) * maxY / 2) * 2, 2, 2, i % 4 ? '#9a96a0' : '#f0eef0'); };

  function green(key) {   // seasonal palette for green lands
    return Scene.palette(key || 'shire', seasonOf(currentMonth()));
  }

  // ── the pictures ────────────────────────────────────────────────
  const DRAW = {
    'Brandywine River': () => {
      const p = green('river');
      sky(p.sky[0], p.sky[1], 60); ridge(58, 6, 0.03, p.far, 1);
      rect(0, 58, W, 52, p.ground);
      rect(0, 70, W, 24, '#5a7a8a'); rect(0, 72, W, 1, 'rgba(255,255,255,0.3)');      // the broad brown-grey river
      [[40, 0], [70, 0], [100, 0]].forEach(([x]) => { rect(x - 14, 64, 28, 8, '#9a9488'); ell(x, 80, 10, 8, '#5a7a8a'); });  // the Bridge's arches
      rect(24, 62, 92, 4, '#b0aa9c');
      rect(210, 80, 40, 6, '#7a5a30'); rect(212, 74, 2, 6, '#5a3a1a'); rect(246, 74, 2, 6, '#5a3a1a');   // the Bucklebury ferry
      c.strokeStyle = '#3a2a1a'; c.lineWidth = 1; c.beginPath(); c.moveTo(150, 68); c.lineTo(320, 68); c.stroke();
      for (let i = 0; i < 9; i++) roundTree(160 + i * 18, 56, 5, p.leaf ? p.leaf[i % p.leaf.length] : p.near);
    },
    'Bree': () => {
      const p = green('plains');
      sky(p.sky[0], p.sky[1], 62);
      ridge(62, 8, 0.02, haze('#6a7a5a', 0.5), 11);
      rect(0, 70, W, 40, p.ground);
      const hillPts = [[110, 92], [150, 56], [210, 40], [270, 46], [320, 60], [320, 92]];
      poly(hillPts, p.mid); inside(hillPts, () => { poly([[210, 40], [270, 46], [320, 60], [320, 92], [250, 92]], shade(p.mid, -0.2)); speckle(110, 40, 210, 52, shade(p.mid, -0.15), 30, 4); });
      edge(hillPts.slice(0, 5), shade(p.mid, -0.45));                                      // Bree-hill
      [[156, 62], [178, 54], [200, 48], [224, 48], [246, 52], [190, 66], [216, 62], [240, 66], [268, 58]].forEach(([x, y], i) => {   // houses climbing the hill
        rect(x, y, 14, 9, '#d8c8a0'); rect(x + 10, y, 4, 9, '#b8a880'); poly([[x - 2, y], [x + 7, y - 6], [x + 16, y]], i % 2 ? '#5a2418' : '#3e3446'); edge([[x - 2, y], [x + 7, y - 6], [x + 16, y]], '#1e1a22');
        rect(x + 3, y + 3, 3, 3, '#fcd25a'); });
      // the Prancing Pony: three storeys of light by the road
      rect(44, 54, 56, 36, '#d8c8a0'); rect(86, 54, 14, 36, '#b8a880');
      poly([[38, 54], [72, 36], [106, 54]], '#5a3a22'); poly([[72, 36], [106, 54], [92, 54]], '#3a2418');
      rect(52, 30, 4, 12, '#6e6a74');                                                       // chimney
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) rect(50 + k * 12, 58 + r * 10, 6, 6, r === 2 && k === 1 ? '#5a3a22' : '#fcd25a');
      rect(102, 62, 2, 14, '#3a2418'); rect(104, 62, 10, 8, '#e8e0b0'); rect(106, 64, 6, 4, '#b4824a');   // the sign of the pony
      rect(0, 84, 40, 6, '#3e6a2e'); rect(120, 84, 200, 6, '#3e6a2e'); rect(0, 90, 40, 2, '#5a3a22'); rect(120, 90, 200, 2, '#5a3a22');   // the hedge and dike
      rect(112, 74, 4, 18, '#3a2418'); rect(140, 74, 4, 18, '#3a2418'); rect(112, 74, 32, 3, '#3a2418');   // the west gate
      for (let x = 116; x < 140; x += 4) rect(x, 78, 2, 14, '#5a3a22');
      rect(0, 96, W, 6, '#b49a68'); rect(0, 96, W, 2, '#c8b080');                           // the Road
    },
    'Weathertop': () => {
      const p = green('plains');
      sky(p.sky[0], p.sky[1], 72);
      ridge(72, 12, 0.025, haze('#6a7a6a', 0.5), 2);                                       // the Weather Hills running north
      rect(0, 78, W, 32, p.ground);
      const hill = '#71804a', hillPts = [[40, 102], [110, 50], [134, 32], [160, 26], [186, 30], [214, 50], [292, 102]];
      poly(hillPts, hill);                                                                  // Amon Sûl: a great green cone, bald on top
      inside(hillPts, () => {
        poly([[160, 26], [186, 30], [214, 50], [292, 102], [190, 102], [176, 50]], shade(hill, -0.28));   // its shadowed east side
        poly([[134, 32], [110, 50], [40, 102], [62, 102], [118, 54]], shade(hill, 0.16));           // sun on the west slope
        speckle(40, 40, 250, 62, shade(hill, -0.14), 46, 1);                              // tussocks
        speckle(60, 50, 230, 50, '#8a8a80', 12, 2);                                       // grey stones in the grass
      });
      edge([[40, 102], [110, 50], [134, 32], [160, 26], [186, 30], [214, 50], [292, 102]], shade(hill, -0.5));
      c.strokeStyle = '#c2aa72'; c.lineWidth = 2; c.beginPath();                            // the path winding up
      c.moveTo(70, 102); c.lineTo(120, 90); c.lineTo(96, 78); c.lineTo(130, 62); c.lineTo(118, 50); c.lineTo(140, 36); c.stroke(); REG.add('#c2aa72');
      for (let i = 0; i < 12; i++) {                                                        // the broken ring of the watch-tower
        const x = 134 + i * 4.5, h = [8, 6, 10, 4, 0, 6, 12, 8, 4, 0, 6, 8][i];
        if (h) { rect(x, 28 - h, 4, h, '#b8b6ae'); rect(x + 2, 28 - h, 2, h, '#7a7882'); rect(x, 28 - h, 4, 2, '#d8d6ce'); }
      }
      rect(132, 26, 58, 4, '#9a9890');
      ell(92, 96, 18, 5, shade(p.ground, -0.3)); rect(90, 94, 4, 2, '#4a72a8');            // the dell under the hill, with its spring
      rect(0, 104, W, 4, '#b49a68'); rect(0, 104, W, 2, '#c8b080');                         // the East Road
      [[60, 20], [74, 16]].forEach(([x, y]) => { rect(x, y, 2, 2, '#2e2a33'); rect(x + 2, y + 2, 2, 2, '#2e2a33'); rect(x + 4, y, 2, 2, '#2e2a33'); });   // crows
    },
    'Hoarwell River': () => {
      const p = green('river');
      sky(p.sky[0], p.sky[1], 50); ridge(52, 12, 0.03, p.far, 3);
      poly([[0, 50], [124, 60], [124, 110], [0, 110]], '#7a7a6a'); poly([[196, 60], [320, 50], [320, 110], [196, 110]], '#6a6458');   // the gorge walls, lit and shaded
      speckle(0, 56, 120, 54, '#5a5a4e', 50, 8); speckle(200, 56, 120, 54, '#4e4a40', 50, 9);
      for (let y = 66; y < 110; y += 8) { rect(0, y, 120 - (y - 60) * 0.3, 1, '#5a5a4e'); rect(200 + (y - 60) * 0.3, y, 120, 1, '#4e4a40'); }   // rock strata
      rect(120, 72, 80, 38, '#2e4a7a'); for (let y = 76; y < 110; y += 5) rect(124 + (y * 7) % 30, y, 18, 1, '#7aa6d0');   // the Hoarwell, running fast
      rect(108, 56, 104, 6, '#a8a8a4'); rect(108, 56, 104, 1, '#dcdcd6');                     // the Last Bridge
      [134, 160, 186].forEach(x => { rect(x - 13, 62, 26, 12, '#8a8a8a'); ell(x, 74, 10, 9, '#2e4a7a'); rect(x - 13, 62, 2, 12, '#6e6a74'); });
      for (let x = 110; x < 210; x += 6) rect(x, 53, 2, 3, '#a8a8a4');                        // its parapet
      [[30, 54], [60, 58], [250, 56], [290, 54]].forEach(([x, y]) => pine(x, y, 12, p.near));
    },
    'Trollshaws': () => {
      const p = green('forest');
      sky(p.sky[0], p.sky[1], 50); ridge(52, 14, 0.03, p.mid, 9);
      rect(0, 62, W, 48, p.ground);
      ell(160, 90, 90, 18, p.ground === '#e6ecef' ? '#d8dee2' : '#6a7a4a');                // a clearing
      const troll = (x, s) => {                                                            // turned to stone, long ago
        ell(x, 78 - 14 * s, 10 * s, 16 * s, '#8a8a82'); circ(x + 2 * s, 56 - 14 * s, 6 * s, '#8a8a82');
        rect(x - 9 * s, 88 - 8 * s, 6 * s, 10 * s, '#7a7a72'); rect(x + 3 * s, 88 - 8 * s, 6 * s, 10 * s, '#7a7a72');
        fill('rgba(90,110,60,0.6)'); c.fillRect(x - 4 * s, 64 - 14 * s, 3, 5); c.fillRect(x + 5 * s, 72 - 14 * s, 2, 4);   // moss
      };
      troll(120, 1); troll(160, 1.15); troll(200, 0.95);
      for (let i = 0; i < 8; i++) pine(i * 44 + (i % 2 ? 10 : 0), 66, 22, p.near);
    },
    'Ford of Bruinen': () => {
      const p = green('river');
      sky(p.sky[0], p.sky[1], 55); ridge(55, 14, 0.025, '#6a7a8a', 4);
      rect(0, 55, W, 55, p.ground);
      rect(0, 74, W, 18, '#4a6a8a');
      for (let i = 0; i < 9; i++) {                                                        // white crests like horses' manes
        const x = 20 + i * 34;
        poly([[x, 76], [x + 8, 68], [x + 14, 70], [x + 18, 76]], 'rgba(240,245,255,0.9)');
      }
      for (let i = 0; i < 6; i++) pine(30 + i * 52, 72, 16, p.near);
    },
    'Rivendell': () => {
      const p = green('forest');
      sky(p.sky[0], p.sky[1], 50);
      poly([[0, 0], [112, 0], [86, 110], [0, 110]], '#5a6a5a'); poly([[208, 0], [320, 0], [320, 110], [236, 110]], '#5a6a5a');   // the valley walls
      poly([[70, 0], [112, 0], [86, 110], [60, 110]], '#4a5a4a'); poly([[208, 0], [250, 0], [262, 110], [236, 110]], '#6e7e6a');   // light and shadow on the cliffs
      speckle(0, 0, 100, 110, '#4a5a4a', 45, 3); speckle(220, 0, 100, 110, '#7e8e7a', 45, 4);
      [[20, 30], [44, 58], [270, 40], [292, 70], [250, 86]].forEach(([x, y]) => pine(x, y, 14, p.near));   // pines on the ledges
      rect(80, 70, 160, 40, p.ground);
      [[96, 4, 70], [224, 2, 74], [106, 26, 46]].forEach(([x, y, h]) => {                   // waterfalls, with mist at the foot
        rect(x, y, 4, h, '#dce8f0'); rect(x + 1, y, 1, h, '#ffffff'); glow(x + 2, y + h, 14, 'rgba(255,255,255,0.6)'); });
      rect(124, 50, 72, 22, '#e8e0c8'); poly([[118, 50], [160, 32], [202, 50]], '#8a5a30'); poly([[160, 32], [202, 50], [182, 50]], '#6a4424');   // the Last Homely House
      [132, 146, 160, 174, 188].forEach(x => { rect(x - 1, 52, 2, 20, '#c8c0a8'); });         // slender columns
      [138, 152, 166, 180].forEach(x => { rect(x, 56, 6, 10, '#7a5a3a'); rect(x + 1, 58, 4, 6, '#fcd25a'); glow(x + 3, 61, 8, 'rgba(255,210,100,0.35)'); });
      rect(0, 96, W, 14, '#4a6a8a'); rect(0, 97, W, 1, '#7aa6d0');                          // the Bruinen below
      for (let i = 0; i < 6; i++) pine(92 + i * 27, 74, 15, p.near);
    },
    'Redhorn Gate': () => {
      sky('#7a9ab0', '#c8d4dc', 70);
      peak(170, 100, 240, 95, '#8a4a3a', '#f4f4f8');                                         // Caradhras, the Redhorn
      peak(50, 100, 140, 60, '#6a6a70', '#e8ecf0'); peak(290, 100, 140, 55, '#6a6a70', '#e8ecf0');
      rect(0, 96, W, 14, '#7a7a68');
      c.strokeStyle = '#5a4a3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(40, 110); c.lineTo(120, 92); c.lineTo(150, 80); c.lineTo(190, 70); c.stroke();   // the path up
    },
    'Caradhras Pass': () => {
      sky('#8a98a8', '#e0e6ea', 110);
      peak(80, 110, 200, 100, '#7a7a84', '#f4f6f8'); peak(250, 110, 200, 90, '#6a6a74', '#f0f2f4');
      rect(0, 90, W, 20, '#eef2f4');
      fill('rgba(255,255,255,0.8)'); for (let i = 0; i < 80; i++) c.fillRect(Math.round(hash(i) * W), Math.round(hash(i + 50) * H), 2, 1);   // blizzard
    },
    'West-gate of Moria': () => {
      sky('#4a5a6a', '#8a9aa8', 40);
      rect(0, 0, W, 76, '#3a3a40'); rect(0, 40, W, 2, '#4a4a52');                           // the sheer cliff
      c.strokeStyle = 'rgba(220,230,255,0.9)'; c.lineWidth = 1.5;                         // the doors, drawn in faint silver lines
      c.beginPath(); c.moveTo(130, 76); c.lineTo(130, 36); c.arc(160, 36, 30, Math.PI, 0); c.lineTo(190, 76); c.stroke();
      c.beginPath(); c.moveTo(160, 76); c.lineTo(160, 34); c.stroke();
      circ(160, 30, 3, 'rgba(230,235,255,0.95)'); glow(160, 40, 40, 'rgba(200,210,255,0.25)');
      roundTree(108, 62, 9, '#2a4a2a'); roundTree(212, 62, 9, '#2a4a2a');                   // the two holly trees
      rect(0, 76, W, 34, '#1a2228'); rect(0, 78, W, 1, 'rgba(255,255,255,0.15)');           // the dark still lake
      c.strokeStyle = '#2a3a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(260, 110); c.quadraticCurveTo(250, 86, 270, 80); c.stroke();   // …something in the water
    },
    'Khazad-dûm': () => {
      rect(0, 0, W, H, '#0a0908');
      rect(0, 84, W, 26, '#1a1612'); for (let x = 0; x < W; x += 16) rect(x, 84, 2, 26, '#100e0c');   // the polished floor
      const pillar = (x, w, col, lit) => {                                                  // pillars carved like great trees of stone
        rect(x - w / 2, 0, w, 86, col); rect(x - w / 2 - 3, 80, w + 6, 6, col);
        poly([[x - w / 2, 10], [x - w / 2 - 8, 0], [x + w / 2 + 8, 0], [x + w / 2, 10]], col);
        if (lit) rect(x - w / 2, 0, 2, 86, lit);
      };
      for (let i = 0; i < 10; i++) pillar(16 + i * 34, 6, '#161210');                       // the far rows, lost in darkness
      for (let i = 0; i < 6; i++) pillar(20 + i * 58, 12, '#221c16', i < 2 ? '#4a3420' : null); // the near row
      rect(280, 40, 24, 44, '#3a0e06'); glow(292, 62, 30, 'rgba(220,70,20,0.6)'); rect(286, 46, 12, 38, '#8a2a10');   // a red light, far off: the doors toward the Bridge
      rect(56, 66, 2, 18, '#5a3a22'); rect(55, 62, 4, 4, '#ff9a30'); rect(56, 60, 2, 2, '#fcd25a'); glow(57, 64, 22, 'rgba(255,170,70,0.55)');   // your torch
      [[44, 84], [66, 84], [78, 84]].forEach(([x, y]) => { rect(x, y - 10, 4, 10, '#2e2a33'); rect(x, y - 13, 4, 3, '#4a4652'); });   // the Fellowship, very small
      rect(0, 104, W, 6, '#0e0c0a');
    },
    'Glanduin': () => {
      const p = green('river');
      sky(p.sky[0], p.sky[1], 58);
      [[40, 120, 46], [120, 140, 52], [220, 160, 58], [300, 120, 44]].forEach(([x, w, h]) => peak(x, 62, w, h, haze('#5a6478', 0.35), haze('#f0eef0', 0.15)));   // the Misty Mountains, far off
      rect(0, 60, W, 50, p.ground);
      ridge(70, 6, 0.03, shade(p.ground, -0.12), 3);
      c.strokeStyle = '#4a72a8'; c.lineWidth = 8; c.beginPath(); c.moveTo(0, 96); c.bezierCurveTo(90, 74, 190, 106, 320, 82); c.stroke();   // the swift Glanduin
      c.strokeStyle = '#7aa6d0'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 93); c.bezierCurveTo(90, 71, 190, 103, 320, 79); c.stroke(); REG.add('#4a72a8'); REG.add('#7aa6d0');
      const holly = (x, y, s) => { rect(x - 1, y, 3, 8 * s, '#4a3020'); circ(x, y - 2 * s, 7 * s, '#1e3a24'); circ(x - 3 * s, y - 4 * s, 3 * s, '#2e5a2e'); rect(x + 2, y - 5 * s, 2, 2, '#c83a2a'); rect(x - 4, y, 2, 2, '#c83a2a'); };
      holly(36, 74, 1.1); holly(250, 72, 1); holly(284, 78, 1.2); holly(70, 70, 0.8);    // the holly-trees of Hollin
      rect(140, 54, 6, 22, '#b0aca0'); rect(176, 58, 6, 18, '#b0aca0'); rect(144, 54, 2, 22, '#8a867a'); rect(180, 58, 2, 18, '#8a867a');   // a broken Elven arch
      poly([[138, 54], [150, 46], [162, 44], [166, 48], [148, 56]], '#b0aca0');
      rect(150, 74, 10, 4, '#8a867a'); rect(186, 72, 6, 4, '#8a867a');                       // fallen stones
    },
    'Fords of Isen': () => {
      const p = green('plains');
      sky(p.sky[0], p.sky[1], 60);
      [[40, 110, 50], [110, 120, 40]].forEach(([x, w, h]) => peak(x, 64, w, h, haze('#5a6478', 0.35), haze('#f0eef0', 0.15)));   // the last of the Misty Mountains
      rect(62, 20, 4, 44, '#1a1a20'); rect(58, 22, 2, 8, '#1a1a20'); rect(68, 22, 2, 8, '#1a1a20');   // Orthanc, black, far up the valley
      fill('rgba(70,70,80,0.5)'); c.beginPath(); c.ellipse(70, 14, 14, 5, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(84, 8, 12, 4, 0, 0, Math.PI * 2); c.fill();   // and smoke over Isengard
      rect(0, 60, W, 50, p.ground);
      ridge(66, 4, 0.03, shade(p.ground, -0.12), 12);
      rect(0, 78, W, 18, '#4a72a8'); checker(0, 78, W, 2, '#4a72a8', '#7aa6d0');              // the wide, shallow Isen
      for (let i = 0; i < 6; i++) rect(14 + i * 52, 84 + (i % 2) * 4, 16, 2, '#7aa6d0');
      ell(160, 86, 40, 8, '#c2aa72'); ell(160, 84, 34, 5, p.mid);                             // the eyot in mid-stream
      [[150, 76], [164, 74], [176, 78]].forEach(([x, y]) => { rect(x, y, 2, 8, '#8a8a8a'); poly([[x - 4, y + 2], [x + 1, y - 8], [x + 6, y + 2]], '#6e6a74'); });   // spears of the fallen, set in a mound
      for (let i = 0; i < 8; i++) { const x = 24 + i * 38; if (x > 116 && x < 204) continue; ell(x, 90, 7, 3, '#9a96a0'); ell(x, 89, 6, 2, '#c8c6cc'); }   // the stepping-stones
    },
    'Lothlórien': () => {
      const p = green('forest');
      const wint = seasonOf(currentMonth()) === 'winter', gold = wint ? '#d8b040' : '#e8c850', goldD = '#b49030', goldL = '#fce890';
      sky('#b8d0b0', '#f0e8c0', 110);
      for (let i = 0; i < 9; i++) { const x = i * 40 + 10; rect(x, 30, 6, 80, '#d8dcd8'); circ(x + 3, 26, 22, '#dcd0a0'); }   // the far wood, pale in the haze
      rect(0, 92, W, 18, '#d8c070'); speckle(0, 94, W, 14, '#b49030', 50, 3);                  // a floor of fallen gold
      for (let i = 0; i < 40; i++) rect(hash(i + 20) * W, 96 + hash(i + 5) * 12, 2, 2, i % 3 ? '#f8f8f4' : '#fcd25a');   // niphredil and elanor
      const mallorn = (x, w) => {                                                            // silver-grey trunks, golden crowns
        rect(x - w / 2, 22, w, 76, '#c8ccd0'); rect(x - w / 2, 22, 3, 76, '#e8ecef'); rect(x + w / 2 - 3, 22, 3, 76, '#9a9ea8');
        rect(x - w / 2 - 4, 96, w + 8, 4, '#9a9ea8');
        [[0, 0, 26], [-20, 8, 16], [20, 8, 16], [-10, -10, 14], [12, -10, 14]].forEach(([dx, dy, r]) => ell(x + dx, 18 + dy, r, r * 0.55, gold));
        [[-14, 4], [10, -4], [22, 10], [-24, 12], [0, 14]].forEach(([dx, dy]) => rect(x + dx, 18 + dy, 4, 2, goldD));
        [[-6, -8], [14, 0], [-18, 2]].forEach(([dx, dy]) => rect(x + dx, 18 + dy, 4, 2, goldL));
      };
      mallorn(40, 14); mallorn(140, 18); mallorn(250, 16);
      [[140, 50], [250, 60]].forEach(([x, y]) => { rect(x - 22, y, 44, 4, '#a08050'); rect(x - 22, y - 6, 2, 6, '#a08050'); rect(x + 20, y - 6, 2, 6, '#a08050');   // flets in the boughs
        rect(x - 14, y - 4, 2, 2, '#fff8d0'); rect(x + 12, y - 4, 2, 2, '#fff8d0'); glow(x - 13, y - 3, 6, 'rgba(255,250,200,0.8)'); });
      rect(256, 64, 2, 32, '#e8ecef');                                                         // a ladder of grey rope
    },
    'Argonath': () => {
      sky('#8aaccc', '#dce8ec', 70);
      ridge(70, 6, 0.05, haze('#4a5a6a', 0.4), 4);                                         // the hills about Nen Hithoel
      rect(150, 46, 20, 24, haze('#5a6a5a', 0.3)); poly([[148, 46], [160, 30], [172, 46]], haze('#5a6a5a', 0.3));   // Tol Brandir, far down the lake
      const cl = [[0, 0], [84, 0], [100, 110], [0, 110]], cr = [[236, 0], [320, 0], [320, 110], [220, 110]];
      poly(cl, '#6e6a74'); poly(cr, '#5a5660');
      inside(cl, () => { for (let y = 8; y < 110; y += 12) rect(0, y, 100, 2, '#5a5660'); speckle(0, 0, 100, 110, '#8a8a94', 30, 2); });
      inside(cr, () => { for (let y = 14; y < 110; y += 12) rect(220, y, 100, 2, '#4a4652'); speckle(220, 0, 100, 110, '#6e6a74', 30, 3); });
      rect(0, 84, W, 26, '#2e4a7a'); for (let i = 0; i < 9; i++) rect(20 + i * 34, 90 + (i % 3) * 6, 14, 2, '#4a72a8');   // the Anduin, running fast between
      const king = (x, d) => {                                                             // the Pillars of the Kings
        const st = '#a8a8a4', sd = '#7a7a84', hi = '#c8c8c4';
        rect(x - 14, 76, 28, 12, sd); rect(x - 14, 76, 28, 2, st);                          // pedestal in the water
        poly([[x - 12, 76], [x - 9, 30], [x + 9, 30], [x + 12, 76]], st);                   // robed body
        poly([[x + d * 2, 30], [x + d * 9, 30], [x + d * 12, 76], [x + d * 4, 76]], d > 0 ? sd : hi);
        rect(x - 6, 16, 12, 14, st); rect(x - 6, 22, 12, 2, sd);                              // helmed head
        for (let k = 0; k < 3; k++) rect(x - 6 + k * 5, 12, 2, 4, st);                       // crown
        poly([[x - d * 8, 32], [x - d * 22, 26], [x - d * 26, 8], [x - d * 20, 6], [x - d * 16, 22], [x - d * 6, 26]], st);   // left arm raised, palm out in warning
        rect(x - d * 28, 0, 10, 10, st); rect(x - d * 28, 0, 10, 2, hi);
        rect(x + d * 12, 34, 2, 44, '#5a5660'); poly([[x + d * 12, 32], [x + d * 22, 38], [x + d * 12, 46]], sd);   // an axe in the right
        rect(x - 4, 40, 8, 2, sd); rect(x - 2, 50, 4, 2, sd);                                // carved folds
      };
      king(110, -1); king(210, 1);
      poly([[146, 100], [174, 100], [170, 104], [150, 104]], '#7a5a3a'); rect(156, 96, 2, 4, '#3a3040'); rect(164, 96, 2, 4, '#3a3040');   // your boat, very small
    },
    'Entwash': () => {
      const p = green('marsh');
      sky(p.sky[0], p.sky[1], 52);
      peak(240, 56, 140, 26, haze('#5a6478', 0.45), haze('#f0eef0', 0.2)); peak(310, 56, 100, 20, haze('#5a6478', 0.45));   // the White Mountains, far south
      rect(0, 52, W, 58, p.ground);
      const ch = [[60, 0.0], [70, 0.7], [82, 1.6], [96, 2.4]];
      ch.forEach(([y, ph], i) => { c.strokeStyle = '#4a72a8'; c.lineWidth = 3 + i * 1.5; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= W; x += 8) c.lineTo(x, y + Math.sin(x * 0.03 + ph) * (3 + i * 1.5)); c.stroke(); });   // the Entwash, splitting into a hundred channels
      REG.add('#4a72a8');
      for (let i = 0; i < 18; i++) { const x = 8 + hash(i + 1) * 300, y = 64 + hash(i + 2) * 40;   // reed-beds
        for (let k = 0; k < 4; k++) rect(x + k * 2, y - 6 - (k % 2) * 2, 2, 6 + (k % 2) * 2, k % 2 ? shade(p.near, 0.2) : p.near); rect(x + 2, y - 10, 2, 2, '#8a5a30'); }
      const willow = (x, y) => { rect(x - 2, y - 14, 4, 14, '#5a3a22'); ell(x, y - 18, 14, 8, '#6a9a3a'); for (let k = -12; k <= 12; k += 4) rect(x + k, y - 16, 2, 10 + (k % 8 === 0 ? 4 : 0), '#4a7a34'); };
      willow(40, 70); willow(270, 76);
      rect(180, 70, 2, 8, '#6e6a74'); rect(176, 64, 6, 6, '#9a96a0'); rect(176, 62, 2, 2, '#9a96a0'); rect(172, 64, 4, 2, '#e8c050');   // a heron, fishing
    },
    'Fangorn': () => {
      rect(0, 0, W, H, '#14241a');
      for (let i = 0; i < 10; i++) { const x = 8 + i * 34; rect(x, 0, 10, 100, '#1e3424'); }      // trunks far back in the gloom
      fill('rgba(200,220,150,0.18)'); poly([[180, 0], [204, 0], [250, 110], [214, 110]], 'rgba(200,220,150,0.16)');   // a shaft of light
      rect(0, 96, W, 14, '#2a3a24'); speckle(0, 98, W, 12, '#3a4a2a', 40, 6);
      const tree = (x, s) => {                                                              // old, twisted, bearded with moss
        const pts = [[x - 12 * s, 110], [x - 7 * s, 60], [x - 14 * s, 26], [x - 22 * s, 6], [x - 10 * s, 18], [x - 2 * s, 0], [x + 4 * s, 20], [x + 16 * s, 4], [x + 9 * s, 34], [x + 7 * s, 70], [x + 13 * s, 110]];
        poly(pts, '#4a3424'); inside(pts, () => { rect(x + 2 * s, 0, 14 * s, 110, '#3a2818'); for (let y = 10; y < 110; y += 9) rect(x - 10 * s, y, 6, 2, '#5a4030'); });
        edge(pts, '#1e140c');
        for (let k = 0; k < 4; k++) { const mx = x - 8 * s + k * 5 * s, my = 34 + (k % 2) * 10; rect(mx, my, 3, 14 + k * 3, '#7a8a50'); rect(mx, my, 3, 4, '#9aaa60'); }   // trailing beards of moss
        rect(x - 18 * s, 100, 8 * s, 4, '#4a3424'); rect(x + 10 * s, 100, 8 * s, 4, '#4a3424');   // roots
      };
      tree(30, 1); tree(110, 1.2); tree(230, 1.1); tree(300, 0.9);
      rect(166, 66, 4, 2, '#d8e0a0'); rect(176, 66, 4, 2, '#d8e0a0'); rect(166, 64, 14, 2, '#3a2818');   // …are those eyes, in that bark?
    },
    'Edoras': () => {
      const p = green('plains');
      sky(p.sky[0], p.sky[1], 60);
      peak(60, 62, 160, 44, '#8a8a8a', '#f0eef0'); peak(250, 62, 180, 50, '#7a7a84', '#f0eef0');   // the White Mountains behind
      rect(0, 60, W, 50, p.ground);
      ell(170, 96, 96, 42, '#6a9a3a'); ell(190, 100, 70, 30, '#4a7a34');                    // the green hill of Edoras
      rect(96, 80, 148, 3, '#5a3a22'); for (let x = 98; x < 244; x += 4) rect(x, 76, 2, 5, '#5a3a22');   // stockade
      [[112, 72], [130, 66], [210, 66], [226, 72], [122, 80], [218, 80]].forEach(([x, y]) => {   // houses of the Rohirrim
        rect(x, y, 14, 8, '#b4824a'); poly([[x - 2, y], [x + 7, y - 6], [x + 16, y]], '#8a5a30'); rect(x + 5, y + 3, 3, 5, '#3a2418'); });
      rect(144, 46, 52, 16, '#a8783a'); rect(144, 46, 52, 2, '#8a5a30');                    // Meduseld
      poly([[138, 46], [170, 30], [202, 46]], '#e0c050'); poly([[170, 30], [202, 46], [186, 46]], '#b4824a');   // its golden roof
      rect(166, 52, 8, 10, '#5a3a22'); glow(170, 38, 26, 'rgba(255,220,120,0.45)');
      rect(190, 20, 1, 12, '#3a2418'); rect(191, 20, 7, 4, '#2e5a2e'); rect(192, 21, 2, 1, '#f0eef0');   // the white horse on green
      rect(0, 104, W, 6, '#a8905a');
    },
    'Minas Tirith': () => {
      sky('#9ab4cc', '#e4e6e8', 70);
      peak(262, 112, 220, 104, '#7a7a84', '#f0eef0');                                     // Mount Mindolluin behind
      rect(0, 92, W, 18, '#6a9a3a'); speckle(0, 94, W, 14, '#4a7a34', 40, 5);              // the Pelennor fields
      for (let i = 0; i < 7; i++) {                                                         // seven white walls, one above another
        const w = 156 - i * 19, y = 92 - i * 9, x0 = 150 - w / 2;
        rect(x0, y - 8, w, 9, i % 2 ? '#dcdcd6' : '#f0eef0');
        rect(x0, y - 8, w, 1, '#a8a8a4');                                                    // the wall's top edge
        for (let x = x0; x < x0 + w - 2; x += 4) rect(x, y - 10, 2, 2, '#dcdcd6');          // battlements
        for (let x = x0 + 6; x < x0 + w - 6; x += 11) rect(x, y - 5, 2, 3, '#6e6a74');        // windows
        rect(x0 + w - 6, y - 8, 6, 9, '#c8c6cc');                                            // the shadowed side
      }
      poly([[150, 92], [174, 38], [162, 92]], '#c8c6cc');                                     // the great prow of rock
      rect(147, 10, 6, 30, '#f8f8f4'); rect(152, 10, 1, 30, '#c8c6cc');                       // the White Tower
      poly([[145, 10], [150, 2], [155, 10]], '#f8f8f4');
      rect(150, 0, 1, 4, '#4a4652'); rect(151, 0, 4, 2, '#1e1a22');                           // the black banner
      rect(140, 84, 20, 8, '#3a3a40'); rect(142, 86, 16, 6, '#1e1a22');                       // the Great Gate
    },
    'Dead Marshes': () => {
      sky('#5a6258', '#a8aa98', 50);
      ridge(52, 6, 0.04, haze('#2e2a33', 0.5), 8);                                         // the Ephel Dúath, a dark line far east
      rect(0, 52, W, 58, '#4a5040');
      for (let y = 58; y < 110; y += 10) rect(0, y, W, 2, '#3e4436');                       // sodden ground in bands
      for (let i = 0; i < 9; i++) { const x = 18 + i * 36, y = 70 + (i % 3) * 12;            // still pools…
        ell(x, y, 15, 4, '#1e2422'); ell(x, y - 1, 13, 2, '#2e3a36');
        rect(x - 3, y - 1, 6, 2, '#6a7a6a'); rect(x - 2, y - 1, 1, 1, '#1e2422');          // …and pale faces under the water
        rect(x + 4, y - 8, 2, 2, '#e8ffe0'); glow(x + 5, y - 7, 7, 'rgba(210,240,190,0.7)'); }   // the candles of corpses
      fill('rgba(200,206,190,0.35)'); for (let k = 0; k < 3; k++) c.fillRect(0, 62 + k * 16, W, 4);   // creeping mist
      for (let i = 0; i < 40; i++) rect(hash(i) * W, 56 + hash(i + 3) * 50, 2, 6, i % 2 ? '#2e3428' : '#5a6248');   // dead reeds
    },
    'Black Gate': () => {
      sky('#1e120a', '#9a2e14', 80);
      poly([[0, 110], [0, 26], [40, 14], [96, 30], [110, 110]], '#1e120a'); poly([[210, 110], [226, 26], [280, 12], [320, 24], [320, 110]], '#1e120a');   // Ered Lithui and the Ash Mountains
      speckle(0, 30, 100, 70, '#2a1a10', 40, 6); speckle(220, 30, 100, 70, '#2a1a10', 40, 7);
      [[96, 'l'], [202, 'r']].forEach(([x]) => {                                          // the Towers of the Teeth
        rect(x, 24, 22, 86, '#140a06'); rect(x, 24, 22, 2, '#2a1a10');
        for (let i = 0; i < 5; i++) rect(x + i * 5, 20, 3, 4, '#140a06');
        circ(x + 11, 36, 2, '#fcd25a'); glow(x + 11, 36, 10, 'rgba(255,90,20,0.6)'); });
      rect(118, 44, 84, 66, '#0e0c10'); rect(118, 44, 84, 3, '#2a1a10');                     // the Morannon, its gates of iron
      for (let i = 0; i < 6; i++) { rect(124 + i * 13, 48, 3, 62, '#2e2a33'); rect(124 + i * 13, 48, 1, 62, '#4a4652'); }
      rect(118, 76, 84, 2, '#2e2a33'); rect(159, 47, 2, 63, '#4a120a');
      poly([[0, 110], [0, 98], [60, 94], [140, 100], [220, 95], [320, 98], [320, 110]], '#2a1a10');   // the slag-heaps before it
      for (let i = 0; i < 12; i++) rect(30 + hash(i + 70) * 260, 92 - hash(i) * 8, 1, 8, '#140a06');   // spears of the host
    },
    'Minas Morgul': () => {
      sky('#0a0c12', '#1e2430', 110); stars(26, 44);
      const ml = [[0, 110], [0, 34], [40, 22], [80, 40], [120, 20], [140, 50], [140, 110]], mr = [[180, 110], [180, 52], [210, 24], [250, 40], [290, 16], [320, 30], [320, 110]];
      poly(ml, '#1a1e24'); poly(mr, '#14181e'); edge(ml.slice(1, 6), '#2e3440'); edge(mr.slice(1, 6), '#2e3440');   // the mountains of shadow
      glow(160, 44, 34, 'rgba(120,255,150,0.45)');                                          // a pale corpse-light
      rect(146, 24, 28, 64, '#3a5040'); rect(166, 24, 8, 64, '#2a3a30');                     // the tower, walls glowing faintly
      poly([[142, 24], [160, 6], [178, 24]], '#3a5040'); poly([[160, 6], [178, 24], [168, 24]], '#2a3a30');
      rect(152, 12, 16, 6, '#4a6a50');                                                       // its slowly turning crown
      for (let i = 0; i < 6; i++) rect(150 + (i % 3) * 7, 32 + Math.floor(i / 3) * 18, 3, 6, '#a0ffb0');
      rect(132, 82, 56, 10, '#2a3a30');                                                      // the walls below
      rect(150, 84, 20, 8, '#a0ffb0');                                                        // the gate, open and gaping
      rect(40, 94, 240, 4, '#c8d8c8'); for (let x = 48; x < 280; x += 20) rect(x, 98, 4, 6, '#9aaa9a');   // the white bridge
      rect(0, 104, W, 6, '#2a4a3a'); checker(0, 102, W, 2, '#2a4a3a', '#14181e');             // the foul Morgulduin
      for (let i = 0; i < 16; i++) rect(40 + hash(i + 4) * 240, 100 + hash(i) * 2, 2, 2, '#e8fff0');   // white flowers, luminous, sickly
    },
    'Cirith Ungol': () => {
      sky('#1a0804', '#6a2410', 70);
      const mt = [[0, 110], [0, 50], [30, 30], [70, 50], [110, 14], [150, 40], [176, 26], [210, 46], [250, 10], [290, 36], [320, 22], [320, 110]];
      poly(mt, '#24140c'); inside(mt, () => { for (let i = 0; i < mt.length - 2; i++) { const [x, y] = mt[i + 1]; poly([[x, y], [x + 18, y + 60], [x + 6, y + 70]], '#140a06'); } });
      edge(mt.slice(1, -1), '#4a2414');                                                     // the jagged wall of the Ephel Dúath
      const tw = [[232, 56], [240, 30], [248, 30], [250, 16], [256, 16], [258, 4], [264, 4], [266, 56]];
      poly(tw, '#2e2a33'); rect(258, 14, 2, 4, '#ff6020'); glow(259, 16, 8, 'rgba(255,90,30,0.8)'); rect(244, 38, 2, 4, '#ff6020');   // the tower of Cirith Ungol, on the cliff
      c.strokeStyle = '#6a4a30'; c.lineWidth = 2; c.beginPath();                            // the Straight Stair, then the Winding Stair
      for (let i = 0; i < 12; i++) { c.moveTo(20 + i * 8, 106 - i * 6); c.lineTo(28 + i * 8, 106 - i * 6); c.lineTo(28 + i * 8, 100 - i * 6); }
      c.moveTo(116, 34); c.lineTo(140, 44); c.lineTo(120, 52); c.lineTo(150, 60); c.stroke(); REG.add('#6a4a30');
      rect(170, 58, 22, 22, '#0a0604');                                                      // the black mouth of the tunnel…
      c.strokeStyle = 'rgba(220,220,210,0.7)'; c.lineWidth = 1;                             // …hung with grey webs
      for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(170, 58 + i * 4); c.lineTo(192, 80 - i * 4); c.stroke(); }
      c.beginPath(); c.moveTo(170, 69); c.lineTo(192, 69); c.moveTo(181, 58); c.lineTo(181, 80); c.stroke();
    },
    'Crossings of Poros': () => {
      sky('#a8bcc8', '#ecdcb0', 58);
      ridge(58, 12, 0.03, haze('#3a2a2a', 0.45), 8);                                        // the Ephel Dúath, brooding to the east
      rect(0, 62, W, 48, '#b49a60'); speckle(0, 64, W, 40, '#a08850', 40, 9);                  // dry, thorny Harondor
      c.strokeStyle = '#d8c890'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 104); c.lineTo(110, 88); c.lineTo(150, 82); c.stroke(); REG.add('#d8c890');   // the old Harad Road
      rect(0, 76, W, 12, '#4a7a8a'); rect(0, 76, W, 2, '#7aaab8');                              // the Poros
      for (let i = 0; i < 7; i++) { ell(26 + i * 46, 82, 9, 3, '#8a7a5a'); rect(20 + i * 46, 80, 8, 2, '#a8946a'); }   // the crossing stones
      const thorn = (x, y) => { rect(x - 1, y - 6, 2, 6, '#5a3a22'); ell(x, y - 9, 8, 5, '#5a6a3a'); rect(x - 4, y - 11, 2, 2, '#7a8a4a'); };
      [[30, 70], [96, 72], [210, 70], [290, 72], [60, 102], [250, 100]].forEach(([x, y]) => thorn(x, y));
      rect(176, 92, 10, 8, '#8a867a'); rect(178, 88, 6, 4, '#a8a49a');                        // a broken waymark of Gondor
    },
    'Nargil Pass': () => {
      sky('#3a1a0e', '#a0582a', 70);
      const l = [[0, 110], [0, 14], [50, 24], [90, 18], [138, 44], [146, 110]], r = [[176, 110], [184, 40], [230, 16], [280, 26], [320, 8], [320, 110]];
      poly(l, '#2e1c12'); poly(r, '#241610');
      inside(l, () => { poly([[90, 18], [138, 44], [146, 110], [110, 110]], '#3e2a1a'); for (let y = 30; y < 110; y += 14) rect(0, y, 140, 2, '#1e120a'); });
      inside(r, () => { for (let y = 34; y < 110; y += 14) rect(180, y, 140, 2, '#140a06'); });
      edge(l.slice(1, 5), '#5a3420'); edge(r.slice(1, 5), '#4a2a18');
      poly([[138, 110], [150, 60], [164, 52], [182, 110]], '#5a3a22');                          // the narrow way down into Nurn
      checker(146, 60, 30, 4, '#5a3a22', '#3e2a1a');
      c.strokeStyle = '#8a6a40'; c.lineWidth = 2; c.beginPath(); c.moveTo(160, 110); c.lineTo(152, 90); c.lineTo(166, 76); c.lineTo(156, 62); c.stroke(); REG.add('#8a6a40');
      rect(196, 26, 10, 18, '#140a06'); rect(194, 24, 14, 4, '#140a06'); rect(200, 30, 2, 2, '#ff6020');   // an orc watch-post on the crag
      glow(158, 56, 22, 'rgba(255,150,80,0.35)');                                             // light from the open south
    },
    'Nurn': () => {
      sky('#2a1a10', '#8a5a2a', 48);
      ridge(48, 10, 0.04, haze('#1e120a', 0.3), 14);                                        // mountains ringing the land
      rect(0, 52, W, 58, '#4a3a1a');
      ell(240, 64, 90, 12, '#2a3a38'); ell(240, 62, 80, 8, '#3a4a46'); rect(200, 60, 30, 2, '#5a6a66');   // the bitter inland sea of Núrnen
      for (let r = 0; r < 5; r++) for (let k = 0; k < 9; k++) rect(6 + k * 18 + (r % 2) * 6, 74 + r * 7, 12, 3, r % 2 ? '#6a5a2a' : '#5a4a22');   // slave-fields in endless rows
      rect(0, 72, 170, 2, '#2a1e10');
      [[40, 86], [110, 80], [150, 96]].forEach(([x, y]) => { rect(x, y - 8, 2, 8, '#140a06'); rect(x - 2, y - 10, 6, 2, '#140a06'); });   // overseers
      rect(260, 80, 30, 14, '#2a1e14'); poly([[256, 80], [275, 70], [294, 80]], '#1e140c'); rect(272, 86, 6, 8, '#ff8030');   // a work-camp
      fill('rgba(60,50,40,0.5)'); c.fillRect(276, 40, 4, 30);
    },
    'Plateau of Gorgoroth': () => {
      sky('#1a0604', '#6a2410', 60);
      rect(40, 14, 10, 48, '#0e0c10'); poly([[36, 22], [45, 2], [54, 22]], '#0e0c10'); rect(44, 8, 2, 2, '#ff4010');   // Barad-dûr, far off in its smoke
      fill('rgba(30,24,22,0.7)'); c.beginPath(); c.ellipse(46, 12, 22, 8, 0, 0, Math.PI * 2); c.fill();
      peak(250, 64, 120, 50, '#24140c'); rect(240, 12, 20, 4, '#ff6020'); glow(250, 14, 28, 'rgba(255,90,20,0.7)');   // Orodruin
      fill('rgba(50,40,36,0.75)'); for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(240 - k * 16, 6 - k * 2, 16, 5, 0, 0, Math.PI * 2); c.fill(); }   // its plume, leaning west
      rect(0, 60, W, 50, '#3a2618'); for (let y = 64; y < 110; y += 8) rect(0, y, W, 2, '#2e1c12');
      for (let i = 0; i < 14; i++) { const x = 12 + hash(i) * 290, y = 68 + hash(i + 4) * 36;   // pits and craters
        ell(x, y, 9, 3, '#140a06'); rect(x - 7, y - 3, 14, 2, '#5a3a22'); }
      [[90, 80], [170, 92], [60, 100]].forEach(([x, y]) => { rect(x, y, 4, 2, '#ff8030'); glow(x + 2, y, 8, 'rgba(255,120,40,0.7)'); rect(x - 8, y - 4, 6, 6, '#1e140c'); });   // orc camps, their fires
      for (let i = 0; i < 18; i++) rect(hash(i + 9) * W, 70 + hash(i + 2) * 40, 2, 2, '#6a4a30');   // ash and stones
    },
    'Mount Doom': () => {
      sky('#120404', '#7a2a10', 110);
      fill('rgba(40,30,28,0.8)'); for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(160 - k * 22, 10 - k * 2, 22, 7, 0, 0, Math.PI * 2); c.fill(); }   // the smoke of its burning
      const cone = [[10, 110], [96, 48], [130, 22], [190, 22], [222, 48], [310, 110]];
      poly(cone, '#2e1c12'); inside(cone, () => { poly([[160, 22], [190, 22], [222, 48], [310, 110], [180, 110]], '#1e120a'); speckle(10, 20, 300, 90, '#3e2a1a', 50, 7); });
      edge(cone.slice(0, 6), '#5a2a14');
      rect(130, 18, 60, 6, '#ff5a10'); rect(140, 16, 40, 2, '#fcd25a'); glow(160, 18, 34, 'rgba(255,110,30,0.75)');   // the fire in the cone
      c.strokeStyle = '#ff6a20'; c.lineWidth = 3; c.beginPath(); c.moveTo(178, 24); c.lineTo(186, 50); c.lineTo(178, 74); c.lineTo(190, 110); c.stroke();   // a lava-flow
      c.strokeStyle = '#fcd25a'; c.lineWidth = 1; c.beginPath(); c.moveTo(179, 26); c.lineTo(186, 50); c.stroke(); REG.add('#ff6a20'); REG.add('#fcd25a');
      c.strokeStyle = '#6a4a30'; c.lineWidth = 2; c.beginPath(); c.moveTo(40, 110); c.lineTo(150, 86); c.lineTo(110, 72); c.lineTo(196, 56); c.stroke(); REG.add('#6a4a30');   // the road up the mountain
      rect(194, 48, 10, 10, '#140a06'); rect(196, 50, 6, 8, '#ff8a30'); glow(199, 54, 12, 'rgba(255,140,50,0.7)');   // the door of Sammath Naur
    },
  };

  // ── the 8-bit pass ───────────────────────────────────────────────
  // A muted, Middle-earth palette: night and stone, sky and water, grass and
  // forest, earth and wood, fire and gold, plus a few special glows.
  const PALETTE = [
    '#0e0c10', '#1e1a22', '#2e2a33', '#4a4652', '#6e6a74', '#9a96a0', '#c8c6cc', '#f0eef0',
    '#1a2440', '#2e4a7a', '#4a72a8', '#7aa6d0', '#b4d4ec',
    '#1e3a24', '#2e5a2e', '#4a7a34', '#7aa040', '#b0c860',
    '#3a2418', '#5a3a22', '#8a5a30', '#b4824a', '#dcb478',
    '#4a120a', '#9a2e14', '#d8501e', '#f4902c', '#fcd25a',
    '#4a3a5a', '#8a6a8a', '#d89a8a',
    '#e8e0b0', '#f8f0d0', '#9ab4a0', '#a0ffb0', '#5a6a5a',
    // stone, cliffs and statues
    '#7a7a84', '#8a8a8a', '#a8a8a4', '#dcdcd6', '#5a5a64',
    // seasonal fields and hills
    '#8a8a44', '#9a6a2a', '#a8945a', '#6a9a3a', '#c2aa5a',
    // water
    '#4a6a8a', '#5a7a8a',
    // Lórien gold and silver, Mordor ash
    '#e0c050', '#2a1a10', '#140a06', '#1e120a',
  ].map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  function pixelate(ctx, w, h) {
    const pal = PALETTE.concat([...REG].map(hx => [parseInt(hx.slice(1, 3), 16), parseInt(hx.slice(3, 5), 16), parseInt(hx.slice(5, 7), 16)]));
    const img = ctx.getImageData(0, 0, w, h), d = img.data, cache = new Map();
    for (let i = 0; i < d.length; i += 4) {
      const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      let p = cache.get(key);
      if (!p) {
        let bd = 1e9;
        for (const q of pal) { const dr = d[i] - q[0], dg = d[i + 1] - q[1], db = d[i + 2] - q[2], dist = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11; if (dist < bd) { bd = dist; p = q; } }
        cache.set(key, p);
      }
      d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // Outdoor scenes get a dark band of grass and stones along the bottom
  // edge, for depth — like the foreground of an old title card.
  const NO_FOREGROUND = new Set(['Khazad-dûm', 'Argonath', 'West-gate of Moria', 'Rivendell', 'Lothlórien', 'Mount Doom', 'Hoarwell River', 'Caradhras Pass']);
  function foreground(off) {
    // tufts and stones in a darker shade of the scene's own ground
    const px = off.getContext('2d').getImageData(Math.round(off.width / 2), off.height - 3, 1, 1).data;
    const g = shade('#' + [px[0], px[1], px[2]].map(v => v.toString(16).padStart(2, '0')).join(''), -0.42);
    for (let x = 0; x < W; x += 4) { const h = 2 + Math.round(hash(x) * 3) * 2; rect(x, H - h, 2, h, g); }
    rect(0, H - 2, W, 2, g);
    for (let i = 0; i < 5; i++) { fill(g); const x = hash(i + 40) * W; c.beginPath(); c.ellipse(x, H, 6 + hash(i) * 6, 4, 0, Math.PI, 0); c.fill(); }
  }

  function paint(canvas, name) {
    const fn = DRAW[name];
    if (!fn) return false;
    // Draw at half resolution in full-size coordinates…
    const LW = canvas.width, LH = canvas.height;
    const off = document.createElement('canvas');
    off.width = Math.round(LW / 2); off.height = Math.round(LH / 2);
    c = off.getContext('2d'); W = LW; H = LH; REG = new Set(); SKYLOW = '#d8eef2';
    c.scale(off.width / LW, off.height / LH);
    try { fn(); if (!NO_FOREGROUND.has(name)) foreground(off); } catch (e) { console.error(e); return false; }
    // …snap to the palette with dithering, then scale up with hard edges.
    pixelate(c, off.width, off.height);
    const out = canvas.getContext('2d');
    out.imageSmoothingEnabled = false;
    out.clearRect(0, 0, LW, LH);
    out.drawImage(off, 0, 0, LW, LH);
    return true;
  }

  return { paint, has: (n) => !!DRAW[n] };
})();
