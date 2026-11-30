// ═══════════════════════════════════════════ GRAVES
// When someone dies you carve an epitaph. Graves are kept in this browser
// (localStorage), so on later journeys you pass the graves of earlier
// parties on the same road, just like the tombstones on the Oregon Trail.

const Graves = (() => {
  const KEY = 'brewtrail_graves_v1';
  const MAX = 60;

  function all() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; }
  }
  function save(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); } catch (e) { /* storage unavailable */ }
  }

  // Where are we, in a form that matches across journeys?
  function here() {
    const leg = G.trail && G.trail.length ? G.trail[G.trail.length - 1] : null;
    if (leg && !leg.done) return leg.from + '>' + leg.to;
    return 'at:' + G.location;
  }

  function record(name, epitaph) {
    const list = all();
    list.push({
      name, epitaph: (epitaph || '').slice(0, 80),
      cause: G.causes[name] || 'The hardships of the road',
      mile: G.miles, where: here(), place: G.location,
      pos: currentMapPos(), date: gameDate(), run: G.runId,
    });
    save(list);
  }

  // A grave from an earlier journey on the leg we're walking, passed today.
  function passing(prevMiles, miles) {
    const w = here();
    if (!G._gravesSeen) G._gravesSeen = [];
    return all().find((g, i) => g.run !== G.runId && g.where === w &&
      g.mile > prevMiles && g.mile <= miles && !G._gravesSeen.includes(i) && G._gravesSeen.push(i));
  }

  // Graves at the landmark we just reached
  function atLandmark(name) {
    return all().filter(g => g.run !== G.runId && g.where === 'at:' + name);
  }

  // Graves to mark on the map: anywhere along roads this party has walked.
  function onMap() {
    const walked = new Set();
    (G.trail || []).forEach(l => walked.add(l.from + '>' + l.to));
    (G.visited || []).forEach(v => walked.add('at:' + v.name));
    return all().filter(g => g.pos && walked.has(g.where) && (g.run === G.runId || g.mile <= G.miles));
  }

  function count() { return all().length; }

  function tombstone(g) {
    return '<div class="tomb">' +
      '<div class="tomb-rip">Here lies</div>' +
      '<div class="tomb-name">' + esc(g.name) + '</div>' +
      (g.epitaph ? '<div class="tomb-ep">“' + esc(g.epitaph) + '”</div>' : '') +
      '<div class="tomb-cause">' + esc(g.cause || '') + ' · ' + esc(g.date || '') + '</div>' +
      '</div>';
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  return { record, passing, atLandmark, onMap, count, tombstone, esc };
})();
