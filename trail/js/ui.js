// ═══════════════════════════════════════════ UI
const UI = (() => {
  const el = id => document.getElementById(id);

  // ── CONDITIONS PANEL ────────────────────────────────────────────────
  function updateConditions() {
    el('c-date').textContent    = gameDate();
    el('c-season').textContent  = seasonLabel();
    el('c-mnext').textContent   = milesToNext() + ' mi.';
    el('c-mtot').textContent    = G.miles + ' mi.';
    el('c-pace').textContent    = PACE[G.pace].label;
    el('c-rations').textContent = RATIONS[G.rations].label;
    el('c-food').textContent    = G.supplies.food + ' / ' + carryCap() + ' lbs';
    el('c-food').className      = 'cv' + (G.supplies.food < 80 ? ' crit' : G.supplies.food < 200 ? ' warn' : '');
    el('c-morale').textContent  = moraleLabel();
    el('c-morale').className    = 'cv' + (G.morale >= 60 ? ' good' : G.morale >= 30 ? ' warn' : ' crit');
    el('c-watch').textContent   = attentionLabel() + (G.coldCamp ? ' ·cold' : '') + (typeof guardActive === 'function' && guardActive() ? ' ·guarded' : '') +
      (typeof inMoria === 'function' && inMoria() && G.pathFlags.drums != null && !G.pathFlags._moriaExitDone ? ' · Drums: ' + drumsLabel() : '');
    el('c-watch').className     = 'cv' + (G.attention >= 70 ? ' crit' : G.attention >= 45 ? ' warn' : G.attention >= 20 ? '' : ' good');
    const mg = partyMight();
    el('c-might').textContent   = mightLabel(mg);
    el('c-might').className     = 'cv' + (mg >= 5 ? ' good' : mg >= 3.5 ? ' warn' : ' crit');
    const q = brewQualityLabel();
    el('c-brew').innerHTML      = Math.round(G.beer) + '% · <span style="color:' + q.color + '">' + q.label + '</span>' + ((G.brewShaken || 0) >= 2 ? ' <small>·shaken</small>' : '');
    el('c-status').textContent  = _moving ? 'Moving' : 'Stopped';
    // In a town, Trade and Talk sit right under Continue
    const town = typeof Game !== 'undefined' && Game.inTown && Game.inTown();
    ['btn-trade', 'btn-talk'].forEach(id => { if (el(id)) el(id).style.display = town ? '' : 'none'; });
    if (town && el('btn-trade')) el('btn-trade').textContent = '🤝 Trade';
    if (town && el('btn-talk')) el('btn-talk').textContent = '💬 Talk';
    el('btn-speed').textContent = 'Speed: ' + ({ slow: 'Slow', normal: 'Normal', fast: 'Fast' }[G.speed] || 'Normal');
    if (el('btn-sound')) el('btn-sound').textContent = typeof Sound !== 'undefined' && Sound.isMuted() ? '🔇 Sound off' : '🔊 Sound on';

    // Weather
    const wi = _weatherInfo();
    el('c-wicon').textContent  = wi.icon;
    el('c-wlabel').textContent = wi.label;

    // Party, one row each — like "Pippin has dysentery"
    const row = (name, h, isPlayer) => {
      const dead = h <= 0;
      const ill = !dead && G.illnesses[name] && ILLNESSES.find(i => i.id === G.illnesses[name]);
      const cls = dead ? 'dead' : h >= 70 ? 'good' : h >= 35 ? 'warn' : 'crit';
      return '<div class="pm ' + cls + '"><span class="pm-name">' + _esc(name) + (isPlayer ? '*' : '') + '</span>' +
        '<span class="pm-bar"><i style="width:' + Math.max(0, h) + '%"></i></span>' +
        (dead ? '<span class="pm-tag">†</span>' : ill ? '<span class="pm-tag ill" title="' + ill.label + '">' + ill.label + '</span>' : '') +
        '</div>';
    };
    el('c-party').innerHTML = row(G.playerName, G.health, true) +
      G.companions.map(c => row(c.name, c.health, false)).join('');

    if (typeof Scene !== 'undefined') Scene.refresh();
    _updateLabel();
  }

  function _esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  function _weatherInfo() {
    if (!G.weather) return { icon: '☀', label: 'Clear' };
    const map = {
      clear: { icon: '☀', label: 'Clear' },
      rain:  { icon: '☂', label: 'Rainy' },
      storm: { icon: '⛈', label: 'Storm' },
      heat:  { icon: '☼', label: 'Hot' },
      snow:  { icon: '❄', label: 'Snow' },
      cold:  { icon: '❅', label: 'Cold' },
      fog:   { icon: '▒', label: 'Foggy' },
    };
    return map[G.weather.type] || { icon: '○', label: G.weather.label };
  }

  // ── SCENE (animated, see scene.js) ─────────────────────────────────
  function _updateLabel() {
    const leg = G.trail && G.trail.length ? G.trail[G.trail.length - 1] : null;
    el('scene-label').textContent = (leg && !leg.done && G.miles > leg.fromMile)
      ? 'On the road to ' + leg.to
      : G.location;
  }
  function drawScene() { Scene.refresh(); _updateLabel(); }

  // ── MOVING FLAG ────────────────────────────────────────────────────
  let _moving = false;
  function setMoving(on) { _moving = on; Scene.setMoving(on); updateConditions(); }

  // ── LOG ────────────────────────────────────────────────────────────
  let _lastDate = null;
  // Lines logged while a choice resolves, so the next menu can show them
  let _capture = null;
  function capture(on) { const got = _capture || []; _capture = on ? [] : null; return got; }
  function log(text, cls) {
    if (_capture && cls !== 'dim') _capture.push(text);
    const logEl = el('log');
    // Insert date header if date changed
    const today = gameDate();
    if (today !== _lastDate) {
      _lastDate = today;
      const d = document.createElement('div');
      d.className = 'log-date';
      d.textContent = today.toUpperCase();
      logEl.appendChild(d);
    }
    const d = document.createElement('div');
    d.className = 'log-line' + (cls ? ' log-' + cls : '');
    d.textContent = text;
    logEl.appendChild(d);
    logEl.scrollTop = logEl.scrollHeight;
  }

  function logClear() {
    el('log').innerHTML = '';
    _lastDate = null;
  }

  // For save & resume: the last stretch of the log, and putting it back.
  function logSnapshot() {
    const kids = [...el('log').children].slice(-80);
    return { html: kids.map(k => k.outerHTML).join(''), lastDate: _lastDate };
  }
  function logRestore(snap) {
    el('log').innerHTML = snap && snap.html ? snap.html : '';
    _lastDate = snap ? snap.lastDate : null;
    el('log').scrollTop = el('log').scrollHeight;
  }

  // ── DECISION PANEL (inline, replaces log) ──────────────────────────
  function showDecision(title, body, choices) {
    const dec = el('decision');
    const logEl = el('log');
    logEl.classList.add('hidden');
    dec.classList.remove('hidden');

    const html =
      '<div class="dec-title">' + title + '</div>' +
      (body ? '<div class="dec-body">' + body + '</div>' : '') +
      '<ul class="dec-list">' +
      choices.map((c, i) => {
        const disabled = c.disabled ? ' disabled' : '';
        const note = typeof c.note === 'function' ? c.note(G) : c.note;
        return '<li><button class="dec-btn"' + disabled +
          ' onclick="Game._pickDecision(' + i + ')">' +
          '<span class="dec-num">' + (i + 1) + '.</span>' +
          '<span class="dec-lbl">' + c.label + '</span>' +
          (note ? '<span class="dec-note">' + note + '</span>' : '') +
          '</button></li>';
      }).join('') +
      '</ul>';
    dec.innerHTML = html;

    // Disable continue/timeout during decision
    el('btn-continue').disabled = true;
    el('btn-timeout').disabled  = true;
    ['btn-trade', 'btn-talk'].forEach(id => { if (el(id)) el(id).disabled = true; });
  }

  function hideDecision() {
    const dec = el('decision');
    const logEl = el('log');
    dec.classList.add('hidden');
    dec.innerHTML = '';
    logEl.classList.remove('hidden');
    el('btn-continue').disabled = false;
    el('btn-timeout').disabled  = false;
    ['btn-trade', 'btn-talk'].forEach(id => { if (el(id)) el(id).disabled = false; });
  }

  // ── MODAL ──────────────────────────────────────────────────────────
  let _modalLock = false;

  function showModal(title, bodyHtml, footerHtml, lock) {
    _modalLock = !!lock;
    el('modal-box').innerHTML =
      '<div class="modal-header">' + title +
      (lock ? '' : '<button class="modal-x" onclick="UI.closeModal()">×</button>') +
      '</div>' +
      '<div class="modal-body">' + bodyHtml + '</div>' +
      (footerHtml ? '<div class="modal-footer">' + footerHtml + '</div>' : '');
    el('modal').classList.remove('hidden');
  }

  function closeModal() {
    el('modal').classList.add('hidden');
    el('modal-box').innerHTML = '';
    _modalLock = false;
  }

  function bgClose(e) {
    if (!_modalLock && e.target === el('modal')) closeModal();
  }

  // ── CONTINUE/TIMEOUT BUTTONS ───────────────────────────────────────
  function setContinueLabel(lbl) { el('btn-continue').textContent = lbl; }
  // When you're stopped and free to go, the Continue button glows gently so
  // new players know that's how to set off again.
  function setContinueEnabled(on) { el('btn-continue').disabled = !on; el('btn-continue').classList.toggle('ready', !!on); }
  function setTimeOutEnabled(on) { el('btn-timeout').disabled = !on; }

  // ── INIT ───────────────────────────────────────────────────────────
  function init() {
    Scene.init();
    drawScene();
    updateConditions();
  }

  return {
    updateConditions, drawScene, setMoving,
    log, logClear,
    showDecision, hideDecision,
    showModal, closeModal, bgClose,
    setContinueLabel, setContinueEnabled, setTimeOutEnabled,
    init, logSnapshot, logRestore, capture
  };
})();
