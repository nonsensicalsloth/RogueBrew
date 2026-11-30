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
//   webs       — cut through Shelob's webs before she reaches you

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
      title: 'Shelob\'s Lair',
      text: 'The tunnel is choked with webs. Click each strand to cut it. Clear every web before she reaches you.',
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
    } else if (kind === 'webs') {
      S = { layer: 0, layers: 3, strands: [], cutR: G.pathFlags.dunedainSwords ? 10 : 7,
            total: 24 + (G.pathFlags.phialOfGaladriel ? 8 : 0) + (G.pathFlags.metStrider ? 3 : 0)
                 - (G.gollum && G.gollum.stage === 'guide' ? 6 : 0),   // Sméagol led you straight to her
            t: 0, recoil: 0, snaps: [] };
      makeWeb();
    }
  }

  function makeWeb() {
    const n = 6 + S.layer * 2;
    S.strands = [];
    for (let i = 0; i < n; i++) {
      // strands span the tunnel mouth (an ellipse around the centre)
      const a1 = Math.random() * Math.PI * 2, a2 = a1 + Math.PI * (0.6 + Math.random() * 0.8);
      S.strands.push([160 + Math.cos(a1) * 110, 105 + Math.sin(a1) * 70, 160 + Math.cos(a2) * 110, 105 + Math.sin(a2) * 70]);
    }
  }

  // ── input ───────────────────────────────────────────────────────
  function onClick(e) {
    if (!running) return;
    e.preventDefault();
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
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
      for (let i = S.strands.length - 1; i >= 0; i--) {
        const s = S.strands[i];
        if (segDist(x, y, s) < S.cutR) { S.snaps.push({ s, t: 0.3 }); S.strands.splice(i, 1); break; }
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
    if (S.t >= S.total) { S.caught = true; return finish(); }
  }

  function drawWebs() {
    cx.fillStyle = '#0a0806'; cx.fillRect(0, 0, W, H);
    // tunnel mouth
    cx.fillStyle = '#1a1612'; cx.beginPath(); cx.ellipse(160, 105, 120, 78, 0, 0, Math.PI * 2); cx.fill();
    // Shelob, growing closer
    const k = S.t / S.total;
    const ey = 105, spread = 6 + k * 30, size = 1 + k * 4;
    cx.fillStyle = 'rgba(40,30,20,' + (0.2 + k * 0.6) + ')';
    cx.beginPath(); cx.ellipse(160, ey, 20 + k * 80, 12 + k * 50, 0, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = S.recoil > 0 ? '#606080' : '#b0ff60';
    for (let i = -2; i <= 2; i++) { cx.beginPath(); cx.arc(160 + i * spread, ey - Math.abs(i) * spread * 0.3, size, 0, Math.PI * 2); cx.fill(); }
    // Phial light
    if (G.pathFlags.phialOfGaladriel) {
      const g = cx.createRadialGradient(160, 190, 5, 160, 190, S.recoil > 0 ? 220 : 110);
      g.addColorStop(0, 'rgba(220,230,255,0.55)'); g.addColorStop(1, 'rgba(220,230,255,0)');
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    }
    // webs
    cx.strokeStyle = 'rgba(230,230,220,0.9)'; cx.lineWidth = 1.5;
    S.strands.forEach(s => { cx.beginPath(); cx.moveTo(s[0], s[1]); cx.lineTo(s[2], s[3]); cx.stroke(); });
    cx.strokeStyle = 'rgba(255,255,200,0.6)';
    S.snaps.forEach(sn => { const s = sn.s, m = 1 - sn.t / 0.3; const mx = (s[0] + s[2]) / 2, my = (s[1] + s[3]) / 2;
      cx.beginPath(); cx.moveTo(s[0], s[1]); cx.lineTo(mx + (s[0] - mx) * m * 0.2, my + 10 * m); cx.moveTo(s[2], s[3]); cx.lineTo(mx + (s[2] - mx) * m * 0.2, my + 10 * m); cx.stroke(); });
  }

  // ── loop / HUD ──────────────────────────────────────────────────
  function hud() {
    const el = document.getElementById('battle-hud');
    if (!el) return;
    if (kind === 'weathertop') el.textContent = 'Until dawn: ' + Math.max(0, Math.ceil(S.time)) + 's   ·   Riders reached the fire: ' + S.hits;
    if (kind === 'bridge')     el.textContent = 'To the bridge: ' + Math.round(S.p * 100) + '%   ·   Balrog gap: ' + Math.max(0, Math.round((S.p - S.b) * 100)) + '   ·   Hit: ' + S.hits;
    if (kind === 'webs')       el.textContent = 'Web ' + Math.min(S.layer + 1, S.layers) + ' of ' + S.layers + '   ·   Strands left: ' + S.strands.length + '   ·   She arrives in ' + Math.max(0, Math.ceil(S.total - S.t)) + 's';
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (kind === 'weathertop') { stepWeathertop(dt); if (running) drawWeathertop(); }
    if (kind === 'bridge')     { stepBridge(dt);     if (running) drawBridge(); }
    if (kind === 'webs')       { stepWebs(dt);       if (running) drawWebs(); }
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
    if (kind === 'webs') {
      if (S.caught) return { perf: clamp(S.layer / S.layers * 0.6, 0, 0.6), hits: S.layers - S.layer, caught: true };
      return { perf: clamp(1 - (S.t / S.total) * 0.35, 0.65, 1), hits: 0 };
    }
  }

  function finish() {
    if (!running) return;
    running = false;
    cv.removeEventListener('pointerdown', onClick);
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
      if (kind === 'weathertop') drawWeathertop(); else if (kind === 'bridge') drawBridge(); else drawWebs();
      document.getElementById('battle-go').onclick = () => {
        document.getElementById('battle-go').remove();
        cv.addEventListener('pointerdown', onClick);
        running = true; last = performance.now();
        requestAnimationFrame(loop);
      };
    });
  }

  // _peek is for automated tests only
  return { start, _peek: () => ({ kind, S, riderPos, PX0, PX1, W, H }) };
})();
