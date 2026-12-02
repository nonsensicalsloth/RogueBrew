// ═══════════════════════════════════════════ ACTION SCENES
// Short set-piece battles for the big Lord of the Rings moments. Each runs
// 20–30 seconds and returns a Promise of { perf, hits, caught } where perf
// is 0..1. The encounter code (routes.js) turns perf into an outcome.
//
// Preparation still matters: party strength (partyMight) and special gear
// (Dúnedain swords, the Phial, Strider) make each scene easier.
//
//   weathertop — hold the firelight: click Riders to drive them back
//   bridge     — run for the bridge of Khazad-dûm: shoot orcs in your path
//   webs       — flee Shelob: cut the webs choking the way out before she catches you
//   river      — run the rapids of Sarn Gebir: steer past rocks and orc arrows
//   doom       — the last climb: time your steps past erupting lava vents

const Battle = (() => {
  const W = 320, H = 200;
  let cv, cx, running, last, resolveFn, kind, S;

  const INTRO = {
    weathertop: {
      title: 'Weathertop — Hold the Fire',
      text: 'The Riders close in on your campfire. Click a Rider to drive it back with a burning brand. Don\'t let them reach the fire. Hold until dawn.',
    },
    bridge: {
      title: 'The Bridge of Khazad-dûm',
      text: 'Run! The Balrog is behind you. Click the orcs that leap into your path before they reach you — every one that does slows you down. Reach the bridge.',
    },
    webs: {
      title: 'Shelob\'s Lair — Run!',
      text: 'Something huge is coming up the tunnel behind you. Ahead, the way out — a red glimmer of Mordor — is choked with webs. Click each strand to cut it — right on the thread. A wild swing tangles you and costs time, and the thick grey strands take two cuts. Get through before she catches you.',
    },
    river: {
      title: 'The Rapids of Sarn Gebir',
      text: 'White water and black rocks — and orc-archers on the eastern bank. Move the mouse (or drag, or use the arrow keys) to steer the boat. Dodge the rocks, and get out from under the arrows when you see them marked.',
    },
    doom: {
      title: 'The Last Climb',
      text: 'The slopes of Orodruin. Press and hold (or hold Space) to climb; let go to stop. Vents flash before they erupt. If one ahead starts flashing, stop short of its red ring and wait. If it starts flashing while you\'re already at it, keep climbing: you\'ll be past before it blows. The Eye is searching; don\'t take too long.',
    },
  };

  function strength() { return partyMight(); }

  // ── setup per scene ─────────────────────────────────────────────
  function setup() {
    const m = strength();
    if (kind === 'weathertop') {
      const slow = clamp(1.25 - m / 16, 0.75, 1.2);          // stronger party: Riders hesitate
      const riders = [];
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.9 + (Math.random() - 0.5) * 0.4;
        riders.push({ a, d: 150 + Math.random() * 30, cd: 0, flash: 0, wait: i * 1.2 });
      }
      S = { time: 25, riders, hits: 0, speed: 13 * slow, repel: G.pathFlags.dunedainSwords ? 85 : 60,
            stars: Array.from({ length: 40 }, () => [Math.random() * W, Math.random() * H * 0.5]) };
    } else if (kind === 'bridge') {
      const fast = clamp(0.85 + m / 30, 0.85, 1.12);
      S = { p: 0, b: -0.28, speed: 0.052 * fast, bspeed: 0.046, orcs: [], spawn: 0.8, stun: 0, hits: 0, caught: false, t: 0 };
    } else if (kind === 'river') {
      S = { p: 0, speed: 1 / 26, x: W / 2, tx: W / 2, rocks: [], marks: [], hits: 0, spawn: 0.6, mspawn: 2.5, flash: 0, t: 0,
            steer: clamp(110 + m * 8, 110, 170), keys: {} };
    } else if (kind === 'doom') {
      const vents = [6, 11, 16, 21, 26, 31, 36].map(step => ({ step, state: 'idle', t: 0.6 + Math.random() * 2.2 }));
      S = { step: 0, steps: 42, frac: 0, holding: false, vents, hits: 0, knock: 0, time: 40 + (m >= 5 ? 4 : 0), flash: 0, t: 0 };
    } else if (kind === 'webs') {
      // Touch screens get a fatter blade: a fingertip can't hit a hair-thin line
      const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
      S = { layer: 0, layers: 4, strands: [], cutR: (coarse ? 6.5 : 4.5) + (G.pathFlags.dunedainSwords ? 1.5 : 0),
            total: 30 + (G.pathFlags.phialOfGaladriel ? 8 : 0) + (G.pathFlags.metStrider ? 3 : 0)
                 - (G.gollum && G.gollum.stage === 'guide' ? 6 : 0),   // Sméagol led you straight to her
            t: 0, recoil: 0, snaps: [], misses: [], missN: 0 };
      makeWeb();
    }
  }

  function makeWeb() {
    const n = 7 + S.layer * 2;                           // 7, 9, 11, 13 strands
    S.strands = [];
    for (let i = 0; i < n; i++) {
      // strands span the tunnel mouth (an ellipse around the centre)
      const a1 = Math.random() * Math.PI * 2, a2 = a1 + Math.PI * (0.6 + Math.random() * 0.8);
      // deeper in, more of them are old thick cables that take two cuts
      const tough = Math.random() < S.layer * 0.15 ? 2 : 1;
      S.strands.push([160 + Math.cos(a1) * 110, 105 + Math.sin(a1) * 70, 160 + Math.cos(a2) * 110, 105 + Math.sin(a2) * 70, tough]);
    }
  }

  // ── input ───────────────────────────────────────────────────────
  function canvasXY(e) {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)];
  }
  function onMove(e) {
    if (!running) return;
    if (kind === 'river') S.tx = clamp(canvasXY(e)[0], 40, W - 40);
  }
  function onUp() { if (running && kind === 'doom') S.holding = false; }
  function onBlur() { if (running && kind === 'doom') S.holding = false; }   // never stay stuck 'held'
  function noMenu(e) { if (running) e.preventDefault(); }
  function onKey(e) {
    if (!running) return;
    const down = e.type === 'keydown';
    if (kind === 'river' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { S.keys[e.key] = down; e.preventDefault(); }
    if (kind === 'doom' && (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w')) { S.holding = down; e.preventDefault(); }
  }
  function onClick(e) {
    if (!running) return;
    e.preventDefault();
    if (kind === 'doom') { S.holding = true; return; }
    if (kind === 'river') { S.tx = clamp(canvasXY(e)[0], 40, W - 40); return; }
    const [x, y] = canvasXY(e);
    if (kind === 'weathertop') {
      S.riders.forEach(rd => {
        const p = riderPos(rd);
        if (rd.cd <= 0 && Math.abs(x - p[0]) < 13 && y > p[1] - 26 && y < p[1] + 6) {
          rd.d = Math.min(175, rd.d + S.repel); rd.cd = 0.5; rd.flash = 0.3;
        }
      });
    } else if (kind === 'bridge') {
      S.orcs.forEach(o => { if (!o.dead && Math.abs(x - o.x) < 11 && Math.abs(y - (o.y - 6)) < 12) { o.dead = true; o.fall = 0; } });
    } else if (kind === 'webs') {
      let hit = false;
      for (let i = S.strands.length - 1; i >= 0; i--) {
        const s = S.strands[i];
        if (segDist(x, y, s) < S.cutR) {
          hit = true;
          if (s[4] > 1) { s[4]--; S.snaps.push({ s, t: 0.15, fray: true }); }   // frayed, still holding
          else { S.snaps.push({ s, t: 0.3 }); S.strands.splice(i, 1); }
          break;
        }
      }
      if (!hit) {                                         // a wild swing: blade caught, sleeve stuck
        S.t += 0.4; S.missN++;
        S.misses.push({ x, y, t: 0.35 });
      }
      if (!S.strands.length) {
        S.layer++;
        if (S.layer >= S.layers) return finish();
        makeWeb();
      }
    }
  }

  function segDist(px, py, s) {
    const [x1, y1, x2, y2] = s, dx = x2 - x1, dy = y2 - y1;
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy), 0, 1);
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  // ── WEATHERTOP ──────────────────────────────────────────────────
  const FIRE = [160, 135];
  function riderPos(rd) { return [FIRE[0] + Math.cos(rd.a) * rd.d * 1.1, FIRE[1] + Math.sin(rd.a) * rd.d * 0.55 + 6]; }

  function stepWeathertop(dt) {
    S.time -= dt;
    S.riders.forEach(rd => {
      if (rd.wait > 0) { rd.wait -= dt; return; }
      rd.cd -= dt; rd.flash -= dt;
      rd.d -= S.speed * dt * (rd.cd > 0 ? -1.5 : 1);
      rd.d = Math.min(rd.d, 180);
      if (rd.d < 24) { S.hits++; rd.d = 165; rd.wait = 1.5; S.wound = 0.5; }
    });
    if (S.wound) S.wound -= dt;
    if (S.time <= 0) return finish();
  }

  function drawWeathertop() {
    cx.fillStyle = '#0a0e24'; cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#c8c8e8'; S.stars.forEach(s => cx.fillRect(s[0] | 0, s[1] | 0, 1, 1));
    // dawn creeping in
    const dawn = 1 - S.time / 25;
    cx.fillStyle = 'rgba(120,80,60,' + (dawn * 0.35) + ')'; cx.fillRect(0, 0, W, H * 0.5);
    cx.fillStyle = '#1e2414'; cx.beginPath(); cx.ellipse(160, 150, 230, 125, 0, Math.PI, 0); cx.fill(); cx.fillRect(0, 150, W, H);
    cx.fillStyle = '#3a3a34';                            // ruined ring of stones
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; cx.fillRect(160 + Math.cos(a) * 130 | 0, 140 + Math.sin(a) * 45 | 0, 6, 10); }
    // fire
    const fl = Math.sin(performance.now() / 70) * 2;
    const g = cx.createRadialGradient(FIRE[0], FIRE[1], 2, FIRE[0], FIRE[1], 70);
    g.addColorStop(0, 'rgba(255,170,60,0.45)'); g.addColorStop(1, 'rgba(255,120,40,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#ff8a20'; cx.beginPath(); cx.moveTo(FIRE[0] - 6, FIRE[1]); cx.lineTo(FIRE[0], FIRE[1] - 14 - fl); cx.lineTo(FIRE[0] + 6, FIRE[1]); cx.fill();
    cx.fillStyle = '#ffd060'; cx.beginPath(); cx.moveTo(FIRE[0] - 3, FIRE[1]); cx.lineTo(FIRE[0], FIRE[1] - 8 + fl); cx.lineTo(FIRE[0] + 3, FIRE[1]); cx.fill();
    // the party around the fire
    const n = livingMembers().length;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 0.15 + i / Math.max(1, n - 1) * Math.PI * 0.7;
      const x = FIRE[0] + Math.cos(a) * 20, y = FIRE[1] + Math.sin(a) * 8 + 4;
      cx.fillStyle = '#5a3a1a'; cx.fillRect(x - 2 | 0, y - 7 | 0, 4, 6);
      cx.fillStyle = '#e8b890'; cx.fillRect(x - 1 | 0, y - 10 | 0, 3, 3);
    }
    // Riders, back to front
    S.riders.slice().sort((a, b) => riderPos(a)[1] - riderPos(b)[1]).forEach(rd => {
      const [x, y] = riderPos(rd);
      const sc = 0.8 + (1 - rd.d / 180) * 0.5;
      cx.fillStyle = rd.flash > 0 ? '#5a2a10' : '#050508';
      cx.beginPath(); cx.moveTo(x - 7 * sc, y); cx.lineTo(x, y - 26 * sc); cx.lineTo(x + 7 * sc, y); cx.fill();
      cx.fillStyle = rd.flash > 0 ? '#ffb040' : '#ff3020';
      cx.fillRect(x - 2 * sc | 0, y - 20 * sc | 0, 1, 1); cx.fillRect(x + 1 * sc | 0, y - 20 * sc | 0, 1, 1);
    });
    if (S.wound > 0) { cx.fillStyle = 'rgba(160,0,0,' + S.wound * 0.6 + ')'; cx.fillRect(0, 0, W, H); }
  }

  // ── BRIDGE OF KHAZAD-DÛM ────────────────────────────────────────
  const PX0 = 30, PX1 = 250;      // party screen x at progress 0 → 1
  function stepBridge(dt) {
    S.t += dt;
    if (S.stun > 0) S.stun -= dt; else S.p += S.speed * dt;
    S.b += S.bspeed * dt;
    const px = PX0 + S.p * (PX1 - PX0);
    S.spawn -= dt;
    if (S.spawn <= 0) {
      S.spawn = 0.7 + Math.random() * 0.8;
      const x = clamp(px + 60 + Math.random() * 120, px + 40, W - 8);
      S.orcs.push({ x, y: 150, vx: -(30 + Math.random() * 25), drop: 0.35, dead: false });
    }
    S.orcs.forEach(o => {
      if (o.dead) { o.fall += dt; return; }
      if (o.drop > 0) { o.drop -= dt; return; }
      o.x += o.vx * dt;
      if (Math.abs(o.x - px) < 8) { S.hits++; S.stun = 0.8; o.dead = true; o.fall = 1; S.flash = 0.3; }
    });
    S.orcs = S.orcs.filter(o => !(o.dead && o.fall > 0.6) && o.x > -10);
    if (S.flash) S.flash -= dt;
    if (S.b >= S.p) { S.caught = true; return finish(); }
    if (S.p >= 1) return finish();
  }

  function drawBridge() {
    cx.fillStyle = '#0c0a0a'; cx.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) { cx.fillStyle = '#1a1614'; cx.fillRect(i * 38 + 6, 0, 10, 150); } // pillars
    cx.fillStyle = '#2a2420'; cx.fillRect(0, 150, 262, 50);                                     // floor
    cx.fillStyle = '#050404'; cx.fillRect(262, 150, 58, 50);                                    // chasm
    cx.strokeStyle = '#4a4038'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(258, 151); cx.quadraticCurveTo(290, 138, 320, 151); cx.stroke(); // the bridge
    // Balrog glow from the left
    const bx = PX0 + S.b * (PX1 - PX0);
    const g = cx.createRadialGradient(bx, 110, 5, bx, 110, 90);
    g.addColorStop(0, 'rgba(255,90,20,0.9)'); g.addColorStop(0.4, 'rgba(200,40,10,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#100604'; cx.beginPath(); cx.moveTo(bx - 22, 150); cx.lineTo(bx - 10, 60); cx.lineTo(bx - 40, 70); cx.lineTo(bx, 40); cx.lineTo(bx + 40, 70); cx.lineTo(bx + 10, 60); cx.lineTo(bx + 22, 150); cx.fill();
    cx.fillStyle = '#ff6020'; cx.fillRect(bx - 4 | 0, 56, 2, 2); cx.fillRect(bx + 3 | 0, 56, 2, 2);
    // the party running
    const px = PX0 + S.p * (PX1 - PX0);
    const n = livingMembers().length;
    const ph = performance.now() / 90;
    for (let i = 0; i < n; i++) {
      const x = px - i * 7, step = S.stun > 0 ? 0 : Math.round(Math.sin(ph + i) * 1.5);
      cx.fillStyle = '#3a2a1a'; cx.fillRect(x - 2 + step | 0, 147, 2, 3); cx.fillRect(x + 1 - step | 0, 147, 2, 3);
      cx.fillStyle = ['#6a3a1a', '#2a5a2a', '#5a2a4a', '#2a3a6a', '#7a5a1a', '#4a4a4a'][i % 6]; cx.fillRect(x - 2 | 0, 141, 5, 6);
      cx.fillStyle = '#e8b890'; cx.fillRect(x - 1 | 0, 138, 3, 3);
    }
    cx.fillStyle = '#7a4a1a'; cx.fillRect(px + 4 | 0, 140, 7, 7);     // the keg, carried at a run
    // orcs
    S.orcs.forEach(o => {
      const y = o.drop > 0 ? 150 - o.drop * 120 : o.dead ? 150 + o.fall * 20 : 150;
      cx.fillStyle = o.dead ? '#2a3020' : '#4a5a2a';
      cx.fillRect(o.x - 3 | 0, y - 11 | 0, 7, 8); cx.fillRect(o.x - 2 | 0, y - 15 | 0, 5, 4);
      cx.fillStyle = '#ffe040'; if (!o.dead) { cx.fillRect(o.x - 1 | 0, y - 14 | 0, 1, 1); cx.fillRect(o.x + 1 | 0, y - 14 | 0, 1, 1); }
      cx.fillStyle = '#8a8a8a'; if (!o.dead) cx.fillRect(o.x - 6 | 0, y - 12 | 0, 3, 1);
    });
    if (S.flash > 0) { cx.fillStyle = 'rgba(160,0,0,0.35)'; cx.fillRect(0, 0, W, H); }
  }

  // ── SHELOB'S WEBS ───────────────────────────────────────────────
  function stepWebs(dt) {
    S.t += dt;
    if (G.pathFlags.phialOfGaladriel) {
      S.recoil -= dt;
      if (S.recoil <= -6) { S.recoil = 1.2; S.t = Math.max(0, S.t - 2); }  // the light flares; she shrinks back
    }
    S.snaps.forEach(s => s.t -= dt);
    S.snaps = S.snaps.filter(s => s.t > 0);
    S.misses.forEach(m => m.t -= dt);
    S.misses = S.misses.filter(m => m.t > 0);
    if (S.t >= S.total) { S.caught = true; return finish(); }
  }

  function drawWebs() {
    // Looking down the tunnel toward the way out. Each web you clear, you
    // run forward and the exit grows. She is BEHIND you: her legs reach in
    // from the edges of the frame as she closes.
    const k = clamp(S.t / S.total, 0, 1);
    const prog = S.layer / S.layers;
    cx.fillStyle = '#050403'; cx.fillRect(0, 0, W, H);
    for (let i = 7; i >= 0; i--) {                       // tunnel rings, far to near
      const f = (i + 1) / 8, sc = 0.15 + f * (1 + prog * 0.4);
      cx.fillStyle = i % 2 ? '#14100c' : '#1b1611';
      cx.beginPath(); cx.ellipse(160, 100, 160 * sc, 105 * sc, 0, 0, Math.PI * 2); cx.fill();
    }
    const exitR = 10 + prog * 36;                        // the way out, red with the light of Mordor
    const g = cx.createRadialGradient(160, 100, 2, 160, 100, exitR * 2.2);
    g.addColorStop(0, 'rgba(255,120,40,0.95)'); g.addColorStop(0.45, 'rgba(180,50,15,0.6)'); g.addColorStop(1, 'rgba(60,15,5,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#ff9a4a'; cx.beginPath(); cx.ellipse(160, 100, exitR * 0.8, exitR * 0.55, 0, 0, Math.PI * 2); cx.fill();

    // webs between you and the exit
    cx.lineWidth = 1.5;
    S.strands.forEach(s => {
      cx.strokeStyle = s[4] > 1 ? 'rgba(170,170,160,0.95)' : 'rgba(235,235,225,0.92)';
      cx.lineWidth = s[4] > 1 ? 3 : 1.5;
      cx.beginPath(); cx.moveTo(s[0], s[1]); cx.lineTo(s[2], s[3]); cx.stroke();
    });
    cx.lineWidth = 1.5;
    cx.strokeStyle = 'rgba(255,255,200,0.6)';
    S.snaps.forEach(sn => {
      if (sn.fray) {                                      // a nick in a thick strand: a quick flash where it was cut
        const s = sn.s; cx.strokeStyle = 'rgba(255,255,200,' + (sn.t / 0.15) + ')'; cx.lineWidth = 3;
        cx.beginPath(); cx.moveTo(s[0], s[1]); cx.lineTo(s[2], s[3]); cx.stroke(); cx.lineWidth = 1.5; cx.strokeStyle = 'rgba(255,255,200,0.6)';
        return;
      }
      const s = sn.s, m = 1 - sn.t / 0.3, mx = (s[0] + s[2]) / 2, my = (s[1] + s[3]) / 2;
      cx.beginPath(); cx.moveTo(s[0], s[1]); cx.lineTo(mx + (s[0] - mx) * m * 0.2, my + 10 * m);
      cx.moveTo(s[2], s[3]); cx.lineTo(mx + (s[2] - mx) * m * 0.2, my + 10 * m); cx.stroke();
    });

    // misses: the blade snags and the strands stick to you
    S.misses.forEach(m => {
      const a = m.t / 0.35;
      cx.strokeStyle = 'rgba(220,40,30,' + a + ')'; cx.lineWidth = 2;
      cx.beginPath(); cx.moveTo(m.x - 5, m.y - 5); cx.lineTo(m.x + 5, m.y + 5); cx.moveTo(m.x + 5, m.y - 5); cx.lineTo(m.x - 5, m.y + 5); cx.stroke();
    });
    if (S.misses.length) { cx.fillStyle = 'rgba(140,0,0,' + (0.18 * S.misses.at(-1).t / 0.35) + ')'; cx.fillRect(0, 0, W, H); }

    // her legs, reaching in from behind you
    const reach = S.recoil > 0 ? 0 : k;
    const leg = (x0, y0, dirx, diry, len, phase) => {
      const wob = Math.sin(performance.now() / 120 + phase) * 4;
      const kx = x0 + dirx * len * 0.55, ky = y0 + diry * len * 0.25 - 18 + wob;
      const ex = x0 + dirx * len, ey = y0 + diry * len * 0.6 + wob;
      cx.strokeStyle = '#1a120a'; cx.lineWidth = 6;
      cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(kx, ky); cx.lineTo(ex, ey); cx.stroke();
      cx.strokeStyle = '#3a2a18'; cx.lineWidth = 1;
      for (let i = 1; i < 6; i++) { const hx = x0 + (kx - x0) * i / 6, hy = y0 + (ky - y0) * i / 6; cx.beginPath(); cx.moveTo(hx, hy); cx.lineTo(hx + 3, hy - 4); cx.stroke(); }
    };
    if (reach > 0.05) {
      const len = 20 + reach * 150;
      leg(-5, H + 5, 1, -1, len, 0);            leg(W + 5, H + 5, -1, -1, len, 1.3);
      leg(-5, H * 0.55, 1, -0.2, len * 0.8, 2.1); leg(W + 5, H * 0.55, -1, -0.2, len * 0.8, 0.7);
    }
    // darkness closing in, and the Phial's light holding it back
    const v = cx.createRadialGradient(160, 100, 60, 160, 100, 220);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,' + (0.3 + k * 0.6) + ')');
    cx.fillStyle = v; cx.fillRect(0, 0, W, H);
    if (G.pathFlags.phialOfGaladriel) {
      const p = cx.createRadialGradient(160, H + 20, 5, 160, H + 20, S.recoil > 0 ? 260 : 120);
      p.addColorStop(0, 'rgba(220,230,255,0.55)'); p.addColorStop(1, 'rgba(220,230,255,0)');
      cx.fillStyle = p; cx.fillRect(0, 0, W, H);
    }
  }

  // ── RAPIDS OF SARN GEBIR ────────────────────────────────────────
  // Top-down: the river flows toward you. Steer around rocks; red marks
  // show where orc arrows are about to land.
  const BOAT_Y = 160;
  function stepRiver(dt) {
    S.t += dt; S.p += S.speed * dt;
    if (S.keys.ArrowLeft)  S.tx = clamp(S.tx - 160 * dt, 40, W - 40);
    if (S.keys.ArrowRight) S.tx = clamp(S.tx + 160 * dt, 40, W - 40);
    S.x += clamp(S.tx - S.x, -S.steer * dt, S.steer * dt);
    const flow = 70 + S.p * 40;                          // the river speeds up
    S.spawn -= dt;
    if (S.spawn <= 0 && S.p < 0.95) {
      S.spawn = (0.4 + Math.random() * 0.4) * (1 - S.p * 0.35);   // more rocks, closer together further down
      // Never wall the river off: keep new rocks clear of the ones just above
      let x = 0;
      for (let tries = 0; tries < 8; tries++) {
        x = 45 + Math.random() * (W - 90);
        if (!S.rocks.some(o => o.y < 50 && Math.abs(o.x - x) < 60)) break;
      }
      S.rocks.push({ x, y: -12, r: 6 + Math.random() * 7, hit: false });
    }
    S.mspawn -= dt;
    if (S.mspawn <= 0 && S.p < 0.92) {
      S.mspawn = 0.9 + Math.random() * 0.8;                       // orc arrows, often
      S.marks.push({ x: clamp(S.x + (Math.random() - 0.5) * 60, 45, W - 45), t: 1.3 });
      if (S.p > 0.5 && Math.random() < 0.45)                       // further down, they loose two at once
        S.marks.push({ x: clamp(S.x + (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 30), 45, W - 45), t: 1.3 });
    }
    S.rocks.forEach(r => {
      r.y += flow * dt;
      if (!r.hit && Math.abs(r.y - BOAT_Y) < r.r + 4 && Math.abs(r.x - S.x) < r.r + 5) { r.hit = true; S.hits++; S.flash = 0.35; Sound.play('hit'); }
    });
    S.rocks = S.rocks.filter(r => r.y < H + 20);
    S.marks.forEach(m => {
      m.t -= dt;
      if (m.t <= 0 && !m.done) { m.done = true; m.land = 0.25; Sound.play('shoot'); if (Math.abs(m.x - S.x) < 16) { S.hits++; S.flash = 0.35; } }
      if (m.land) m.land -= dt;
    });
    S.marks = S.marks.filter(m => !m.done || m.land > 0);
    if (S.flash > 0) S.flash -= dt;
    if (S.p >= 1) return finish();
  }

  function drawRiver() {
    const flow = 70 + S.p * 40, off = (S.t * flow) % 40;
    cx.fillStyle = '#2a4a6a'; cx.fillRect(0, 0, W, H);
    cx.fillStyle = 'rgba(200,220,240,0.35)';            // ripples / white water
    for (let y = -40 + off; y < H; y += 20) for (let x = 0; x < W; x += 30) cx.fillRect((x + (y * 7) % 30) | 0, y | 0, 8, 1);
    cx.fillStyle = '#3f5a2a';                             // banks
    cx.beginPath(); cx.moveTo(0, 0); for (let y = 0; y <= H; y += 10) cx.lineTo(30 + Math.sin((y - S.t * 80) / 25) * 6, y); cx.lineTo(0, H); cx.fill();
    cx.beginPath(); cx.moveTo(W, 0); for (let y = 0; y <= H; y += 10) cx.lineTo(W - 30 - Math.sin((y - S.t * 80) / 31) * 6, y); cx.lineTo(W, H); cx.fill();
    cx.fillStyle = '#2a3a1a';                             // orcs in the eastern reeds
    for (let y = -off; y < H; y += 40) { cx.fillRect(W - 18, y, 4, 8); cx.fillRect(W - 12, y + 18, 3, 7); }
    S.rocks.forEach(r => {
      cx.fillStyle = r.hit ? '#3a3a3a' : '#555048';
      cx.beginPath(); cx.ellipse(r.x, r.y, r.r, r.r * 0.7, 0, 0, Math.PI * 2); cx.fill();
      cx.strokeStyle = 'rgba(255,255,255,0.6)'; cx.lineWidth = 1;
      cx.beginPath(); cx.arc(r.x, r.y - 2, r.r + 2, Math.PI * 1.1, Math.PI * 1.9); cx.stroke();
    });
    S.marks.forEach(m => {
      if (!m.done) {
        const a = 1 - m.t / 1.3;
        cx.strokeStyle = 'rgba(255,60,40,' + (0.4 + a * 0.6) + ')'; cx.lineWidth = 2;
        cx.beginPath(); cx.moveTo(m.x - 8, BOAT_Y - 8); cx.lineTo(m.x + 8, BOAT_Y + 8); cx.moveTo(m.x + 8, BOAT_Y - 8); cx.lineTo(m.x - 8, BOAT_Y + 8); cx.stroke();
      } else {
        cx.fillStyle = '#3a2210'; for (let i = -2; i <= 2; i++) cx.fillRect(m.x + i * 4, BOAT_Y - 10 + Math.abs(i) * 2, 1, 9);
      }
    });
    // the elven boat, with the keg aboard
    cx.fillStyle = '#c8c8b8'; cx.beginPath(); cx.ellipse(S.x, BOAT_Y, 7, 16, 0, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = '#7a4a1a'; cx.fillRect(S.x - 3, BOAT_Y - 4, 6, 6);
    cx.fillStyle = '#e8b890'; cx.fillRect(S.x - 2, BOAT_Y + 4, 2, 2); cx.fillRect(S.x + 1, BOAT_Y - 9, 2, 2);
    if (S.flash > 0) { cx.fillStyle = 'rgba(160,0,0,' + S.flash + ')'; cx.fillRect(0, 0, W, H); }
  }

  // ── MOUNT DOOM: THE LAST CLIMB ───────────────────────────────────
  // A zig-zag path up the cone. Hold to climb; vents glow, then erupt.
  const DOOM_R = 0.6;                      // burn reach, in steps (≈17px along the path)
  function doomPos(step) {
    const t = step / S.steps;
    const row = Math.min(5, Math.floor(t * 6)), within = (t * 6) - row;
    const x = row % 2 ? 260 - within * 200 : 60 + within * 200;
    return [x, 185 - t * 160];
  }
  function stepDoom(dt) {
    S.t += dt; S.time -= dt;
    S.vents.forEach(v => {
      v.t -= dt;
      if (v.t <= 0) {
        if (v.state === 'idle')      { v.state = 'warn';  v.t = 1.3; }
        else if (v.state === 'warn') { v.state = 'erupt'; v.t = 0.8; Sound.play('rumble'); }
        else                         { v.state = 'idle';  v.t = 1.2 + Math.random() * 2.2; }
      }
      if (v.state === 'erupt' && Math.abs(S.step - v.step) < DOOM_R && S.knock <= 0) {   // exactly the red ring drawn round the vent
        S.hits++; S.knock = 0.9; S.flash = 0.4; S.step = Math.max(0, S.step - 2); Sound.play('hit');
      }
    });
    if (S.knock > 0) S.knock -= dt;
    else if (S.holding) S.step = Math.min(S.steps, S.step + dt * 5.5);
    if (S.flash > 0) S.flash -= dt;
    if (S.step >= S.steps) return finish();
    if (S.time <= 0) { S.caught = true; return finish(); }
  }
  function drawDoom() {
    const sky = cx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1a0604'); sky.addColorStop(1, '#5a1a08');
    cx.fillStyle = sky; cx.fillRect(0, 0, W, H);
    cx.fillStyle = 'rgba(255,90,0,0.9)'; cx.beginPath(); cx.ellipse(290, 22, 9, 4, 0, 0, Math.PI * 2); cx.fill();  // the Eye
    cx.fillStyle = '#000'; cx.fillRect(289, 18, 2, 8);
    cx.fillStyle = '#2a1a10'; cx.beginPath(); cx.moveTo(10, H); cx.lineTo(130, 12); cx.lineTo(190, 12); cx.lineTo(310, H); cx.fill(); // the cone
    cx.fillStyle = '#ff5a10'; cx.fillRect(140, 8, 40, 5);                                                   // the Crack, glowing
    cx.strokeStyle = '#4a3020'; cx.lineWidth = 4; cx.beginPath();                                          // the path
    for (let i = 0; i <= S.steps; i++) { const [x, y] = doomPos(i); if (i) cx.lineTo(x, y); else cx.moveTo(x, y); }
    cx.stroke();
    S.vents.forEach(v => {
      const [x, y] = doomPos(v.step);
      const rr = DOOM_R * 200 / 7;          // the burn zone, in pixels along the path
      if (v.state !== 'idle') {             // a red ring marks exactly where it will burn
        cx.strokeStyle = v.state === 'erupt' ? '#ffcc40' : (Math.sin(S.t * 20) > 0 ? '#ff4a20' : '#a02a10'); cx.lineWidth = 2;
        cx.beginPath(); cx.ellipse(x, y + 1, rr, 6, 0, 0, Math.PI * 2); cx.stroke();
      }
      cx.fillStyle = v.state === 'idle' ? '#3a1a0a' : v.state === 'warn' ? (Math.sin(S.t * 30) > 0 ? '#ff8a20' : '#a03a10') : '#ffcc40';
      cx.beginPath(); cx.ellipse(x, y + 1, 8, 3, 0, 0, Math.PI * 2); cx.fill();
      if (v.state === 'erupt') {
        const gr = cx.createLinearGradient(x, y - 44, x, y);
        gr.addColorStop(0, 'rgba(255,200,60,0)'); gr.addColorStop(1, 'rgba(255,120,20,0.95)');
        cx.fillStyle = gr; cx.fillRect(x - rr, y - 44, rr * 2, 46);
      }
    });
    const [px, py] = doomPos(S.step);
    const n = Math.max(1, livingMembers().length);
    for (let i = 0; i < n; i++) {
      const [x, y] = doomPos(Math.max(0, S.step - i * 0.6));
      cx.fillStyle = ['#6a3a1a', '#2a5a2a', '#5a2a4a', '#2a3a6a', '#7a5a1a', '#4a4a4a'][i % 6]; cx.fillRect(x - 2 | 0, y - 7 | 0, 4, 5);
      cx.fillStyle = '#e8b890'; cx.fillRect(x - 1 | 0, y - 10 | 0, 3, 3);
    }
    cx.fillStyle = '#7a4a1a'; cx.fillRect(px + 3 | 0, py - 8 | 0, 5, 5);   // the keg
    cx.fillStyle = 'rgba(200,180,160,0.6)';                                 // ash
    for (let i = 0; i < 40; i++) cx.fillRect(((i * 53 + S.t * 15) % W) | 0, ((i * 37 + S.t * 25) % H) | 0, 1, 1);
    if (S.flash > 0) { cx.fillStyle = 'rgba(255,120,0,' + S.flash * 0.6 + ')'; cx.fillRect(0, 0, W, H); }
  }

  // ── loop / HUD ──────────────────────────────────────────────────
  function hud() {
    const el = document.getElementById('battle-hud');
    if (!el) return;
    if (kind === 'weathertop') el.textContent = 'Until dawn: ' + Math.max(0, Math.ceil(S.time)) + 's   ·   Riders reached the fire: ' + S.hits;
    if (kind === 'bridge')     el.textContent = 'To the bridge: ' + Math.round(S.p * 100) + '%   ·   Balrog gap: ' + Math.max(0, Math.round((S.p - S.b) * 100)) + '   ·   Hit: ' + S.hits;
    if (kind === 'webs')       el.textContent = 'Web ' + Math.min(S.layer + 1, S.layers) + ' of ' + S.layers + '   ·   Strands left: ' + S.strands.length + '   ·   She\'s ' + Math.max(0, Math.ceil((S.total - S.t) * 2)) + ' yards behind you';
    if (kind === 'river')      el.textContent = 'Through the rapids: ' + Math.round(Math.min(1, S.p) * 100) + '%   ·   Hits: ' + S.hits;
    if (kind === 'doom')       el.textContent = (S.knock > 0 ? 'Burned!' : S.holding ? 'Climbing' : 'Waiting') + '  ·  Summit ' + Math.round(S.step / S.steps * 100) + '%  ·  Burns ' + S.hits + '  ·  Eye in ' + Math.max(0, Math.ceil(S.time)) + 's';
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (kind === 'weathertop') { stepWeathertop(dt); if (running) drawWeathertop(); }
    if (kind === 'bridge')     { stepBridge(dt);     if (running) drawBridge(); }
    if (kind === 'webs')       { stepWebs(dt);       if (running) drawWebs(); }
    if (kind === 'river')      { stepRiver(dt);      if (running) drawRiver(); }
    if (kind === 'doom')       { stepDoom(dt);       if (running) drawDoom(); }
    hud();
    if (running) requestAnimationFrame(loop);
  }

  function perf() {
    if (kind === 'weathertop') return { perf: clamp(1 - S.hits / 4, 0, 1), hits: S.hits };
    if (kind === 'bridge') {
      if (S.caught) return { perf: 0, hits: S.hits, caught: true };
      const gap = S.p - S.b;
      return { perf: clamp(1 - S.hits * 0.18 - (gap < 0.12 ? 0.25 : 0), 0, 1), hits: S.hits };
    }
    if (kind === 'river') return { perf: clamp(1 - S.hits * 0.13, 0, 1), hits: S.hits };
    if (kind === 'doom') {
      if (S.caught) return { perf: 0, hits: S.hits, caught: true };
      return { perf: clamp(1 - S.hits * 0.2, 0.2, 1), hits: S.hits };
    }
    if (kind === 'webs') {
      if (S.caught) return { perf: clamp(S.layer / S.layers * 0.6, 0, 0.6), hits: S.layers - S.layer, caught: true };
      return { perf: clamp(1 - (S.t / S.total) * 0.35, 0.65, 1), hits: 0 };
    }
  }

  function finish() {
    if (!running) return;
    running = false;
    cv.removeEventListener('pointerdown', onClick);
    cv.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    window.removeEventListener('blur', onBlur);
    cv.removeEventListener('contextmenu', noMenu);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKey);
    const res = perf();
    const done = resolveFn; resolveFn = null;
    UI.closeModal();
    done(res);
  }

  function start(k) {
    kind = k;
    return new Promise(res => {
      resolveFn = res;
      const intro = INTRO[k];
      UI.showModal(intro.title,
        '<p>' + intro.text + '</p>' +
        '<p class="hint">Party strength: ' + mightLabel() + '. Better-armed, healthier parties have an easier time.</p>' +
        '<div id="battle-hud" class="hunt-hud">Ready…</div>' +
        '<canvas id="battle-canvas" class="battle-canvas" width="' + W + '" height="' + H + '"></canvas>',
        '<button class="btn" id="battle-go">Begin</button>', true);
      cv = document.getElementById('battle-canvas');
      cx = cv.getContext('2d');
      cx.imageSmoothingEnabled = false;
      setup();
      ({ weathertop: drawWeathertop, bridge: drawBridge, webs: drawWebs, river: drawRiver, doom: drawDoom })[kind]();
      document.getElementById('battle-go').onclick = () => {
        Sound.play('drum');
        document.getElementById('battle-go').remove();
        cv.addEventListener('pointerdown', onClick);
        cv.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
        window.addEventListener('blur', onBlur);
        cv.addEventListener('contextmenu', noMenu);
        window.addEventListener('keydown', onKey);
        window.addEventListener('keyup', onKey);
        running = true; last = performance.now();
        requestAnimationFrame(loop);
      };
    });
  }

  // _peek is for automated tests only
  return { start, _peek: () => ({ kind, S, riderPos, PX0, PX1, W, H }) };
})();
