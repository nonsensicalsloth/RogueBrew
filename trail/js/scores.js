// ═══════════════════════════════════════════ TOP TEN
// "The Shire's Finest Brewers" — like the Oregon Top Ten, seeded with a few
// legendary names to beat. Kept in this browser.

const TopTen = (() => {
  // Seed scores are what a believable run would earn: up to 100 for the
  // journey and its ending (an excellent run makes about 80), times the role
  // multiplier (Head Brewer ×0.7, Assistant ×1, Apprentice ×1.5). Bilbo's is a
  // near-perfect Apprentice run; a good run lands mid-table.
  const KEY = 'brewtrail_topten_v2', OLD_KEY = 'brewtrail_topten_v1';
  const SEED = [
    { name: 'Bilbo Baggins',   brew: 'Old Took\'s Reserve',  style: 'Porter',   role: 'Apprentice',     score: 115, day: 168, seed: true },
    { name: 'Rosie Cotton',    brew: 'Green Dragon Gold',    style: 'Lager',    role: 'Apprentice',     score: 98,  day: 175, seed: true },
    { name: 'The Gaffer',      brew: 'Bagshot Bitter',       style: 'Stout',    role: 'Assistant',      score: 84,  day: 181, seed: true },
    { name: 'Hamfast Gamgee',  brew: 'Gaffer\'s Garden',     style: 'Wheat',    role: 'Apprentice',     score: 78,  day: 188, seed: true },
    { name: 'Farmer Maggot',   brew: 'Mushroom Mild',        style: 'Pale Ale', role: 'Assistant',      score: 70,  day: 190, seed: true },
    { name: 'Barliman B.',     brew: 'Prancing Pony Pale',   style: 'Pale Ale', role: 'Head Brewer',    score: 56,  day: 199, seed: true },
    { name: 'Lobelia S-B',     brew: 'Sackville Sour',       style: 'Wheat',    role: 'Head Brewer',    score: 50,  day: 214, seed: true },
    { name: 'Old Noakes',      brew: 'Bywater Brown',        style: 'Stout',    role: 'Assistant',      score: 45,  day: 222, seed: true },
    { name: 'Fatty Bolger',    brew: 'Second Breakfast Ale', style: 'Porter',   role: 'Head Brewer',    score: 38,  day: 232, seed: true },
    { name: 'Ted Sandyman',    brew: 'Mill-Race IPA',        style: 'IPA',      role: 'Assistant',      score: 32,  day: 240, seed: true },
  ];

  function all() {
    let list;
    try { list = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { list = null; }
    if (!Array.isArray(list)) {
      // First time with the new seeds: keep any real journeys from the old list
      let old = [];
      try { old = (JSON.parse(localStorage.getItem(OLD_KEY) || '[]') || []).filter(e => !e.seed); } catch (e) { old = []; }
      list = SEED.concat(old);
    }
    return list.sort((a, b) => b.score - a.score).slice(0, 10);
  }

  // Add a finished journey. Returns its rank (1–10) or 0 if it didn't place.
  function add(entry) {
    entry.id = Date.now();
    const list = all().concat([entry]).sort((a, b) => b.score - a.score).slice(0, 10);
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
    const i = list.findIndex(e => e.id === entry.id);
    return i >= 0 ? i + 1 : 0;
  }

  function html(highlightId) {
    const esc = s => Graves.esc(s);
    return '<table class="topten"><tr><th>#</th><th>Brewer</th><th>Brew</th><th>Days</th><th>Score</th></tr>' +
      all().map((e, i) => '<tr class="' + (e.id && e.id === highlightId ? 'you' : '') + (e.seed ? ' seed' : '') + '">' +
        '<td>' + (i + 1) + '</td><td>' + esc(e.name) + '<small>' + esc(e.role || '') + '</small></td>' +
        '<td>' + esc(e.brew) + '<small>' + esc(e.style || '') + (e.ending ? ' · ' + esc(e.ending) : '') + '</small></td><td>' + e.day + '</td><td><b>' + e.score + '</b></td></tr>').join('') +
      '</table>';
  }

  return { all, add, html };
})();
