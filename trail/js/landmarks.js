// ═══════════════════════════════════════════ LANDMARK PICTURES
// Every landmark gets its own picture on arrival — the Oregon Trail's most
// memorable images were its landmarks. All drawn in code from the books'
// descriptions. Green lands follow the season.
//
// The 8-bit look comes from real 8-bit constraints, applied after drawing:
//   1. each scene is drawn at HALF resolution (160×55) and scaled up with
//      hard pixel edges,
//   2. every pixel is snapped to a fixed 54-colour palette (the NES had 54), and
//   3. gradients (skies, glows, firelight) are ordered-dithered into the
//      checkerboard bands old games used for shading.

const Landmarks = (() => {
  // ── drawing helpers ─────────────────────────────────────────────
  let c, W, H;
  const fill = (col) => { c.fillStyle = col; };
  const rect = (x, y, w, h, col) => { fill(col); c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const poly = (pts, col) => { fill(col); c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.fill(); };
  const circ = (x, y, r, col) => { fill(col); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  const ell = (x, y, rx, ry, col) => { fill(col); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
  const glow = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  // Lighten (+) or darken (−) a #rrggbb colour
  const shade = (hex, amt) => {
    if (typeof hex !== 'string' || hex[0] !== '#' || hex.length !== 7) return hex;
    const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
    return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
  };
  const lum = (hex) => { if (typeof hex !== 'string' || hex[0] !== '#') return 0; const n = parseInt(hex.slice(1, 7), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
  // Little pixel clouds: a few stacked puffs
  const cloud = (x, y, s) => {
    fill('rgba(255,255,255,0.85)');
    [[0, 0, 10], [9, -3, 8], [17, 0, 9], [6, 3, 12]].forEach(([dx, dy, r]) => { c.beginPath(); c.ellipse(x + dx * s, y + dy * s, r * s, r * s * 0.55, 0, 0, Math.PI * 2); c.fill(); });
    fill('rgba(180,190,210,0.55)'); c.fillRect(x - 6 * s, y + 5 * s, 32 * s, 2 * s);
  };
  const sky = (top, bottom, to) => {
    const g = c.createLinearGradient(0, 0, 0, to || H); g.addColorStop(0, top); g.addColorStop(1, bottom); c.fillStyle = g; c.fillRect(0, 0, W, to || H);
    if (to && to < H) { fill(bottom); c.fillRect(0, to, W, H - to); }          // no gaps below the horizon
    if (lum(top) > 0.45 && (to || H) > 35) {                // daytime skies get a few clouds
      const seed = Math.round(lum(top) * 100 + lum(bottom) * 37);
      for (let i = 0; i < 3; i++) cloud(20 + hash(seed + i) * 260, 8 + hash(seed + i + 9) * Math.min(22, (to || H) * 0.3), 0.8 + hash(seed + i + 3) * 0.5);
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
  const speckle = (x, y, w, h, col, n, seed) => { fill(col); for (let i = 0; i < n; i++) c.fillRect(Math.round(x + hash(i + (seed || 0)) * w), Math.round(y + hash(i * 3 + 7 + (seed || 0)) * h), 2, 2); };
  const stars = (n, maxY) => { fill('rgba(230,230,255,0.8)'); for (let i = 0; i < n; i++) c.fillRect(Math.round(hash(i * 3) * W), Math.round(hash(i * 7) * maxY), 1, 1); };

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
      sky(p.sky[0], p.sky[1], 60);
      ell(220, 70, 120, 40, p.mid);                                                        // Bree-hill
      rect(0, 70, W, 40, p.ground);
      for (let i = 0; i < 8; i++) { const x = 140 + i * 18, y = 56 + (i % 3) * 5;          // houses up the hill
        rect(x, y, 14, 10, '#c8b890'); poly([[x - 2, y], [x + 7, y - 7], [x + 16, y]], '#6a3a2a'); rect(x + 5, y + 4, 3, 3, '#f0c060'); }
      rect(30, 66, 110, 6, '#5a7a3a');                                                     // the hedge and dike
      rect(70, 52, 34, 20, '#5a3a1a'); rect(74, 56, 26, 16, '#3a2410');                    // the great gate
      rect(72, 50, 4, 22, '#4a2a10'); rect(98, 50, 4, 22, '#4a2a10');
      rect(0, 88, W, 6, '#a8905a');                                                        // the Road
    },
    'Weathertop': () => {
      const p = green('plains');
      sky(p.sky[0], p.sky[1], 70); ridge(75, 8, 0.02, p.far, 2);
      rect(0, 80, W, 30, p.ground);
      poly([[60, 94], [148, 30], [178, 26], [268, 94]], '#6a6a50');                        // the great hill
      poly([[163, 28], [178, 26], [268, 94], [200, 94]], '#55553e');                        // its shadowed side
      speckle(80, 40, 170, 50, '#7e7e62', 40, 1); speckle(90, 50, 170, 40, '#4a4a36', 30, 2);
      for (let i = 0; i < 8; i++) {                                                         // the broken crown of stones
        const x = 143 + i * 5, h = 9 - (i % 3) * 2 - (i === 4 ? 5 : 0);
        rect(x, 26 - h, 4, h, '#a8a8a4'); rect(x + 3, 26 - h, 1, h, '#6e6a74');
      }
      ell(108, 86, 26, 6, '#3e5a2a'); circ(100, 84, 2, '#4a72a8');                          // the dell, and its spring
      rect(0, 96, W, 5, '#a8905a'); rect(0, 96, W, 1, '#b4824a');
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
      for (let i = 0; i < 9; i++) { const x = 10 + i * 38, sc = 0.6 + (i % 3) * 0.2; rect(x, 0, 14 * sc, 110, '#1c1814'); rect(x - 4, 80, 14 * sc + 8, 4, '#24201a'); }
      rect(0, 92, W, 18, '#14110e');
      glow(290, 60, 70, 'rgba(200,60,20,0.35)');                                           // a red glow, far off in the deep
      glow(60, 88, 40, 'rgba(255,160,60,0.35)'); rect(58, 80, 3, 10, '#5a3a1a'); circ(59, 79, 2, '#ffa040');   // your torch
    },
    'Glanduin': () => {
      const p = green('river');
      sky(p.sky[0], p.sky[1], 55); ridge(55, 16, 0.03, '#7a7a84', 5);
      rect(0, 55, W, 55, p.ground);
      c.strokeStyle = '#5a7a9a'; c.lineWidth = 7; c.beginPath(); c.moveTo(0, 80); c.bezierCurveTo(100, 60, 200, 110, 320, 84); c.stroke();
      [40, 230, 270].forEach((x, i) => roundTree(x, 62, 6, '#2a4a2a'));                     // holly trees of Hollin
      rect(150, 52, 6, 16, '#9a9688'); rect(166, 56, 6, 12, '#9a9688'); rect(148, 50, 28, 3, '#9a9688');   // a ruined Elven arch
    },
    'Fords of Isen': () => {
      const p = green('plains');
      sky(p.sky[0], p.sky[1], 60); ridge(60, 18, 0.025, '#7a7a84', 6);
      rect(0, 60, W, 50, p.ground);
      rect(40, 14, 7, 46, '#141418'); poly([[38, 14], [43, 6], [49, 14]], '#141418');        // a black tower in the far north-west
      fill('rgba(60,60,60,0.5)'); c.fillRect(42, 0, 3, 8);
      rect(0, 78, W, 14, '#5a7a8a');
      for (let i = 0; i < 8; i++) ell(40 + i * 34, 85, 8, 3, '#8a8a7a');                    // stepping-stones of the fords
    },
    'Lothlórien': () => {
      const p = green('forest');
      sky('#a8c8a0', '#e8e0b0', 110);
      const gold = seasonOf(currentMonth()) === 'winter' ? '#d8b040' : '#e0c050';
      for (let i = 0; i < 6; i++) { const x = 20 + i * 58; rect(x - 4, 20, 8, 90, '#c0c4c8'); }   // silver trunks of the mallorn
      for (let i = 0; i < 12; i++) ell(10 + i * 30, 18 + (i % 3) * 8, 26, 14, gold);           // golden leaves, even in winter
      [[78, 50], [194, 44]].forEach(([x, y]) => { rect(x - 16, y, 32, 3, '#a89060'); circ(x - 8, y - 2, 2, '#fff8d0'); circ(x + 8, y - 2, 2, '#fff8d0'); });   // flets with lamps
      rect(0, 100, W, 10, '#c8b860');
    },
    'Argonath': () => {
      sky('#8aa8c0', '#d8e4ec', 70);
      poly([[0, 0], [70, 0], [100, 110], [0, 110]], '#6a6a70'); poly([[250, 0], [320, 0], [320, 110], [220, 110]], '#6a6a70');   // the cliffs
      rect(100, 84, 120, 26, '#4a6a8a');
      const king = (x, dir) => {                                                           // the Pillars of the Kings
        rect(x - 10, 20, 20, 64, '#8a8a8a'); rect(x - 7, 10, 14, 12, '#9a9a9a');            // body, helmed head
        poly([[x - 8, 10], [x, 2], [x + 8, 10]], '#a0a0a0');
        rect(x + dir * 10, 14, 5 * dir, 26, '#8a8a8a'); rect(x + dir * 12, 4, 6 * dir, 12, '#9a9a9a');   // one arm raised, palm out
        rect(x - dir * 14, 40, 5 * dir, 26, '#7a7a7a');                                     // axe in the other hand
      };
      king(92, -1); king(228, 1);
    },
    'Entwash': () => {
      const p = green('marsh');
      sky(p.sky[0], p.sky[1], 50); rect(0, 50, W, 60, p.ground);
      for (let i = 0; i < 6; i++) { c.strokeStyle = '#5a7a8a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 60 + i * 9); c.bezierCurveTo(100, 50 + i * 11, 200, 70 + i * 7, 320, 58 + i * 10); c.stroke(); }
      fill(p.near); for (let i = 0; i < 40; i++) c.fillRect(Math.round(hash(i) * W), 56 + Math.round(hash(i + 9) * 50), 1, 5);   // reeds
    },
    'Fangorn': () => {
      rect(0, 0, W, H, '#1a2a1a');
      for (let i = 0; i < 7; i++) { const x = 15 + i * 48;                                    // old, twisted trunks
        poly([[x - 9, 110], [x - 4, 30], [x - 12, 8], [x + 2, 24], [x + 10, 0], [x + 6, 34], [x + 10, 110]], '#3a2a1a');
        fill('rgba(120,140,90,0.6)'); c.fillRect(x - 6, 40, 3, 22); c.fillRect(x + 2, 48, 2, 18); }   // beards of moss
      fill('rgba(90,120,70,0.25)'); c.fillRect(0, 0, W, H);
      circ(170, 70, 2, '#d8e0a0'); circ(176, 70, 2, '#d8e0a0');                              // …are those eyes?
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
      sky('#6a7060', '#a8aa98', 50); rect(0, 50, W, 60, '#4a5040');
      for (let i = 0; i < 9; i++) ell(20 + i * 36, 70 + (i % 3) * 12, 14, 4, '#2a3028');
      for (let i = 0; i < 9; i++) { const x = 20 + i * 36, y = 66 + (i % 3) * 12; glow(x, y, 10, 'rgba(200,230,180,0.5)'); circ(x, y, 1.5, '#e8ffe0'); }   // the candles of corpses
      fill('#3a4030'); for (let i = 0; i < 40; i++) c.fillRect(Math.round(hash(i) * W), 54 + Math.round(hash(i + 3) * 50), 1, 6);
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
      sky('#0a0c10', '#1a1e24', 110); stars(20, 50);
      poly([[0, 110], [0, 40], [120, 20], [180, 40], [320, 30], [320, 110]], '#14181c');
      rect(150, 22, 18, 70, '#2a3a2a'); poly([[146, 22], [159, 4], [172, 22]], '#2a3a2a');   // the tower, glowing a corpse-pale green
      glow(159, 40, 50, 'rgba(120,255,140,0.35)');
      for (let i = 0; i < 4; i++) rect(154 + (i % 2) * 6, 30 + i * 12, 3, 4, '#a0ffb0');
      rect(60, 92, 200, 4, '#3a4a3a');                                                      // the bridge
      fill('rgba(160,255,170,0.25)'); c.fillRect(0, 96, W, 14);
    },
    'Cirith Ungol': () => {
      sky('#1a0804', '#4a1a08', 70);
      poly([[0, 110], [40, 30], [100, 60], [160, 10], [220, 50], [270, 20], [320, 60], [320, 110]], '#1a1008');   // jagged peaks
      rect(150, 2, 12, 26, '#2a1a10'); rect(146, 0, 20, 4, '#2a1a10'); circ(156, 14, 1.5, '#ff8030');   // the tower on the pass
      c.strokeStyle = '#4a3020'; c.lineWidth = 2; c.beginPath();                            // the endless stair
      for (let i = 0; i < 10; i++) { c.moveTo(40 + i * 11, 104 - i * 8); c.lineTo(50 + i * 11, 104 - i * 8); c.lineTo(50 + i * 11, 96 - i * 8); } c.stroke();
      c.strokeStyle = 'rgba(220,220,210,0.5)'; c.lineWidth = 1;                             // webs in the cleft
      for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(200, 60 + i * 6); c.lineTo(240, 70 - i * 3); c.stroke(); }
    },
    'Crossings of Poros': () => {
      sky('#a8b8c8', '#e8d8b0', 60); ridge(60, 10, 0.02, '#a08a60', 8);
      rect(0, 60, W, 50, '#a89060');
      rect(0, 78, W, 14, '#4a7a8a');
      for (let i = 0; i < 7; i++) ell(30 + i * 44, 85, 9, 3, '#8a7a5a');
      for (let i = 0; i < 4; i++) roundTree(40 + i * 80, 60, 5, '#5a6a3a');
    },
    'Nargil Pass': () => {
      sky('#3a1a0e', '#8a4a20', 70);
      poly([[0, 110], [0, 20], [130, 40], [140, 110]], '#2a1a10'); poly([[180, 110], [190, 40], [320, 10], [320, 110]], '#2a1a10');
      rect(140, 70, 40, 40, '#3a2a1a');
    },
    'Nurn': () => {
      sky('#2a1a10', '#6a3a1a', 50);
      rect(0, 50, W, 60, '#3a2a14');
      ell(250, 62, 70, 10, '#2a3a3a');                                                      // the bitter sea of Núrnen
      for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) rect(10 + i * 26, 70 + j * 10, 18, 3, '#4a3a1a');   // slave-fields in rows
    },
    'Plateau of Gorgoroth': () => {
      sky('#1a0604', '#5a1a08', 60);
      peak(260, 70, 110, 60, '#1a0e08'); glow(260, 12, 26, 'rgba(255,90,20,0.6)');        // Orodruin on the horizon
      rect(0, 60, W, 50, '#2a1a10');
      for (let i = 0; i < 12; i++) ell(20 + hash(i) * 280, 70 + hash(i + 4) * 34, 8, 3, '#140a06');   // pits
      fill('rgba(60,40,30,0.6)'); for (let i = 0; i < 4; i++) c.fillRect(40 + i * 60, 30, 3, 34);   // smoke from the pits
    },
    'Mount Doom': () => {
      sky('#1a0604', '#6a1a08', 110);
      poly([[30, 110], [140, 14], [180, 14], [290, 110]], '#1e120a');
      rect(140, 10, 40, 6, '#ff5a10'); glow(160, 12, 40, 'rgba(255,100,20,0.6)');
      c.strokeStyle = '#ff6a20'; c.lineWidth = 2; c.beginPath(); c.moveTo(165, 16); c.lineTo(175, 60); c.lineTo(168, 110); c.stroke();   // lava
      rect(192, 46, 8, 10, '#ff8a30');                                                      // the door of Sammath Naur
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
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v / 16 - 0.5) * 26);

  function nearest(r, g, b) {
    let best = 0, bd = 1e9;
    for (let k = 0; k < PALETTE.length; k++) {
      const p = PALETTE[k], dr = r - p[0], dg = g - p[1], db = b - p[2];
      const dist = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
      if (dist < bd) { bd = dist; best = k; }
    }
    return [best, bd];
  }

  // Colours close to a palette entry stay solid; colours in between (sky
  // gradients, glows, soft edges) are dithered between their neighbours.
  function pixelate(ctx, w, h) {
    const img = ctx.getImageData(0, 0, w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let [best, dist] = nearest(d[i], d[i + 1], d[i + 2]);
      if (dist > 220) {
        const t = BAYER[(y & 3) * 4 + (x & 3)];
        best = nearest(d[i] + t, d[i + 1] + t, d[i + 2] + t)[0];
      }
      d[i] = PALETTE[best][0]; d[i + 1] = PALETTE[best][1]; d[i + 2] = PALETTE[best][2]; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // Outdoor scenes get a dark band of grass and stones along the bottom
  // edge, for depth — like the foreground of an old title card.
  const NO_FOREGROUND = new Set(['Khazad-dûm', 'Argonath', 'West-gate of Moria', 'Rivendell', 'Lothlórien', 'Mount Doom', 'Hoarwell River', 'Caradhras Pass']);
  function foreground() {
    fill('rgba(14,12,16,0.55)');
    for (let x = 0; x < W; x += 3) { const h = 2 + Math.round(hash(x) * 5); c.fillRect(x, H - h, 2, h); }
    for (let i = 0; i < 5; i++) { const x = hash(i + 40) * W; c.beginPath(); c.ellipse(x, H, 6 + hash(i) * 6, 4, 0, Math.PI, 0); c.fill(); }
  }

  function paint(canvas, name) {
    const fn = DRAW[name];
    if (!fn) return false;
    // Draw at half resolution in full-size coordinates…
    const LW = canvas.width, LH = canvas.height;
    const off = document.createElement('canvas');
    off.width = Math.round(LW / 2); off.height = Math.round(LH / 2);
    c = off.getContext('2d'); W = LW; H = LH;
    c.scale(off.width / LW, off.height / LH);
    try { fn(); if (!NO_FOREGROUND.has(name)) foreground(); } catch (e) { return false; }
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
