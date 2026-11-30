// ═══════════════════════════════════════════ SAVE & RESUME
// The journey autosaves to this browser whenever the party is stopped and
// waiting for Continue, and after each quiet day on the road. Close the tab
// and pick it up later from the title screen.
//
// Route closures (dailyRoll) can't be saved as JSON, so the save keeps the
// route's name and rebuilds it from the fork on load.

const Save = (() => {
  const KEY = 'brewtrail_save_v1';

  function save() {
    if (!G.brew || G.gameOver) return;
    try {
      const g = JSON.parse(JSON.stringify(G, (k, v) => (k === 'dailyRoll' ? undefined : v)));
      localStorage.setItem(KEY, JSON.stringify({ v: 1, at: Date.now(), g, log: UI.logSnapshot() }));
    } catch (e) { /* storage full or unavailable — play on without saving */ }
  }

  function read() {
    try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && s.v === 1 && s.g ? s : null; } catch (e) { return null; }
  }

  function info() {
    const s = read();
    if (!s) return null;
    const g = s.g;
    return { day: g.day, miles: g.miles, location: g.location, brew: g.brew && g.brew.name, player: g.playerName, at: s.at };
  }

  // Restore G from the save. Returns true on success.
  function load() {
    const s = read();
    if (!s) return false;
    Object.assign(G, s.g);
    // Rebuild the current leg's daily dangers from its fork
    const r = G.currentRoute;
    if (r && r.from) {
      try {
        const fork = forkFor(r.from);
        const routes = fork ? forkRoutes(fork) : [];
        const match = routes.find(x => x.label === r.label) || routes.find(x => x.to === r.to);
        r.dailyRoll = match && match.dailyRoll ? match.dailyRoll : null;
      } catch (e) { r.dailyRoll = null; }
    }
    window._deathQueue.length = 0;
    UI.logRestore(s.log);
    return true;
  }

  function clear() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }

  return { save, info, load, clear };
})();
