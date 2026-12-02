// ═══════════════════════════════════════════ HUNTING MINIGAME
// Click or tap animals to loose an arrow at them. 30 seconds, one arrow per
// shot. What you bring down is weighed afterwards — and, as on the Oregon
// Trail, you can only carry so much back to camp.

const Hunt = (() => {
  const W = 320, H = 170, DURATION = 30;

  const ANIMALS = {
    rabbit:   { name: 'rabbit',   lbs: 4,   speed: 55, w: 10, h: 7,  body: '#8a8278', accent: '#e8e0d8' },
    pheasant: { name: 'pheasant', lbs: 3,   speed: 75, w: 10, h: 7,  body: '#8a4a1a', accent: '#2a6a3a', fly: true },
    goat:     { name: 'goat',     lbs: 45,  speed: 35, w: 18, h: 14, body: '#d8d0c0', accent: '#5a5048' },
    deer:     { name: 'deer',     lbs: 80,  speed: 45, w: 22, h: 17, body: '#a8743a', accent: '#e8d0a8' },
    boar:     { name: 'boar',     lbs: 110, speed: 30, w: 21, h: 13,  body: '#4a3020', accent: '#d8d0b8' },
    stag:     { name: 'stag',     lbs: 160, speed: 40, w: 25, h: 20, body: '#8a5a2a', accent: '#d8c090', antlers: true },
    // Moria: foraging in the dark halls, Gollum-style
    rat:      { name: 'cave rat', lbs: 2,   speed: 70, w: 9,  h: 5,  body: '#4a4238', accent: '#8a7a6a' },
    cavefish: { name: 'blind cave fish', lbs: 6, speed: 26, w: 13, h: 5, body: '#c8ccd4', accent: '#f0f0f4', fish: true },
  };

  // The black pools of Moria (x0, x1, y) — fish only ever swim in these
  const POOLS = [[30, 120, 138], [180, 290, 150]];

  const FAUNA = {
    shire:    [['rabbit', 5], ['pheasant', 3], ['deer', 2], ['stag', 0.5]],
    plains:   [['rabbit', 4], ['pheasant', 2], ['deer', 3], ['stag', 1]],
    river:    [['rabbit', 4], ['pheasant', 4], ['deer', 2]],
    forest:   [['rabbit', 3], ['boar', 2.5], ['deer', 3], ['stag', 1]],
    mountain: [['goat', 4], ['rabbit', 2]],
    marsh:    [['pheasant', 5], ['rabbit', 2]],
    dark:     [['rat', 5], ['cavefish', 3]],
  };

  let cv, cx, running, timeLeft, animals, arrows, carcasses, shot, spawnT, last, done, terrain, lbsShot, flash, sceneKey, huntT = 0;
  let torch = [160, 110];   // Moria: where your torch is pointing

  function pickSpecies() {
    const list = FAUNA[terrain] || FAUNA.shire;
    const total = list.reduce((s, a) => s + a[1], 0);
    let r = Math.random() * total;
    for (const [k, w] of list) { r -= w; if (r <= 0) return k; }
    return list[0][0];
  }

  function spawn() {
    const k = pickSpecies(), a = ANIMALS[k];
    if (a.fish) {                                   // rises somewhere in a pool, drifts, sinks again
      const [x0, x1, py] = pick(POOLS);
      animals.push({ k, a, x: x0 + 10 + Math.random() * (x1 - x0 - 20), y: py, dir: Math.random() < 0.5 ? 1 : -1,
        speed: a.speed, pause: 0, t: 0, life: 2.5 + Math.random() * 2, pool: [x0, x1], dead: false });
      return;
    }
    const dir = Math.random() < 0.5 ? 1 : -1;
    const y = a.fly ? 20 + Math.random() * 40 : terrain === 'dark' ? 85 + Math.random() * 40 : 75 + Math.random() * 75;
    animals.push({ k, a, x: dir > 0 ? -a.w : W + a.w, y, dir, speed: a.speed * (0.8 + Math.random() * 0.5),
      pause: 0, t: Math.random() * 10, dead: false });
  }

  function drawAnimal(o) {
    const a = o.a, x = Math.round(o.x), y = Math.round(o.y);
    const f = o.dir;
    cx.save();
    cx.translate(x, y);
    if (o.dead) { cx.rotate(Math.PI / 2 * f); }
    cx.scale(f, 1);
    const leg = o.dead ? 0 : Math.round(Math.sin(o.t * 14) * 1.5);
    cx.fillStyle = a.body;
    if (!a.fly && !a.fish) {
      const lh = Math.max(2, Math.round(a.h * 0.4));
      cx.fillRect(-a.w / 2 + 1 + leg, 0, 2, lh); cx.fillRect(a.w / 2 - 3 - leg, 0, 2, lh);
    }
    cx.fillRect(-a.w / 2, -a.h * 0.6, a.w, a.h * 0.6);                       // body
    cx.fillRect(a.w / 2 - 2, -a.h, Math.max(3, a.w * 0.25), a.h * 0.5);       // head
    cx.fillStyle = a.accent;
    cx.fillRect(-a.w / 2, -a.h * 0.25, a.w * 0.5, 2);
    if (a.antlers) {
      cx.fillStyle = '#5a3a1a';
      cx.fillRect(a.w / 2 - 1, -a.h - 5, 1, 5); cx.fillRect(a.w / 2 + 2, -a.h - 5, 1, 5);
      cx.fillRect(a.w / 2 - 3, -a.h - 5, 3, 1); cx.fillRect(a.w / 2 + 2, -a.h - 5, 3, 1);
    }
    if (a.fly && !o.dead) { cx.fillStyle = a.accent; cx.fillRect(-2, -a.h * 0.6 - (leg > 0 ? 3 : 0), 4, 2); }
    cx.restore();
  }

  // The hunting ground looks like where you are: same region, season and
  // weather as the travel scene (see Scene.backdrop).
  function drawBg() {
    if (terrain === 'dark') return drawMoriaBg();
    Scene.backdrop(cx, W, H, { key: sceneKey, season: seasonOf(currentMonth()), weather: G.weather ? G.weather.type : 'clear', horizon: 50 });
  }

  function drawMoriaBg() {
    cx.fillStyle = '#16120f'; cx.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) {                       // great pillars
      cx.fillStyle = '#3a3229'; cx.fillRect(i * 48 + 10, 0, 14, 70);
      cx.fillStyle = '#4a4034'; cx.fillRect(i * 48 + 6, 66, 22, 6);
    }
    cx.fillStyle = '#2e2720'; cx.fillRect(0, 72, W, H - 72);   // the floor
    cx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let i = 0; i < 30; i++) cx.fillRect((i * 37) % W, 76 + (i * 29) % (H - 80), 6, 1);
    POOLS.forEach(([x0, x1, y]) => {                     // black still water
      cx.fillStyle = '#050608'; cx.beginPath(); cx.ellipse((x0 + x1) / 2, y, (x1 - x0) / 2, 11, 0, 0, Math.PI * 2); cx.fill();
      cx.fillStyle = 'rgba(160,170,200,0.12)'; cx.fillRect((x0 + x1) / 2 - 20 + Math.sin(huntT * 2) * 6, y - 3, 14, 1);
    });
  }

  // In Moria you only see what your torch lights up.
  // Outside the torchlight it's pitch black: all you'll catch out there is
  // the glint of a rat's eyes when it moves.
  function drawDarkness() {
    const r = 62 + Math.sin(huntT * 9) * 2 + Math.sin(huntT * 23) * 1.5;      // the flame flickers
    const g = cx.createRadialGradient(torch[0], torch[1], 10, torch[0], torch[1], r);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.15)'); g.addColorStop(0.8, 'rgba(0,0,0,0.8)'); g.addColorStop(1, 'rgba(0,0,0,0.985)');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    const w = cx.createRadialGradient(torch[0], torch[1], 0, torch[0], torch[1], r * 0.7);   // warm torchlight, fading out
    w.addColorStop(0, 'rgba(255,160,70,0.16)'); w.addColorStop(1, 'rgba(255,160,70,0)');
    cx.fillStyle = w; cx.beginPath(); cx.arc(torch[0], torch[1], r * 0.7, 0, Math.PI * 2); cx.fill();
    animals.forEach(a => {                                                   // eyes in the dark
      if (a.dead || a.k !== 'rat') return;
      if (Math.hypot(a.x - torch[0], a.y - torch[1]) < r * 0.8) return;
      if (Math.sin(huntT * 3 + a.x * 0.1) < 0.2) return;                   // only now and then
      cx.fillStyle = 'rgba(255,210,140,0.35)'; cx.fillRect(Math.round(a.x) - 2, Math.round(a.y) - 3, 1, 1); cx.fillRect(Math.round(a.x) + 1, Math.round(a.y) - 3, 1, 1);
    });
  }

  function drawHud() {
    const hud = document.getElementById('hunt-hud');
    if (hud) hud.textContent = 'Time ' + Math.max(0, Math.ceil(timeLeft)) + 's   ·   Arrows ' + G.supplies.arrows + '   ·   Shot ' + lbsShot + ' lbs';
    // the hunter
    cx.fillStyle = '#2a5a2a'; cx.fillRect(W / 2 - 3, H - 12, 6, 8);
    cx.fillStyle = '#e8b890'; cx.fillRect(W / 2 - 2, H - 15, 4, 3);
    if (flash) { cx.fillStyle = '#fff'; cx.font = 'bold 10px monospace'; cx.textBaseline = 'top'; cx.fillText(flash.text, Math.round(flash.x), Math.round(flash.y)); }
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    timeLeft -= dt;
    spawnT -= dt;
    if (spawnT <= 0) { spawn(); spawnT = terrain === 'dark' ? 1.2 + Math.random() * 1.4 : (0.9 + Math.random() * 1.4) / (gameAbundance() * weatherAbundance()); }

    animals.forEach(o => {
      if (o.dead) return;
      o.t += dt;
      if (o.pause > 0) { o.pause -= dt; return; }
      if (!o.a.fly && Math.random() < 0.004) o.pause = 0.5 + Math.random();
      o.x += o.dir * o.speed * dt;
      if (o.a.fly) o.y += Math.sin(o.t * 4) * 0.4;
      if (o.a.fish) {
        if (o.x < o.pool[0] + 6 || o.x > o.pool[1] - 6) o.dir *= -1;
        o.life -= dt;
      }
    });
    animals = animals.filter(o => o.dead || ((o.x > -30 && o.x < W + 30) && !(o.a.fish && o.life <= 0)));

    arrows.forEach(ar => {
      ar.p += dt / 0.15;
      if (ar.p >= 1 && !ar.hit) {
        ar.hit = true;
        const target = animals.find(o => !o.dead &&
          Math.abs(ar.tx - o.x) <= o.a.w / 2 + 2 && ar.ty <= o.y + o.a.h * 0.4 + 2 && ar.ty >= o.y - o.a.h - 3);
        if (target) {
          target.dead = true;
          lbsShot += target.a.lbs;
          Sound.play('hit');
          flash = { text: '+' + target.a.lbs + ' ' + target.a.name, x: clamp(target.x - 15, 0, W - 70), y: target.y - 20, t: 1 };
        }
      }
    });
    arrows = arrows.filter(a => a.p < 1.2);
    if (flash) { flash.t -= dt; flash.y -= dt * 10; if (flash.t <= 0) flash = null; }

    drawBg();
    animals.filter(o => o.dead).forEach(drawAnimal);
    animals.filter(o => !o.dead).forEach(drawAnimal);
    if (terrain === 'dark') drawDarkness();
    else Scene.weatherFx(cx, W, H, G.weather ? G.weather.type : 'clear', huntT);
    huntT += dt;
    arrows.forEach(ar => {
      const p = Math.min(1, ar.p);
      const x = ar.sx + (ar.tx - ar.sx) * p, y = ar.sy + (ar.ty - ar.sy) * p;
      const ang = Math.atan2(ar.ty - ar.sy, ar.tx - ar.sx);
      cx.strokeStyle = '#3a2210'; cx.lineWidth = 1; cx.beginPath();
      cx.moveTo(x, y); cx.lineTo(x - Math.cos(ang) * 7, y - Math.sin(ang) * 7); cx.stroke();
    });
    drawHud();

    if (timeLeft <= 0 || (G.supplies.arrows <= 0 && arrows.length === 0)) return finish();
    requestAnimationFrame(loop);
  }

  function onShoot(e) {
    if (!running || G.supplies.arrows <= 0) return;
    e.preventDefault();
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
    G.supplies.arrows--;
    shot++;
    if (terrain === 'dark') { torch = [x, y]; changeAttention(1); if (typeof addDrums === 'function') addDrums(1); }   // noise carries in the deep
    Sound.play('shoot');
    arrows.push({ sx: W / 2, sy: H - 14, tx: x, ty: y, p: 0, hit: false });
  }

  function finish() {
    if (!running) return;
    running = false;
    cv.removeEventListener('pointerdown', onShoot);
    cv.removeEventListener('pointermove', onTorch);
    const cap = 100 + G.supplies.ponies * 50;
    let lbs = lbsShot;
    const hf = memberByRole('hop_farmer');
    if (hf && lbs > 0) lbs = Math.round(lbs * 1.2);  // knows how to dress game properly
    const room = typeof foodRoom === 'function' ? foodRoom() : cap;
    const carried = Math.min(lbs, cap, room);
    const lines = [];
    if (lbsShot === 0) lines.push('You came back empty-handed.');
    else {
      lines.push('You brought down ' + lbsShot + ' lbs of game with ' + shot + ' arrow' + (shot === 1 ? '' : 's') + '.');
      if (hf) lines.push(hf.name + ' dressed it carefully (+20%).');
      else if (missed('hop_farmer')) lines.push(missed('hop_farmer') + ' would have known how to dress it properly.');
      if (lbs > cap && cap <= room) lines.push('But with ' + G.supplies.ponies + ' pon' + (G.supplies.ponies === 1 ? 'y' : 'ies') + ', you can only carry ' + cap + ' lbs back to camp.');
      else if (lbs > room) lines.push('But your packs are nearly full: there is only room for ' + room + ' lbs more.');
    }
    const cb = done;
    UI.showModal('The Hunt',
      '<p>' + lines.join('</p><p>') + '</p><p><strong>+' + carried + ' lbs of food.</strong></p>',
      '<button class="btn" id="hunt-ok">Back to camp</button>', true);
    document.getElementById('hunt-ok').onclick = () => { UI.closeModal(); cb(carried, lbsShot, shot); };
  }

  // Weather changes the hunt: storms and snow keep animals in cover.
  function weatherAbundance() {
    const w = G.weather ? G.weather.type : 'clear';
    return w === 'storm' ? 0.6 : w === 'snow' ? 0.75 : w === 'rain' ? 0.85 : 1;
  }

  function onTorch(e) {
    if (!running || terrain !== 'dark') return;
    const r = cv.getBoundingClientRect();
    torch = [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)];
  }

  function start(terrainKey, onDone) {
    sceneKey = terrainKey;
    terrain = FAUNA[terrainKey] ? terrainKey : 'shire';
    done = onDone;
    animals = []; arrows = []; shot = 0; lbsShot = 0; spawnT = 0.3; timeLeft = DURATION; flash = null; torch = [160, 110];
    const moria = terrain === 'dark';
    UI.showModal(moria ? 'Foraging in the Dark' : 'Hunting',
      (moria
        ? '<p class="hunt-help">Nothing much lives in the deep halls — but rats scurry along the floor, and pale blind fish rise in the black pools. Move your torch to search; click to shoot. Every shot echoes a long way down here.</p>'
        : '<p class="hunt-help">Click or tap an animal to shoot. Lead moving targets. Each shot uses an arrow.' +
      (gameAbundance() < 0.7 ? ' <b>It is winter — game is scarce.</b>' : gameAbundance() > 1.1 ? ' Summer — game is plentiful.' : '') +
      (weatherAbundance() < 0.9 ? ' The ' + (G.weather ? G.weather.label.toLowerCase() : 'weather') + ' keeps animals in cover.' : '') +
      (G.weather && G.weather.type === 'fog' ? ' Fog — hard to see far.' : '') + '</p>') +
      '<div id="hunt-hud" class="hunt-hud"></div><canvas id="hunt-canvas" width="' + W + '" height="' + H + '"></canvas>',
      '<button class="btn-sec" id="hunt-stop">Stop hunting</button>', true);
    cv = document.getElementById('hunt-canvas');
    cx = cv.getContext('2d');
    cx.imageSmoothingEnabled = false;
    cv.addEventListener('pointerdown', onShoot);
    cv.addEventListener('pointermove', onTorch);
    document.getElementById('hunt-stop').onclick = finish;
    running = true;
    last = performance.now();
    requestAnimationFrame(loop);
  }

  // _peek is for automated tests only
  return { start, _peek: () => ({ animals, W, H }) };
})();
