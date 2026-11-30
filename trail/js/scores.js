// ═══════════════════════════════════════════ TOP TEN
// "The Shire's Finest Brewers" — like the Oregon Top Ten, seeded with a few
// legendary names to beat. Kept in this browser.

const TopTen = (() => {
  const KEY = 'brewtrail_topten_v1';
  const SEED = [
    { name: 'Bilbo Baggins',   brew: 'Old Took\'s Reserve',  style: 'Porter',   role: 'Cellarman',      score: 120, day: 168, seed: true },
    { name: 'Lobelia S-B',     brew: 'Sackville Sour',       style: 'Wheat',    role: 'Head Brewer',    score: 64,  day: 214, seed: true },
    { name: 'Farmer Maggot',   brew: 'Mushroom Mild',        style: 'Pale Ale', role: 'Assistant',      score: 78,  day: 190, seed: true },
    { name: 'The Gaffer',      brew: 'Bagshot Bitter',       style: 'Stout',    role: 'Assistant',      score: 92,  day: 181, seed: true },
    { name: 'Rosie Cotton',    brew: 'Green Dragon Gold',    style: 'Lager',    role: 'Cellarman',      score: 105, day: 175, seed: true },
    { name: 'Fatty Bolger',    brew: 'Second Breakfast Ale', style: 'Porter',   role: 'Head Brewer',    score: 48,  day: 232, seed: true },
    { name: 'Old Noakes',      brew: 'Bywater Brown',        style: 'Stout',    role: 'Assistant',      score: 55,  day: 222, seed: true },
    { name: 'Barliman B.',     brew: 'Prancing Pony Pale',   style: 'Pale Ale', role: 'Head Brewer',    score: 70,  day: 199, seed: true },
    { name: 'Ted Sandyman',    brew: 'Mill-Race IPA',        style: 'IPA',      role: 'Assistant',      score: 40,  day: 240, seed: true },
    { name: 'Hamfast Gamgee',  brew: 'Gaffer\'s Garden',     style: 'Wheat',    role: 'Cellarman',      score: 84,  day: 188, seed: true },
  ];

  function all() {
    let list;
    try { list = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { list = null; }
    if (!Array.isArray(list)) list = SEED.slice();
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
