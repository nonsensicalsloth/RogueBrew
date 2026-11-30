// ═══════════════════════════════════════════ LANDMARK PICTURES
// Every landmark gets its own picture on arrival — the Oregon Trail's most
// memorable images were its landmarks. All drawn in code, in the same chunky
// pixel style as the travel scene, from the books' descriptions. Green lands
// follow the season.

const Landmarks = (() => {
  // ── drawing helpers ─────────────────────────────────────────────
  let c, W, H;
  const fill = (col) => { c.fillStyle = col; };
  const rect = (x, y, w, h, col) => { fill(col); c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const poly = (pts, col) => { fill(col); c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.fill(); };
  const circ = (x, y, r, col) => { fill(col); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  const ell = (x, y, rx, ry, col) => { fill(col); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
  const glow = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  const sky = (top, bottom, to) => { const g = c.createLinearGradient(0, 0, 0, to || H); g.addColorStop(0, top); g.addColorStop(1, bottom); c.fillStyle = g; c.fillRect(0, 0, W, to || H); };
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const ridge = (base, amp, freq, col, seed) => {
    fill(col); c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 2) c.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x * freq + seed)) - amp * 0.3 * Math.sin(x * freq * 2.3 + seed * 2));
    c.lineTo(W, H); c.closePath(); c.fill();
  };
  const peak = (x, base, w, h, col, snow) => {
    poly([[x - w / 2, base], [x, base - h], [x + w / 2, base]], col);
    if (snow) poly([[x - w * 0.14, base - h * 0.72], [x, base - h], [x + w * 0.14, base - h * 0.72], [x + w * 0.04, base - h * 0.66], [x - w * 0.05, base - h * 0.7]], snow);
  };
  const roundTree = (x, y, r, col) => { rect(x - 1, y, 2, r, '#4a3020'); circ(x, y, r, col); };
  const pine = (x, y, h, col) => { poly([[x - h * 0.3, y], [x, y - h], [x + h * 0.3, y]], col); };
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
      poly([[70, 92], [150, 30], [175, 26], [255, 92]], '#6a6a50');                        // the great hill
      poly([[150, 30], [175, 26], [200, 60], [130, 60]], '#7a7a60');
      for (let i = 0; i < 7; i++) rect(146 + i * 5, 20 + (i % 2) * 3, 4, 8 - (i % 3) * 2, '#9a9688');   // the broken crown of stones
      ell(110, 84, 24, 6, '#4a5a30');                                                      // the dell on the western side
      rect(0, 96, W, 5, '#a8905a');
    },
    'Hoarwell River': () => {
      const p = green('river');
      sky(p.sky[0], p.sky[1], 50); ridge(52, 12, 0.03, p.far, 3);
      poly([[0, 50], [120, 60], [120, 110], [0, 110]], '#6a6458'); poly([[200, 60], [320, 50], [320, 110], [200, 110]], '#6a6458');   // the gorge
      rect(120, 72, 80, 38, '#4a6a7a');
      [130, 160, 190].forEach(x => { rect(x - 12, 62, 24, 6, '#8a867a'); ell(x, 74, 9, 7, '#4a6a7a'); });   // the Last Bridge: three stone arches
      rect(110, 58, 100, 5, '#a09a8c');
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
      poly([[0, 0], [110, 0], [80, 110], [0, 110]], '#5a6a5a'); poly([[210, 0], [320, 0], [320, 110], [240, 110]], '#5a6a5a');   // the hidden valley's walls
      rect(80, 70, 160, 40, p.ground);
      [[96, 10, 60], [222, 8, 66], [104, 30, 40]].forEach(([x, y, h]) => rect(x, y, 3, h, 'rgba(230,240,255,0.85)'));   // waterfalls
      rect(130, 54, 60, 18, '#e8e0c8'); poly([[124, 54], [160, 38], [196, 54]], '#8a6a4a');   // the Last Homely House
      [138, 152, 166, 178].forEach(x => { rect(x, 58, 6, 10, '#7a5a3a'); rect(x + 1, 60, 4, 5, '#f8d070'); });
      rect(0, 96, W, 14, '#4a6a8a');                                                       // the Bruinen below
      for (let i = 0; i < 6; i++) pine(88 + i * 28, 72, 14, p.near);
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
      sky(p.sky[0], p.sky[1], 60); ridge(58, 22, 0.02, '#8a92a0', 7);                       // the White Mountains behind
      rect(0, 60, W, 50, p.ground);
      ell(170, 92, 90, 40, p.mid);                                                         // the green hill
      rect(100, 76, 140, 3, '#7a5a30');                                                     // the dike and stockade
      for (let i = 0; i < 6; i++) { const x = 116 + i * 20; rect(x, 66 + Math.abs(2.5 - i) * 3, 12, 8, '#a8885a'); }
      rect(150, 46, 40, 14, '#a8783a'); poly([[146, 46], [170, 34], [194, 46]], '#e8c050');   // Meduseld, roofed in gold
      glow(170, 40, 22, 'rgba(255,220,120,0.4)');
      rect(186, 26, 1, 10, '#5a3a1a'); rect(187, 26, 6, 4, '#2a6a2a');                      // a green banner
    },
    'Minas Tirith': () => {
      sky('#9ab0c4', '#e4e6e8', 70);
      poly([[180, 110], [250, 10], [320, 30], [320, 110]], '#7a7a84');                      // Mount Mindolluin
      rect(0, 92, W, 18, '#8a9a5a');
      for (let i = 0; i < 7; i++) { const w = 150 - i * 18, y = 92 - i * 9;                  // seven white walls, one above another
        ell(150, y, w / 2, 7, '#e8e8e4'); rect(150 - w / 2, y, w, 9 - 1, '#dcdcd6'); }
      rect(147, 14, 6, 26, '#f4f4f0'); poly([[146, 14], [150, 6], [154, 14]], '#f4f4f0');    // the White Tower
      poly([[150, 92], [176, 40], [160, 92]], '#d0d0ca');                                    // the great prow of rock
    },
    'Dead Marshes': () => {
      sky('#6a7060', '#a8aa98', 50); rect(0, 50, W, 60, '#4a5040');
      for (let i = 0; i < 9; i++) ell(20 + i * 36, 70 + (i % 3) * 12, 14, 4, '#2a3028');
      for (let i = 0; i < 9; i++) { const x = 20 + i * 36, y = 66 + (i % 3) * 12; glow(x, y, 10, 'rgba(200,230,180,0.5)'); circ(x, y, 1.5, '#e8ffe0'); }   // the candles of corpses
      fill('#3a4030'); for (let i = 0; i < 40; i++) c.fillRect(Math.round(hash(i) * W), 54 + Math.round(hash(i + 3) * 50), 1, 6);
    },
    'Black Gate': () => {
      sky('#2a0e06', '#7a2a0a', 80);
      poly([[0, 110], [0, 30], [90, 20], [110, 110]], '#1a0e08'); poly([[210, 110], [230, 20], [320, 30], [320, 110]], '#1a0e08');   // the Ash Mountains and Ered Lithui
      rect(96, 30, 22, 80, '#120804'); rect(202, 30, 22, 80, '#120804');                    // the Towers of the Teeth
      rect(118, 50, 84, 60, '#0a0604');                                                     // the iron gate
      for (let i = 0; i < 6; i++) rect(124 + i * 13, 52, 3, 56, '#2a1a10');
      circ(107, 40, 2, '#ff6020'); circ(213, 40, 2, '#ff6020');                             // watching eyes
      rect(0, 104, W, 6, '#2a1a0a');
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

  function paint(canvas, name) {
    const fn = DRAW[name];
    if (!fn) return false;
    c = canvas.getContext('2d'); W = canvas.width; H = canvas.height;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, W, H);
    try { fn(); } catch (e) { return false; }
    return true;
  }

  return { paint, has: (n) => !!DRAW[n] };
})();
