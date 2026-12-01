// icons.js — pixel icons that stand in for emoji
// Each icon is a little grid: one character per pixel, '.' is empty, letters pick a colour.
// pxIcon(name) returns an inline SVG; iconizeEmoji() swaps emoji in the page for these.

const PX_K = '#1c130c';   // shared dark outline

const PX_ICONS = {
  // 16x16 set (Dec 1 redraw): outlined and shaded
  grain: { p: { y: '#f0c050', Y: '#fff0a8', o: '#b8822a', s: '#8a6a2a', a: '#e8c868', k: PX_K }, g: [
    '..........a...a.',
    '..........a..a..',
    '..........aka..a',
    '........kakYykaa',
    '.......kYYYokaa.',
    '......kYosYok...',
    '.....kYosYyok...',
    '.....kYoskYk....',
    '....kYosYYok....',
    '...kYossYok.....',
    '..kYyoYYok......',
    '..kYosYyok......',
    '..kysYyok.......',
    '...kYook........',
    '..kskkk.........',
    '...k............'] },
  yeast: { p: { c: '#ecdcae', C: '#fff8dc', d: '#b8a070', n: '#a88a52', e: '#d8c494', E: '#f0e2bc', f: '#a8905e', k: PX_K }, g: [
    '................',
    '..kkk...........',
    '.kEEEk....kkkk..',
    '.kEefk...kEEEEk.',
    '..kek...kEeeefk.',
    '...kkkkkkEeeefk.',
    '...kCCCCCkEfffk.',
    '..kCcccccCkkkk..',
    '.kCccdcdccCk....',
    '.kCcdncnCcdk....',
    '.kCccCnCccdk....',
    '..kCccCcccdk....',
    '..kCdccccdk.....',
    '...kkCdddk......',
    '.....kkkk.......',
    '................'] },
  gear: { p: { g: '#a8b2be', G: '#dde4ec', d: '#5e6874', k: PX_K }, g: [
    '....kkk..kkk....',
    '...kGGGkkGGGk...',
    '...kGgdkkGgdk...',
    '.kk.kGgGGgdk.kk.',
    'kGGkGggggggGkGGk',
    'kGgGgggddgggGgdk',
    'kGdgggdkkGgggddk',
    '.kkGgdk..kGgdkk.',
    '.kkGgdk..kGgdkk.',
    'kGGgggGkkGgggGGk',
    'kGgdgggGGgggdgdk',
    'kGdkGggggggdkGdk',
    '.kk.kGgddgdk.kk.',
    '...kGgdkkGgGk...',
    '...kGddkkGddk...',
    '....kkk..kkk....'] },
  lemon: { p: { y: '#f6e04a', Y: '#fffbd0', d: '#c8a818', l: '#5aa040', L: '#8ad060', s: '#6a4a24', k: PX_K }, g: [
    '................',
    '...........kkk..',
    '..........kLLlk.',
    '.........kLllk..',
    '......kkkklskk..',
    '....kkYYYYYYkYk.',
    '...kYYyyyyyyYdk.',
    '..kYyyyyyyyydk..',
    '..kYyyyyyyyydk..',
    '..kYyyyyyyyydk..',
    '..kYyyyyyyyydk..',
    '.kYdyyyyyyddk...',
    '.kykYdddddkk....',
    '..k.kkkkkk......',
    '................',
    '................'] },
  hazy: { p: { j: '#f4a63a', J: '#ffd27a', d: '#d07a1e', f: '#fff6e4', F: '#ffffff', e: '#d8ccb4', g: '#cfe4ec', k: PX_K }, g: [
    '.....kkk.kkk....',
    '....kfffkfffk...',
    '...kfffffffffk..',
    '..kJffffffffek..',
    '..kJfeeeeeeeek..',
    '..kJJJJJJJJJJk..',
    '..kJjjjjjjjjdk..',
    '..kJjjjjjjjjdk..',
    '..kJjjjjjjjjdk..',
    '...kJjjjjjjdk...',
    '....kJdddddk....',
    '.....kkkkkk.....',
    '......kggk......',
    '.....kkggkk.....',
    '....kggggggk....',
    '.....kkkkkk.....'] },
  blindfold: { p: { s: '#e8b890', S: '#f8d4b0', t: '#c08a60', r: '#b8302a', R: '#e05a48', x: '#7a1a16', m: '#8a4a30', k: PX_K }, g: [
    '................',
    '.......kk.......',
    '.....kkSSkk.....',
    '....kSSssSSk...k',
    '...kSssssssSk.kR',
    '.kkSttttttttskRx',
    'kRRRRRRRRRRRRRxk',
    'kRrrrrrrrrrrrrxk',
    'kRxxxxxxxxxxxxxk',
    '.kkSSSSSSSSSSkRk',
    '..kSsssssssstkRR',
    '..kSssttttsstkkr',
    '...kStmmmmStk..k',
    '....kSSSSStk....',
    '.....kkStkk.....',
    '.......kk.......'] },
  signpost: { p: { p: '#8a5a2a', b: '#d8a050', B: '#f0c878', d: '#a07030', w: '#c88a40', W: '#e8b060', e: '#8a5a24', q: '#5a8a3a', k: PX_K }, g: [
    '................',
    '................',
    '..kkkkkkkkkk....',
    '.kBBBBBBBBBBk...',
    '.kBbbbbbbbbbBk..',
    '.kBbbbbbbbbbdk..',
    '.kBdddddddddk...',
    '..kkkkkppkkkk...',
    '...kkWWWWWWWWk..',
    '..kWWwwwwwwwek..',
    '.kWwwwwwwwwwek..',
    '..kWeeeeeeeeek..',
    '...kkkkppkkkk...',
    '......kppk......',
    '.....kkppkk.....',
    '....kqqqqqqk....'] },
  cheers: { p: { y: '#e8a02a', Y: '#ffd070', o: '#b86a1a', f: '#fff6e4', h: '#d8dde4', z: '#fff2a0', k: PX_K }, g: [
    '................',
    '.......z.z......',
    '...kk...z..kk...',
    '.kkffkkz.kkffkk.',
    'kffffffkkffffffk',
    '.kkkkkkffkkkkkk.',
    '.kYYYYYkkYYYYYk.',
    'kkYyyyokkYyyyokk',
    'hhYyyyokkYyyykhh',
    'hkYyyyokkYyyyokh',
    'hkYyyyokkYyyyokh',
    'hhYyyyokkYyyykhh',
    'kkYyyyokkYyyyokk',
    '.kYooookkYooook.',
    '..kkkkk..kkkkk..',
    '................'] },
  handshake: { p: { b: '#4a6ad0', r: '#c84a3a', s: '#e8b890', S: '#f8d4b0', t: '#c8906a', T: '#e0aa80', d: '#a87050', k: PX_K }, g: [
    '................',
    '................',
    '..k..........k..',
    'kkbk........krkk',
    'bbbbkk...kkkrrrr',
    'bbbSSSkkkTTTTrrr',
    'bbbSsskTTtttdrrr',
    'bbbSskTttkkddrrr',
    'bbbSkkkkkSSkkrrr',
    'kkkkSSSSSssk.kkk',
    '....ksdsdsk.....',
    '.....ksdsdk.....',
    '......kkkk......',
    '................',
    '................',
    '................'] },
  garage: { p: { r: '#a8452e', R: '#d06a48', x: '#7a2e1e', w: '#c8b494', W: '#e4d4b4', v: '#9a8868', d: '#8a929c', l: '#5e6670', c: '#7a5040', k: PX_K }, g: [
    '................',
    '.......kk.......',
    '......kRRk.kk...',
    '....kkRrrRkcck..',
    '...kRRrrrrRcck..',
    '..kRrrrrrrxcck..',
    '.kRxxxxxxxxRRrk.',
    '.kWWWWWWWWWWWWk.',
    '.kWwvvvvvvvvwvk.',
    '.kWvddddddddWvk.',
    '.kWvllllllllWvk.',
    '.kWvddddddddWvk.',
    '.kWvllllllllWvk.',
    '.kWvddddddddWvk.',
    '.kWvddddddddWvk.',
    '..kkkkkkkkkkkk..'] },
  swords: { p: { b: '#b8c2ce', B: '#f4f8ff', g: '#e0b040', h: '#7a4a22', k: PX_K }, g: [
    '.kk...........kk',
    'kBbk.........kBb',
    'kbBbk.......kBbb',
    '.kbBbk.....kBbbk',
    '..kbBbk...kBbbk.',
    '...kbBbk.kBbbk..',
    '....kbBbkBbbk...',
    '....kkbBBbbkk...',
    '...kgkkBBbkkgk..',
    '....kgBbbBbgk...',
    '.....kgbkbgk....',
    '....khkgkgkhk...',
    '...khk.kgk.khk..',
    '.kkhk...k...khk.',
    'kgkk.........kgk',
    '.k............k.'] },
  coin: { p: { k: PX_K, y: '#f2c230', o: '#b8801a', w: '#fff2b0' }, g: [
    '..kkkk..',
    '.kyyyyk.',
    'kywyyyok',
    'kyyyyyok',
    'kyyyyyok',
    'kyyyyook',
    '.kyoook.',
    '..kkkk..'] },
  star: { p: { y: '#f6cc3a', o: '#c8901c', w: '#fff4b8' }, g: [
    '....y....',
    '...yyy...',
    'yyyywyyyy',
    '.yywyyyy.',
    '..yyyyy..',
    '..yyoyy..',
    '.yyo.oyy.',
    '.yo...oy.'] },
  target: { p: { r: '#d8402e', w: '#f4ece0' }, g: [
    '..rrrrr..',
    '.rwwwwwr.',
    'rwwrrrwwr',
    'rwrwwwrwr',
    'rwrwrwrwr',
    'rwrwwwrwr',
    'rwwrrrwwr',
    '.rwwwwwr.',
    '..rrrrr..'] },
  hop: { p: { G: '#9ad65a', g: '#3f8a2e', s: '#6a4a24' }, g: [
    '...s...',
    '..gGg..',
    '.gGgGg.',
    '.GgGgG.',
    '.gGgGg.',
    '.GgGgG.',
    '..gGg..',
    '...g...'] },
  fire: { p: { r: '#d83a1a', o: '#f08a1e', y: '#ffd84a' }, g: [
    '...r....',
    '..rr..r.',
    '..rro.r.',
    '.rroorr.',
    '.roooorr',
    'rooyyoor',
    'royyyyor',
    '.ryyyyr.',
    '..rrrr..'] },
  lock: { p: { k: PX_K, s: '#9aa4b0', y: '#e0b040', o: '#a87820' }, g: [
    '..ssss..',
    '.s....s.',
    '.s....s.',
    'kkkkkkkk',
    'kyyyyyyk',
    'kyyykyyk',
    'kyyykyok',
    'kyoooook',
    'kkkkkkkk'] },
  unlock: { p: { k: PX_K, s: '#9aa4b0', y: '#e0b040', o: '#a87820' }, g: [
    '..ssss..',
    '.s....s.',
    '.s......',
    'kkkkkkkk',
    'kyyyyyyk',
    'kyyykyyk',
    'kyyykyok',
    'kyoooook',
    'kkkkkkkk'] },
  trophy: { p: { y: '#f2c230', w: '#fff2b0', o: '#b8801a', b: '#7a4e22' }, g: [
    'yyyyyyyy',
    'ywyyyyyy',
    'y.yyyyoy',
    '.yyyyoy.',
    '..yyoy..',
    '...yy...',
    '...oo...',
    '..bbbb..',
    '.bbbbbb.'] },
  beer: { p: { k: PX_K, y: '#e89a2a', o: '#b8661a', w: '#fff6e0' }, g: [
    '.ww.www...',
    'wwwwwwww..',
    'kyyyyyykk.',
    'kywyyyyk.k',
    'kywyyyok.k',
    'kyyyyyok.k',
    'kyyyyookk.',
    'kkkkkkkk..'] },
  snow: { p: { b: '#8fd8ff', w: '#ffffff' }, g: [
    '....b....',
    '.b..b..b.',
    '..b.b.b..',
    '...bbb...',
    'bbbbwbbbb',
    '...bbb...',
    '..b.b.b..',
    '.b..b..b.',
    '....b....'] },
  microbe: { p: { k: '#2a5a1a', G: '#8ad04a', g: '#4a8a2a' }, g: [
    '..k...k..',
    '...kkk...',
    '..kGGGk..',
    '.kGgGGGk.',
    'kGGGGgGGk',
    '.kGGgGGk.',
    '..kGGGk..',
    '...kkk...',
    '..k...k..'] },
  bowl: { p: { k: PX_K, b: '#c88a4a', o: '#8a5a2a', s: '#c8c8d8', m: '#f0d8a0' }, g: [
    '.s..s..s.',
    '..s..s...',
    'kkkkkkkkk',
    'kmmmmmmmk',
    'kbbbbbbok',
    '.kbbbbok.',
    '..kkkkk..'] },
  broom: { p: { s: '#8a5a2a', y: '#e0c050', o: '#b89030' }, g: [
    '.......s',
    '......s.',
    '.....s..',
    '....s...',
    '..yyy...',
    '.yyoyy..',
    'yyoyoy..',
    'y.y.y...'] },
  medal: { p: { r: '#d84040', b: '#4060d0', m: '#e8b830', w: '#fff0b0', d: '#a87818' }, g: [
    'rr...bb',
    '.rr.bb.',
    '..rbb..',
    '..mmm..',
    '.mmwmm.',
    '.mwmmd.',
    '.mmmdd.',
    '..ddd..'] },
  barrel: { p: { k: '#3a2414', b: '#a0622e', o: '#c87e3e' }, g: [
    '.kbbbbk.',
    'kbobbbbk',
    'kkkkkkkk',
    'kbobbbbk',
    'kbobbbbk',
    'kkkkkkkk',
    'kbobbbbk',
    '.kbbbbk.'] },
  flask: { p: { k: PX_K, w: '#d8f0ff', g: '#6ad0a0', d: '#3a9a70' }, g: [
    '..kkk..',
    '..kwk..',
    '..kwk..',
    '.kwwwk.',
    'kwgggwk',
    'kgggggk',
    'kggddgk',
    '.kkkkk.'] },
  page: { p: { k: '#5a4028', w: '#f0e6c8', l: '#a89070' }, g: [
    'kkkkkk.',
    'kwwwwkk',
    'kwllwwk',
    'kwwwwwk',
    'kwlllwk',
    'kwwwwwk',
    'kwllwwk',
    'kwwwwwk',
    'kkkkkkk'] },
  book: { p: { k: '#2a1a10', r: '#a03a2a', o: '#702418', w: '#f0e6c8' }, g: [
    '.kkkkkk.',
    'krrrrrok',
    'krwwwrok',
    'krrrrrok',
    'krrrrrok',
    'krrrrrok',
    'kwwwwwwk',
    '.kkkkkk.'] },
  aroma: { p: { s: '#c8b8f0' }, g: [
    '..s...s.',
    '.s...s..',
    '..s...s.',
    '...s...s',
    '..s...s.',
    '.s...s..'] },
  tongue: { p: { k: '#5a1a2a', p: '#e86a8a', d: '#c04a6a' }, g: [
    'kkkkkkk',
    'kpppppk',
    'kppdppk',
    'kppdppk',
    '.kpppk.',
    '..kkk..'] },
  warn: { p: { y: '#f0c020', k: PX_K }, g: [
    '....y....',
    '...yyy...',
    '...yky...',
    '..yykyy..',
    '..yykyy..',
    '.yyyyyyy.',
    '.yyykyyy.',
    'yyyyyyyyy'] },
  kettle: { p: { k: PX_K, s: '#c0c8d0', w: '#ffffff', d: '#8a929c' }, g: [
    '..kkkk..',
    '.kssssk.',
    'kkkkkkkk',
    'kssssssk',
    'kswsssdk',
    'kswsssdk',
    'kssssddk',
    '.kkkkkk.'] },
  coffee: { p: { k: PX_K, w: '#f0ece0', c: '#5a341a', s: '#c8c8d8' }, g: [
    '..s.s....',
    '.s.s.....',
    'kkkkkkk..',
    'kcccccckk',
    'kwwwwwwk.k',
    'kwwwwwwkk',
    '.kwwwwk..',
    '..kkkk...'] },
  skull: { p: { w: '#e8e4d8', k: PX_K }, g: [
    '.wwwww.',
    'wwwwwww',
    'wkkwkkw',
    'wkkwkkw',
    'wwwkwww',
    '.wwwww.',
    '.wkwkw.'] },
  cupcake: { p: { r: '#d02040', p: '#f0a0c0', w: '#ffe0ec', b: '#c08040', k: '#7a4a20' }, g: [
    '...r...',
    '..ppp..',
    '.ppwpp.',
    'ppppppp',
    'kbkbkbk',
    '.bkbkb.',
    '.kbkbk.'] },
  cherry: { p: { g: '#4a8a2a', r: '#d02040', w: '#ff9a9a' }, g: [
    '....gg..',
    '...g.g..',
    '..g...g.',
    '.rr..rr.',
    'rwrr.wrr',
    'rrrr.rrr',
    '.rr...rr'] },
  can: { p: { k: PX_K, s: '#c0c8d0', r: '#c84a2a', w: '#f4ece0' }, g: [
    '.ssss.',
    'kkkkkk',
    'krrrrk',
    'kwwwwk',
    'krrrrk',
    'krrrrk',
    'kkkkkk',
    '.ssss.'] },
  cart: { p: { k: '#c8c8d8', d: '#8a8a9a' }, g: [
    'k.......',
    '.kkkkkkk',
    '.kdkdkdk',
    '.kkkkkkk',
    '..kdkdk.',
    '..kkkkk.',
    '........',
    '..k...k.'] },
  bed: { p: { b: '#4a6ad0', w: '#f0ece0', k: '#7a4e22' }, g: [
    'k.......',
    'kww.....',
    'kwwbbbbb',
    'kbbbbbbb',
    'kkkkkkkk',
    'k......k'] },
  truck: { p: { k: PX_K, r: '#c84a2a', w: '#a8d8ff', g: '#5a5a6a' }, g: [
    'rrrrr....',
    'rrrrrrw..',
    'rrrrrrww.',
    'rrrrrrrrr',
    '.kg...kg.',
    '..k....k.'] },
  arrows: { p: { b: '#8fb8ff' }, g: [
    '..b.....',
    '.bbbbbb.',
    '..b...b.',
    '.b...b..',
    '.bbbbbb.',
    '.....b..'] },
  factory: { p: { g: '#8a8a9a', d: '#5a5a6a', y: '#f0d060', s: '#c8c8d8' }, g: [
    '.s.....s',
    'ss....ss',
    'gg....gg',
    'gg.g.ggg',
    'gggggggg',
    'gygygygd',
    'gggggggd'] },
  tent: { p: { r: '#d84040', w: '#f4ece0', y: '#f2c230' }, g: [
    '....y....',
    '...rwr...',
    '..rwrwr..',
    '.rwrwrwr.',
    'rwrwrwrwr',
    'rwrw.wrwr',
    'rwr...rwr'] },
  confetti: { p: { r: '#e04a6a', y: '#f2c230', b: '#4ab0e0', g: '#6ad06a' }, g: [
    'r...y..b',
    '..g...r.',
    '.y..b...',
    'b...r..g',
    '..y...y.',
    'g..b.r..'] },
  bottle: { p: { k: PX_K, g: '#2e7a3a', d: '#1e5a2a', y: '#f2c230' }, g: [
    '...yy...',
    '...kk...',
    '...gg...',
    '..gggd..',
    '.ggggdd.',
    '.gyyygd.',
    '.gggggd.',
    '.ggggdd.'] },
  abbey: { p: { s: '#b8b0a0', d: '#8a8070', w: '#f2c230', k: '#5a4a3a' }, g: [
    '....w....',
    '...www...',
    '....s....',
    '...sss...',
    '..sssss..',
    '.sssssss.',
    'sssskssdd',
    'sssskssdd'] },
  bolt: { p: { y: '#ffd84a', o: '#e0a020' }, g: [
    '....yy',
    '...yy.',
    '..yy..',
    '.yyyyy',
    '...yo.',
    '..yo..',
    '.yo...',
    '.o....'] },
  drop: { p: { b: '#5ab0f0', w: '#d0f0ff', d: '#2a80c0' }, g: [
    '...b...',
    '..bbb..',
    '.bwbbb.',
    'bwbbbbd',
    'bbbbbbd',
    '.bbbdd.',
    '..ddd..'] },
  crown: { p: { y: '#f2c230', o: '#b8801a', r: '#d84040' }, g: [
    'y..y..y.',
    'yy.y.yy.',
    'yyyyyyy.',
    'yryyyry.',
    'yyyyyyy.',
    'ooooooo.'] },
  dice: { p: { w: '#f4ece0', k: PX_K, d: '#c8c0b0' }, g: [
    'wwwwwww',
    'wkwwwkw',
    'wwwwwwd',
    'wwwkwwd',
    'wwwwwwd',
    'wkwwwkd',
    'wddddddd'] },
  moon: { p: { y: '#f0e0a0', o: '#c8b070' }, g: [
    '..yyy..',
    '.yy....',
    'yy.....',
    'yy.....',
    'yyo....',
    '.yyoo..',
    '..yyy..'] },
  magnifier: { p: { k: '#c8c8d8', w: '#a8d8ff', b: '#8a5a2a' }, g: [
    '.kkk....',
    'kwwwk...',
    'kwwwk...',
    'kwwwk...',
    '.kkkb...',
    '.....b..',
    '......b.'] },
  jar: { p: { k: PX_K, g: '#a8d8c8', y: '#e8b040', s: '#9aa4b0' }, g: [
    '.ssss.',
    'kkkkkk',
    'kggggk',
    'kyyyyk',
    'kyyyyk',
    'kyyyyk',
    '.kkkk.'] },
  brick: { p: { r: '#b8503a', d: '#7a3020', m: '#d8c8b0' }, g: [
    'rrrmrrrr',
    'mmmmmmmm',
    'rmrrrrmr',
    'mmmmmmmm',
    'rrrmrrrr'] },
  compass: { p: { k: '#c8a050', w: '#f4ece0', r: '#d84040', b: '#4060d0' }, g: [
    '..kkk..',
    '.kwrwk.',
    'kwwrwwk',
    'kwwkwwk',
    'kwwbwwk',
    '.kwbwk.',
    '..kkk..'] },
  person: { p: { s: '#e8b890', h: '#6a4024', b: '#4a6ad0' }, g: [
    '..hhh..',
    '..sss..',
    '..sss..',
    '.bbbbb.',
    'b.bbb.b',
    '..b.b..',
    '..b.b..'] },
  sparkle: { p: { y: '#fff0a0' }, g: [
    '...y...',
    '...y...',
    '..yyy..',
    'yyyyyyy',
    '..yyy..',
    '...y...',
    '...y...'] },
  steam: { p: { s: '#d8d8e8', r: '#d84a2a' }, g: [
    's..s..s.',
    '.s..s..s',
    's..s..s.',
    '........',
    'rrrrrrrr',
    '.rrrrrr.'] },
  question: { p: { w: '#c8b8f0' }, g: [
    '.wwww.',
    'ww..ww',
    '....ww',
    '...ww.',
    '..ww..',
    '......',
    '..ww..'] },
  up: { p: { g: '#7ad06a' }, g: [
    '...g...',
    '..ggg..',
    '.ggggg.',
    'ggggggg',
    '..ggg..',
    '..ggg..',
    '..ggg..'] },
  chart: { p: { k: '#c8c8d8', r: '#d84a3a', g: '#6ad06a' }, g: [
    'k.......',
    'k.....g.',
    'k...g.g.',
    'k.g.g.g.',
    'k.g.g.g.',
    'kkkkkkkk'] },
  card: { p: { k: '#2a2a48', w: '#f0ece0', g: '#d8b040', b: '#6a6ad0' }, g: [
    '.kkkkk.',
    'kwwwwgk',
    'kwbbbwk',
    'kwbbbwk',
    'kwbbbwk',
    'kwwwwwk',
    'kgwwwwk',
    '.kkkkk.'] },
  hourglass: { p: { k: '#8a5a2a', s: '#e8c870', w: '#d8e8f0' }, g: [
    'kkkkkkk',
    '.wwwww.',
    '..sss..',
    '...s...',
    '..wsw..',
    '.wsssw.',
    'kkkkkkk'] },
  goat: { p: { w: '#e8e4d8', d: '#a8a090', k: PX_K, h: '#8a7a5a' }, g: [
    'h.....h.',
    '.h...h..',
    '..www...',
    '.wkwkw..',
    '.wwwww..',
    '..www...',
    '..wdw...',
    '...d....'] },
};

// Emoji → icon (+ optional colour tweaks, e.g. medal metals)
const EMOJI_ICONS = {
  '💰': 'coin', '⭐': 'star', '🎯': 'target', '🌿': 'hop', '🔥': 'fire', '♨': 'steam',
  '🔒': 'lock', '🔓': 'unlock', '🍋': 'lemon', '🏆': 'trophy', '🍺': 'beer', '🍻': 'cheers', '🤝': 'handshake',
  '🧊': 'snow', '❄': 'snow', '🦠': 'microbe', '🧫': 'yeast', '🥣': 'bowl', '🧹': 'broom', '🧽': 'broom',
  '🥇': ['medal', { m: '#e8b830', w: '#fff0b0', d: '#a87818' }],
  '🥈': ['medal', { m: '#c8ccd4', w: '#ffffff', d: '#8a909a' }],
  '🥉': ['medal', { m: '#c87a3a', w: '#f0b880', d: '#8a4a1a' }],
  '🏅': 'medal', '🎖': 'medal',
  '🔧': 'gear', '🔨': 'gear', '⚙': 'gear', '🧰': 'gear', '🌾': 'grain', '🛢': 'barrel',
  '🔬': 'flask', '🧪': 'flask', '⚗': 'flask', '📜': 'page', '📋': 'page', '📮': 'page', '🗂': 'page', '🗃': 'page',
  '📓': 'book', '📖': 'book', '📚': 'book', '👃': 'aroma', '👅': 'tongue', '⚠': 'warn',
  '🫕': 'kettle', '🫖': 'kettle', '☕': 'coffee', '💀': 'skull', '🧁': 'cupcake', '🍪': 'cupcake',
  '🥭': 'hazy', '🍒': 'cherry', '🥫': 'can', '🛒': 'cart', '🛌': 'bed', '🚚': 'truck', '🔁': 'arrows',
  '🏭': 'factory', '🎪': 'tent', '🎉': 'confetti', '🍾': 'bottle', '⛪': 'abbey', '⚡': 'bolt', '⚔': 'swords',
  '💧': 'drop', '💦': 'drop', '👑': 'crown', '🏚': 'garage', '🎲': 'dice', '🌙': 'moon', '🔍': 'magnifier',
  '🫙': 'jar', '🧱': 'brick', '🧭': 'compass', '🧑': 'person', '✨': 'sparkle', '❔': 'question', '⬆': 'up',
  '🃏': 'card', '⏳': 'hourglass', '⏱': 'hourglass', '📊': 'chart', '📉': 'chart', '🙈': 'blindfold', '🪧': 'signpost', '😌': 'person', '🐐': 'goat',
};

function pxIconSvg(name, opts = {}) {
  const def = PX_ICONS[name];
  if (!def) return '';
  const pal = Object.assign({}, def.p, opts.pal || {});
  const rows = def.g, H = rows.length, W = Math.max(...rows.map(r => r.length));
  let rects = '';
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {   // merge runs of the same colour into one rect
      const ch = row[x];
      if (ch === '.' || !pal[ch]) { x++; continue; }
      let w = 1;
      while (row[x + w] === ch) w++;
      rects += `<rect x="${x}" y="${y}" width="${w}" height="1" fill="${pal[ch]}"/>`;
      x += w;
    }
  });
  const size = opts.size || '1em';
  const pos = opts.x !== undefined ? ` x="${opts.x}" y="${opts.y}"` : '';
  return `<svg class="px-icon"${pos} width="${size}" height="${size}" viewBox="0 0 ${Math.max(W, H)} ${Math.max(W, H)}" shape-rendering="crispEdges" aria-hidden="true">` +
         `<g transform="translate(${(Math.max(W, H) - W) / 2} ${(Math.max(W, H) - H) / 2})">${rects}</g></svg>`;
}

function pxIcon(name, opts) { return pxIconSvg(name, opts); }

// Icon for an emoji, or '' if we don't have one (cached: the same few icons get drawn constantly)
const _emojiIconCache = new Map();
function emojiIconSvg(emoji, opts = {}) {
  const key = emoji.replace(/\uFE0F/g, '');
  const e = EMOJI_ICONS[key];
  if (!e) return '';
  const cacheable = opts.x === undefined && !opts.size;
  if (cacheable && _emojiIconCache.has(key)) return _emojiIconCache.get(key);
  const svg = Array.isArray(e) ? pxIconSvg(e[0], { ...opts, pal: e[1] }) : pxIconSvg(e, opts);
  if (cacheable) _emojiIconCache.set(key, svg);
  return svg;
}
function hasEmoji(s) { EMOJI_RE.lastIndex = 0; return !!s && EMOJI_RE.test(s); }
function cleanTitle(el) {
  const t = el.getAttribute('title');
  if (hasEmoji(t)) el.setAttribute('title', t.replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim());
}

const EMOJI_RE = new RegExp('(' + Object.keys(EMOJI_ICONS).map(e => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\uFE0F?', 'gu');

// Swap emoji in text nodes for pixel icons; strip them from tooltips.
// Runs on the whole page once, then on anything the game redraws.
function iconizeNode(root) {
  if (!root) return;
  if (root.nodeType === 3) { iconizeText(root); return; }
  if (root.nodeType !== 1 || root.closest && root.closest('script,style,textarea,input,.px-icon')) return;
  if (root.hasAttribute('title')) cleanTitle(root);
  root.querySelectorAll('[title]').forEach(cleanTitle);
  if (!hasEmoji(root.textContent)) return;   // nothing to swap in this part of the page
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (hasEmoji(n.nodeValue)) texts.push(n);
  texts.forEach(iconizeText);
}

function iconizeText(node) {
  const s = node.nodeValue;
  EMOJI_RE.lastIndex = 0;
  if (!s || !EMOJI_RE.test(s)) return;
  const parent = node.parentNode;
  if (!parent || parent.closest('script,style,textarea,input,option')) return;
  // Inside an SVG (the map), use a nested SVG icon in place of the <text> glyph
  if (parent.namespaceURI === 'http://www.w3.org/2000/svg') {
    if (parent.tagName.toLowerCase() !== 'text') return;
    EMOJI_RE.lastIndex = 0;
    const m = EMOJI_RE.exec(s);
    const fs = (parseFloat(parent.getAttribute('font-size')) || 14) * 1.3;
    const x = parseFloat(parent.getAttribute('x')) || 0, y = parseFloat(parent.getAttribute('y')) || 0;
    const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    tmp.innerHTML = emojiIconSvg(m[0], { size: fs, x: x - fs / 2, y: y - fs / 2 });
    const icon = tmp.firstChild;
    if (icon) { parent.parentNode.insertBefore(icon, parent); node.nodeValue = s.replace(EMOJI_RE, '').trim(); }
    return;
  }
  const html = s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))
                .replace(EMOJI_RE, m => emojiIconSvg(m) || m);
  const span = document.createElement('span');
  span.className = 'px-text';
  span.innerHTML = html;
  parent.replaceChild(span, node);
}

if (typeof window !== 'undefined' && typeof MutationObserver !== 'undefined') {
  const start = () => {
    iconizeNode(document.body);
    new MutationObserver(muts => {
      muts.forEach(m => {
        if (m.type === 'characterData') iconizeText(m.target);
        else m.addedNodes.forEach(n => iconizeNode(n));
        if (m.type === 'attributes' && m.attributeName === 'title') cleanTitle(m.target);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title'] });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
}
