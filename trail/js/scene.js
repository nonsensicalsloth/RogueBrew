// ═══════════════════════════════════════════ TRAVEL SCENE
// A side-scrolling pixel scene in the spirit of the Oregon Trail wagon screen:
// the pony with the keg and the living members of the party walk east while
// the land scrolls past. Terrain, sky and weather follow where you are.
//
// Scene.paint() is pure drawing, so it is also used for the larger
// landmark-arrival pictures.

const MORIA_EAST_GATE = 870;   // mile where the Moria legs come out into daylight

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

  // Seasons repaint the land: snow and bare trees in winter, turning
  // leaves in autumn, blossom in spring, sun-baked grass in summer.
  // Underground and Mordor don't have seasons worth speaking of.
  function seasonal(base, key, season) {
    const p = Object.assign({}, base);
    if (key === 'dark' || key === 'mordor') return p;
    if (season === 'winter') {
      p.sky = ['#aab6c0', '#e2e6ea'];
      p.far = '#c4ccd2'; p.mid = key === 'forest' ? '#2a4a34' : '#9aa4a6';
      p.ground = '#e6ecef'; p.road = '#b4ac9c'; p.near = key === 'forest' || key === 'mountain' ? '#2a4a30' : '#6a6458';
      p.bare = key !== 'forest' && key !== 'mountain'; p.snowy = true;
      if (p.water) p.water = '#8aa4b8';
    } else if (season === 'autumn') {
      p.far = key === 'mountain' ? p.far : '#a8945a';
      if (key !== 'mountain') { p.mid = '#9a6a2a'; p.ground = key === 'marsh' ? '#5a5a34' : '#8a8a44'; }
      p.leaf = ['#c8702a', '#d89a30', '#a84a1a'];
    } else if (season === 'spring') {
      if (key !== 'mountain' && key !== 'marsh') { p.ground = '#76b44a'; p.mid = '#5aa03a'; }
      p.blossom = key === 'shire' || key === 'river' || key === 'plains';
    } else if (season === 'summer') {
      if (key === 'plains') { p.ground = '#c2aa5a'; p.far = '#b0a868'; }
      else if (key === 'shire' || key === 'river') { p.ground = '#8aa840'; }
      if (key === 'mountain') p.lessSnow = true;
    }
    return p;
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

  function tree(ctx, key, x, gy, r, c, p) {
    p = p || {};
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
      if (p.snowy) { ctx.fillStyle = '#f2f6f8'; ctx.fillRect(x - 1, gy - h - 7, 2, 3); ctx.fillRect(x - 4, gy - 2, 8, 1); }
    } else if (key === 'marsh') {
      ctx.fillStyle = c;
      for (let i = -2; i <= 2; i++) ctx.fillRect(x + i * 2, gy - 4 - Math.round(hash(x + i) * 6), 1, 6);
    } else if (key === 'mordor') {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(x - 5, gy); ctx.lineTo(x - 1, gy - h); ctx.lineTo(x + 2, gy - h / 2); ctx.lineTo(x + 5, gy); ctx.closePath(); ctx.fill();
    } else if (key === 'dark') {
      ctx.fillStyle = c; ctx.fillRect(x - 3, gy - 40, 6, 40); ctx.fillRect(x - 5, gy - 42, 10, 3);
    } else if (p.bare) {
      ctx.fillStyle = '#4a3a2a'; ctx.fillRect(x - 1, gy - h, 2, h);
      ctx.fillRect(x - 4, gy - h + 2, 3, 1); ctx.fillRect(x + 1, gy - h + 4, 4, 1); ctx.fillRect(x - 3, gy - h + 6, 2, 1);
      if (p.snowy) { ctx.fillStyle = '#f2f6f8'; ctx.fillRect(x - 4, gy - h + 1, 3, 1); ctx.fillRect(x + 1, gy - h + 3, 4, 1); }
    } else {
      ctx.fillStyle = '#5a3a1a'; ctx.fillRect(x - 1, gy - h / 2, 2, h / 2);
      ctx.fillStyle = p.leaf ? p.leaf[Math.floor(r * p.leaf.length) % p.leaf.length] : c;
      ctx.beginPath(); ctx.arc(x, gy - h / 2 - 3, 4 + r * 3, 0, Math.PI * 2); ctx.fill();
      if (p.blossom && r > 0.4) { ctx.fillStyle = '#f4c4d4'; ctx.fillRect(x - 2, gy - h / 2 - 5, 1, 1); ctx.fillRect(x + 2, gy - h / 2 - 3, 1, 1); ctx.fillRect(x, gy - h / 2 - 1, 1, 1); }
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
    const p = seasonal(PAL[o.key] || PAL.shire, o.key, o.season || 'autumn');
    const t = o.t || 0;
    ctx.imageSmoothingEnabled = false;

    // Time of day: 'day' on the move, 'dusk' when you stop, 'night' in camp
    const tod = o.key === 'dark' ? 'day' : (o.tod || 'day');
    const sky = tod === 'night' ? (o.key === 'mordor' ? ['#0a0302', '#2a0a04'] : ['#04071a', '#1a2244'])
              : tod === 'dusk'  ? (o.key === 'mordor' ? ['#1a0604', '#6a2008'] : ['#2a2a5a', '#e0844a'])
              : p.sky;
    const sg = ctx.createLinearGradient(0, 0, 0, H * 0.7);
    sg.addColorStop(0, sky[0]); sg.addColorStop(1, sky[1]);
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
    if (tod === 'night' && o.key !== 'mordor') {        // stars
      ctx.fillStyle = 'rgba(230,230,255,0.85)';
      for (let i = 0; i < 40; i++) ctx.fillRect(Math.round(hash(i * 3) * W), Math.round(hash(i * 7) * H * 0.5), 1, 1);
    }

    // sun / moon / eye
    if (o.key === 'mordor') {
      ctx.fillStyle = 'rgba(255,80,0,0.85)'; ctx.beginPath(); ctx.ellipse(W * 0.82, H * 0.18, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#000'; ctx.fillRect(Math.round(W * 0.82) - 1, Math.round(H * 0.18) - 2, 2, 4);
    } else if (o.key !== 'dark') {
      if (tod === 'night') { ctx.fillStyle = 'rgba(235,235,215,0.95)'; ctx.beginPath(); ctx.arc(W * 0.8, H * 0.18, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = sky[0]; ctx.beginPath(); ctx.arc(W * 0.8 + 2, H * 0.18 - 1, 4, 0, Math.PI * 2); ctx.fill(); }      // crescent moon
      else if (tod === 'dusk') { ctx.fillStyle = 'rgba(255,170,90,0.95)'; ctx.beginPath(); ctx.arc(W * 0.85, H * 0.5, 7, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.fillStyle = 'rgba(255,240,180,0.95)'; ctx.beginPath(); ctx.arc(W * 0.8, H * 0.2, 6, 0, Math.PI * 2); ctx.fill(); }
    }

    const gy = Math.round(H * 0.82);  // feet line
    const s = o.scroll != null ? o.scroll : t;      // the land only scrolls while you walk
    const far = s * 6, mid = s * 18, near = s * 45;

    if (o.key === 'dark') {
      ctx.fillStyle = p.far; ctx.fillRect(0, 0, W, H * 0.25);
      props(40, mid, W, (x) => tree(ctx, 'dark', x, gy - 4, 0, p.mid));
    } else {
      const mtn = o.key === 'mountain' || o.key === 'mordor';
      hills(ctx, W, H * (mtn ? 0.55 : 0.6), mtn ? 30 : 10, mtn ? 0.03 : 0.02, far, p.far, H, mtn);
      if (o.key === 'mountain' && !p.lessSnow) { // snowcaps
        ctx.fillStyle = 'rgba(255,255,255,' + (p.snowy ? 0.85 : 0.5) + ')';
        props(70, far, W, (x, k, r) => { ctx.fillRect(x, Math.round(H * 0.2 + r * 10), p.snowy ? 14 : 8, p.snowy ? 5 : 3); });
      }
      hills(ctx, W, H * 0.7, 6, 0.045, mid * 0.7, p.mid, H, false);
      props(o.key === 'forest' ? 14 : o.key === 'plains' ? 70 : 30, mid, W,
        (x, k, r) => { if (o.key !== 'plains' || r > 0.4) tree(ctx, o.key, x, Math.round(H * 0.72), r, p.near, p); });
    }

    // ground and road
    ctx.fillStyle = p.ground; ctx.fillRect(0, Math.round(H * 0.72), W, H);
    if (p.water) { ctx.fillStyle = p.water; ctx.fillRect(0, Math.round(H * 0.72), W, 4); }
    ctx.fillStyle = p.road; ctx.fillRect(0, gy - 3, W, 6);
    props(9, near, W, (x, k, r) => {           // road texture + tufts
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(x, gy - 1 + Math.round(r * 3), 2, 1);
      if (r > 0.6 && !p.snowy) { ctx.fillStyle = p.leaf && r > 0.85 ? p.leaf[0] : p.near; ctx.fillRect(x + 3, gy + 5, 1, 2); ctx.fillRect(x + 5, gy + 4, 1, 3); }
    });

    // the party
    const cx = Math.round(W * 0.6);
    const ph = t * 9;
    const walking = !!o.walking;
    if (o.ponies > 0 || o.keg) pony(ctx, cx, gy, ph, walking, o.keg);
    const n = Math.min(o.party || 0, 6);
    for (let i = 0; i < n; i++) hobbit(ctx, cx - 18 - i * 8, gy, ph + i * 1.7, CLOAKS[i % CLOAKS.length], walking);

    // Evening and night: darken the land, then light the campfire
    if (tod !== 'day') {
      ctx.fillStyle = tod === 'night' ? 'rgba(6,8,30,0.55)' : 'rgba(40,20,40,0.28)';
      ctx.fillRect(0, Math.round(H * 0.45), W, H);
      if (!walking && o.fire) {
        const fx = cx - 18 - n * 8 - 8, fl = Math.sin(t * 20) * 1.5;
        const fg = ctx.createRadialGradient(fx, gy - 4, 2, fx, gy - 4, tod === 'night' ? 60 : 40);
        fg.addColorStop(0, 'rgba(255,170,70,0.55)'); fg.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#5a3a1a'; ctx.fillRect(fx - 4, gy - 1, 8, 2);                  // logs
        ctx.fillStyle = '#ff8a20'; ctx.beginPath(); ctx.moveTo(fx - 3, gy - 1); ctx.lineTo(fx, gy - 9 - fl); ctx.lineTo(fx + 3, gy - 1); ctx.fill();
        ctx.fillStyle = '#ffd060'; ctx.beginPath(); ctx.moveTo(fx - 1.5, gy - 1); ctx.lineTo(fx, gy - 5 + fl); ctx.lineTo(fx + 1.5, gy - 1); ctx.fill();
      }
    }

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

    weatherFx(ctx, W, H, o.weather, t);
  }

  // Rain, snow, fog, heat and cold drawn over any scene.
  function weatherFx(ctx, W, H, weather, t) {
    const w = weather;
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
    if (w === 'fog') {
      ctx.fillStyle = 'rgba(220,224,228,0.45)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(235,238,240,0.35)';
      for (let i = 0; i < 4; i++) ctx.fillRect(0, Math.round(H * (0.3 + i * 0.15) + Math.sin(t + i) * 3), W, 6);
    }
  }

  // A wide landscape with no road or party — used behind the hunting game.
  // Horizon at `hy`; everything below is open ground for animals.
  function backdrop(ctx, W, H, o) {
    const p = seasonal(PAL[o.key] || PAL.shire, o.key, o.season || 'autumn');
    const hy = o.horizon || Math.round(H * 0.3);
    ctx.imageSmoothingEnabled = false;
    const sg = ctx.createLinearGradient(0, 0, 0, hy);
    sg.addColorStop(0, p.sky[0]); sg.addColorStop(1, p.sky[1]);
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, hy + 2);
    if (o.weather === 'clear' || o.weather === 'heat') { ctx.fillStyle = 'rgba(255,240,180,0.95)'; ctx.beginPath(); ctx.arc(W * 0.85, hy * 0.35, 5, 0, Math.PI * 2); ctx.fill(); }
    const mtn = o.key === 'mountain';
    hills(ctx, W, hy - 2, mtn ? 22 : 8, mtn ? 0.03 : 0.02, 40, p.far, H, mtn);
    if (mtn && !p.lessSnow) { ctx.fillStyle = 'rgba(255,255,255,' + (p.snowy ? 0.85 : 0.5) + ')'; props(70, 40, W, (x, k, r) => ctx.fillRect(x, Math.round(hy * 0.35 + r * 6), p.snowy ? 12 : 7, 3)); }
    ctx.fillStyle = p.ground; ctx.fillRect(0, hy, W, H - hy);
    const sp = o.key === 'forest' ? 12 : o.key === 'plains' ? 60 : 26;
    props(sp, 0, W, (x, k, r) => { if (o.key !== 'plains' || r > 0.4) tree(ctx, o.key, x, hy + 2, r, p.near, p); });
    props(23, 7, W, (x, k, r) => {                       // tufts / stones / snow across the field
      if (p.snowy) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x, hy + 10 + Math.round(r * (H - hy - 14)), 3, 1); return; }
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x, hy + 8 + Math.round(r * (H - hy - 12)), 2, 1);
      if (r > 0.6) { ctx.fillStyle = p.leaf && r > 0.8 ? p.leaf[0] : p.near; ctx.fillRect(x + 4, hy + 6 + Math.round(r * 60), 1, 3); }
    });
    if (p.water) { ctx.fillStyle = p.water; ctx.fillRect(0, hy + 2, W, 3); }
  }

  // ── live canvas on the main screen ─────────────────────────────
  let canvas = null, ctx = null, moving = false, t = 0, scroll = 0, last = 0, dirty = true;

  function stateOpts(key) {
    return {
      key: key || paletteFor(G.location),
      t, scroll, walking: moving,
      party: livingMembers().length,
      weather: G.weather ? G.weather.type : 'clear',
      season: typeof seasonOf === 'function' ? seasonOf(currentMonth()) : 'autumn',
      ponies: G.supplies.ponies,
      keg: G.beer > 0,
      tod: moving ? 'day' : timeOfDay,
      fire: !G.coldCamp,
    };
  }

  // The game sets this: 'dusk' when the party stops, 'night' in camp.
  let timeOfDay = 'day';
  function setTime(tod) { timeOfDay = tod; dirty = true; }
  function time() { return timeOfDay; }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    if (moving) { t += dt; scroll += dt; dirty = true; }
    else if ((G.weather && /rain|storm|snow/.test(G.weather.type)) || timeOfDay !== 'day') { t += dt * 0.25; dirty = true; }   // falling weather, flickering campfire
    if (dirty && ctx) { paint(ctx, canvas.width, canvas.height, stateOpts(currentKey())); dirty = false; }
    requestAnimationFrame(frame);
  }

  // While on a leg, the scenery reflects where you're headed.
  function currentKey() {
    const leg = G.trail && G.trail.length ? G.trail[G.trail.length - 1] : null;
    if (leg && !leg.done) {
      // Underground only inside Moria: from the West-gate to the East Gate
      // (about mile 905). After that you're out in the Dimrill Dale.
      if (leg.to === 'Khazad-dûm') return 'dark';
      if ((leg.from === 'West-gate of Moria' || leg.from === 'Khazad-dûm') && G.miles < MORIA_EAST_GATE) return 'dark';
      if (G.pathFlags.inMordor) return 'mordor';
      return paletteFor(leg.to);
    }
    if (G.location === 'Khazad-dûm') return 'dark';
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
    paint(cx, c.width, c.height, Object.assign(stateOpts(key), { walking: false, t: 3, tod: 'day' }));
  }

  return { init, setMoving, refresh, still, paletteFor, currentKey, backdrop, weatherFx, setTime, time, palette: (key, season) => seasonal(PAL[key] || PAL.shire, key, season), PAL };
})();
