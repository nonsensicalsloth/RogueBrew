// ═══════════════════════════════════════════ TRAVEL SCENE
// A side-scrolling pixel scene in the spirit of the Oregon Trail wagon screen:
// the pony with the keg and the living members of the party walk east while
// the land scrolls past. Terrain, sky and weather follow where you are.
//
// Scene.paint() is pure drawing, so it is also used for the larger
// landmark-arrival pictures.

const Scene = (() => {
  const PAL = {
    shire:    { sky: ['#9dd3e8', '#d8eef2'], far: '#7aa860', mid: '#4f8a34', ground: '#6a9a3a', road: '#a8905a', near: '#3f7a2a' },
    plains:   { sky: ['#a9cfe0', '#e8e2c0'], far: '#9aa66a', mid: '#7a8a3a', ground: '#a8a050', road: '#b89a62', near: '#7a7a30' },
    mountain: { sky: ['#7a9ab0', '#c8d4dc'], far: '#8a92a0', mid: '#5f6470', ground: '#7a7a68', road: '#9a8e74', near: '#55554a' },
    forest:   { sky: ['#7abaa0', '#c0dcc0'], far: '#3f6a44', mid: '#24502a', ground: '#3a5a2a', road: '#6a5a3a', near: '#1f401f' },
    river:    { sky: ['#9dd3e8', '#d8eef2'], far: '#7aa860', mid: '#4f8a34', ground: '#6a9a3a', road: '#a8905a', near: '#3f7a2a', water: '#3a6a9a' },
    marsh:    { sky: ['#8a9a7a', '#b8bca0'], far: '#5a6a4a', mid: '#4a5a3a', ground: '#4a5a3a', road: '#5a5a3a', near: '#3a4a2a', water: '#2a3a2a' },
    dark:     { sky: ['#08080c', '#14141c'], far: '#1a1a22', mid: '#24242e', ground: '#1e1a16', road: '#2a2620', near: '#141210' },
    mordor:   { sky: ['#2a0e06', '#7a2a0a'], far: '#3a1a10', mid: '#2a140a', ground: '#2a1a0a', road: '#3a2a1a', near: '#1a0e06' },
  };

  function paletteFor(loc) {
    const l = (loc || '').toLowerCase();
    if (/mordor|doom|black gate|gorgoroth|nurn|ungol|morgul|nargil/.test(l)) return 'mordor';
    if (/moria|khazad|mines/.test(l))                          return 'dark';
    if (/caradhras|redhorn|pass|misty/.test(l))                return 'mountain';
    if (/forest|fangorn|lothlórien|lothlorien|trollshaws/.test(l)) return 'forest';
    if (/marsh|midgewater|dead/.test(l))                       return 'marsh';
    if (/river|brandywine|hoarwell|anduin|bruinen|ford|glanduin|isen|entwash|poros|argonath/.test(l)) return 'river';
    if (/bree|edoras|minas tirith|rohan|weathertop|dunland/.test(l)) return 'plains';
    return 'shire';
  }

  // Deterministic pseudo-random from an integer
  function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function hills(ctx, W, baseY, amp, freq, offset, color, H, jag) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 2) {
      const wx = x + offset;
      let y = baseY - amp * (0.5 + 0.5 * Math.sin(wx * freq)) - amp * 0.35 * Math.sin(wx * freq * 2.7 + 1.3);
      if (jag) y -= Math.abs(Math.sin(wx * freq * 6)) * amp * 0.5;
      ctx.lineTo(x, Math.round(y));
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  // Draw repeating props at stable world positions
  function props(spacing, offset, W, fn) {
    const k0 = Math.floor(offset / spacing) - 1;
    const k1 = Math.ceil((offset + W) / spacing) + 1;
    for (let k = k0; k <= k1; k++) {
      const r = hash(k);
      const x = Math.round(k * spacing + r * spacing * 0.8 - offset);
      fn(x, k, r);
    }
  }

  function tree(ctx, key, x, gy, r, c) {
    const h = 10 + Math.round(r * 10);
    if (key === 'forest' || key === 'mountain') {
      ctx.fillStyle = c;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x - 6 + i, gy - i * h / 3);
        ctx.lineTo(x, gy - h - 6 - i * 2);
        ctx.lineTo(x + 6 - i, gy - i * h / 3);
        ctx.closePath(); ctx.fill();
      }
    } else if (key === 'marsh') {
      ctx.fillStyle = c;
      for (let i = -2; i <= 2; i++) ctx.fillRect(x + i * 2, gy - 4 - Math.round(hash(x + i) * 6), 1, 6);
    } else if (key === 'mordor') {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(x - 5, gy); ctx.lineTo(x - 1, gy - h); ctx.lineTo(x + 2, gy - h / 2); ctx.lineTo(x + 5, gy); ctx.closePath(); ctx.fill();
    } else if (key === 'dark') {
      ctx.fillStyle = c; ctx.fillRect(x - 3, gy - 40, 6, 40); ctx.fillRect(x - 5, gy - 42, 10, 3);
    } else {
      ctx.fillStyle = '#5a3a1a'; ctx.fillRect(x - 1, gy - h / 2, 2, h / 2);
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, gy - h / 2 - 3, 4 + r * 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  const CLOAKS = ['#6a3a1a', '#2a5a2a', '#5a2a4a', '#2a3a6a', '#7a5a1a', '#4a4a4a'];

  function hobbit(ctx, x, gy, phase, cloak, walking) {
    const step = walking ? Math.round(Math.sin(phase) * 1.5) : 0;
    ctx.fillStyle = '#3a2a1a';                          // legs / feet
    ctx.fillRect(x - 2 + step, gy - 3, 2, 3);
    ctx.fillRect(x + 1 - step, gy - 3, 2, 3);
    ctx.fillStyle = cloak; ctx.fillRect(x - 2, gy - 9, 5, 6); // body
    ctx.fillStyle = '#e8b890'; ctx.fillRect(x - 1, gy - 12, 3, 3); // head
    ctx.fillStyle = '#5a3a1a'; ctx.fillRect(x - 1, gy - 13, 3, 1); // curls
    ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x + 3, gy - 10, 1, 8);  // walking stick
  }

  function pony(ctx, x, gy, phase, walking, hasKeg) {
    const s = walking ? Math.round(Math.sin(phase) * 1.5) : 0;
    ctx.fillStyle = '#6a4a2a';
    ctx.fillRect(x - 8 + s, gy - 5, 2, 5); ctx.fillRect(x - 4 - s, gy - 5, 2, 5);
    ctx.fillRect(x + 3 + s, gy - 5, 2, 5); ctx.fillRect(x + 7 - s, gy - 5, 2, 5);
    ctx.fillStyle = '#8a5a30'; ctx.fillRect(x - 9, gy - 11, 19, 7);      // body
    ctx.fillRect(x + 9, gy - 15, 4, 7); ctx.fillRect(x + 11, gy - 17, 5, 4); // neck/head
    ctx.fillStyle = '#3a2210'; ctx.fillRect(x + 9, gy - 17, 2, 6);          // mane
    ctx.fillRect(x - 11, gy - 11, 2, 6);                                  // tail
    if (hasKeg) {
      ctx.fillStyle = '#7a4a1a'; ctx.fillRect(x - 6, gy - 19, 11, 8);      // keg
      ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x - 4, gy - 19, 1, 8); ctx.fillRect(x + 2, gy - 19, 1, 8); // hoops
      ctx.fillStyle = '#c89a4a'; ctx.fillRect(x - 6, gy - 16, 11, 1);
    }
  }

  // ── main painter ────────────────────────────────────────────────
  // opts: { key, t, walking, party (count), weather, ponies, keg, torch }
  function paint(ctx, W, H, o) {
    const p = PAL[o.key] || PAL.shire;
    const t = o.t || 0;
    ctx.imageSmoothingEnabled = false;

    const sg = ctx.createLinearGradient(0, 0, 0, H * 0.7);
    sg.addColorStop(0, p.sky[0]); sg.addColorStop(1, p.sky[1]);
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);

    // sun / moon / eye
    if (o.key === 'mordor') {
      ctx.fillStyle = 'rgba(255,80,0,0.85)'; ctx.beginPath(); ctx.ellipse(W * 0.82, H * 0.18, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#000'; ctx.fillRect(Math.round(W * 0.82) - 1, Math.round(H * 0.18) - 2, 2, 4);
    } else if (o.key !== 'dark') {
      ctx.fillStyle = 'rgba(255,240,180,0.95)'; ctx.beginPath(); ctx.arc(W * 0.8, H * 0.2, 6, 0, Math.PI * 2); ctx.fill();
    }

    const gy = Math.round(H * 0.82);  // feet line
    const far = t * 6, mid = t * 18, near = t * 45;

    if (o.key === 'dark') {
      ctx.fillStyle = p.far; ctx.fillRect(0, 0, W, H * 0.25);
      props(40, mid, W, (x) => tree(ctx, 'dark', x, gy - 4, 0, p.mid));
    } else {
      const mtn = o.key === 'mountain' || o.key === 'mordor';
      hills(ctx, W, H * (mtn ? 0.55 : 0.6), mtn ? 30 : 10, mtn ? 0.03 : 0.02, far, p.far, H, mtn);
      if (o.key === 'mountain') { // snowcaps
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        props(70, far, W, (x, k, r) => { ctx.fillRect(x, Math.round(H * 0.2 + r * 10), 8, 3); });
      }
      hills(ctx, W, H * 0.7, 6, 0.045, mid * 0.7, p.mid, H, false);
      props(o.key === 'forest' ? 14 : o.key === 'plains' ? 70 : 30, mid, W,
        (x, k, r) => { if (o.key !== 'plains' || r > 0.4) tree(ctx, o.key, x, Math.round(H * 0.72), r, p.near); });
    }

    // ground and road
    ctx.fillStyle = p.ground; ctx.fillRect(0, Math.round(H * 0.72), W, H);
    if (p.water) { ctx.fillStyle = p.water; ctx.fillRect(0, Math.round(H * 0.72), W, 4); }
    ctx.fillStyle = p.road; ctx.fillRect(0, gy - 3, W, 6);
    props(9, near, W, (x, k, r) => {           // road texture + tufts
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(x, gy - 1 + Math.round(r * 3), 2, 1);
      if (r > 0.6) { ctx.fillStyle = p.near; ctx.fillRect(x + 3, gy + 5, 1, 2); ctx.fillRect(x + 5, gy + 4, 1, 3); }
    });

    // the party
    const cx = Math.round(W * 0.6);
    const ph = t * 9;
    const walking = !!o.walking;
    if (o.ponies > 0 || o.keg) pony(ctx, cx, gy, ph, walking, o.keg);
    const n = Math.min(o.party || 0, 6);
    for (let i = 0; i < n; i++) hobbit(ctx, cx - 18 - i * 8, gy, ph + i * 1.7, CLOAKS[i % CLOAKS.length], walking);

    // torchlight underground
    if (o.key === 'dark') {
      const rg = ctx.createRadialGradient(cx - 20, gy - 10, 4, cx - 20, gy - 10, 80);
      rg.addColorStop(0, 'rgba(255,170,60,0.25)'); rg.addColorStop(1, 'rgba(0,0,0,0.6)');
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    }
    if (o.key === 'mordor') { // ash
      ctx.fillStyle = 'rgba(200,180,160,0.6)';
      for (let i = 0; i < 30; i++) {
        const x = ((hash(i) * W + t * 10 * (1 + hash(i + 9))) % W), y = ((hash(i + 3) * H + t * 6) % H);
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    }

    // weather
    const w = o.weather;
    if (w === 'rain' || w === 'storm') {
      ctx.fillStyle = 'rgba(180,200,230,0.6)';
      for (let i = 0; i < (w === 'storm' ? 70 : 40); i++) {
        const x = (hash(i) * W + t * 20) % W, y = (hash(i + 50) * H + t * 140) % H;
        ctx.fillRect(Math.round(x), Math.round(y), 1, 3);
      }
      if (w === 'storm' && Math.sin(t * 3.1) > 0.995) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(0, 0, W, H); }
    } else if (w === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 50; i++) {
        const x = (hash(i) * W + Math.sin(t + i) * 4 + t * 6) % W, y = (hash(i + 70) * H + t * 18) % H;
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    } else if (w === 'heat') {
      ctx.fillStyle = 'rgba(255,200,80,0.08)'; ctx.fillRect(0, 0, W, H);
    } else if (w === 'cold') {
      ctx.fillStyle = 'rgba(200,220,255,0.10)'; ctx.fillRect(0, 0, W, H);
    }
  }

  // ── live canvas on the main screen ─────────────────────────────
  let canvas = null, ctx = null, moving = false, t = 0, last = 0, dirty = true;

  function stateOpts(key) {
    return {
      key: key || paletteFor(G.location),
      t, walking: moving,
      party: livingMembers().length,
      weather: G.weather ? G.weather.type : 'clear',
      ponies: G.supplies.ponies,
      keg: G.beer > 0,
    };
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    if (moving) { t += dt; dirty = true; }
    else if (G.weather && /rain|storm|snow/.test(G.weather.type)) { t += dt * 0.25; dirty = true; }
    if (dirty && ctx) { paint(ctx, canvas.width, canvas.height, stateOpts(currentKey())); dirty = false; }
    requestAnimationFrame(frame);
  }

  // While on a leg, the scenery reflects where you're headed.
  function currentKey() {
    const leg = G.trail && G.trail.length ? G.trail[G.trail.length - 1] : null;
    if (leg && !leg.done) {
      if (leg.from === 'West-gate of Moria' || leg.to === 'Khazad-dûm' || leg.from === 'Khazad-dûm') return 'dark';
      if (G.pathFlags.inMordor) return 'mordor';
      return paletteFor(leg.to);
    }
    return paletteFor(G.location);
  }

  function init() {
    canvas = document.getElementById('scene-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    requestAnimationFrame(frame);
  }

  function setMoving(on) { moving = on; dirty = true; }
  function refresh() { dirty = true; }

  // Paint a still picture into any canvas (landmark cards).
  function still(c, key) {
    const cx = c.getContext('2d');
    paint(cx, c.width, c.height, Object.assign(stateOpts(key), { walking: false, t: 3 }));
  }

  return { init, setMoving, refresh, still, paletteFor, currentKey };
})();
