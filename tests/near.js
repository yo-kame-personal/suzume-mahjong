// 惜しい役の理由が正しいか。実行: node tests/gen_hands.js | node tests/near.js
const assert = require('assert'), E = require('../js/engine.js'), { nearMiss } = require('../js/near.js');
const ids = s => { const r = [], n = Array(34).fill(0); let b = []; for (const x of s.replace(/ /g, '')) { if (/\d/.test(x)) b.push(+x); else { for (const d of b) { const k = { m: 0, p: 9, s: 18, z: 27 }[x] + d - 1; r.push(k * 4 + 3 - n[k]++); } b = []; } } return r; };
const near = (hand, win, o = {}) => { const h = ids(hand), k = ids(win)[0] >> 2, w = { hand: h, melds: [], win: h.find(t => t >> 2 === k), tsumo: false, seat: 1, round: 1, riichi: 1, dora: [], ura: [], aka: false, ...o }, r = E.evaluate(w); assert(r, hand); return nearMiss(w, r, 99); };
const why = (l, id) => (l.find(x => x.id === id) || { why: '' }).why;
// 実際に質問のあった手: 西をロンしたので三暗刻にならない
let l = near('22999m677778s333z', '3z');
assert.deepEqual(l.slice(0, 3).map(x => x.id), ['sanankou', 'wind', 'toitoi']);
assert.match(why(l, 'sanankou'), /西は、ロンで/);
assert(!near('22999m677778s333z', '3z', { tsumo: true }).some(x => x.id === 'sanankou'));
// 質問のあった手その2: 鳴いているのでツモの役がつかない
const M = (type, s) => ({ type, tiles: ids(s) });
l = near('44999s', '9s', { tsumo: true, seat: 0, riichi: 0, melds: [M('chi', '456s'), M('pon', '777z'), M('minkan', '7777s')] });
assert.equal(l[0].id, 'tsumo');
// 平和: 雀頭が役牌、嵌張待ち
assert.match(why(near('234567m345p678s55z', '8s'), 'pinfu'), /白が役牌/);
assert.match(why(near('234567m345p678s99s', '7s'), 'pinfu'), /嵌張/);
assert.match(why(near('234m234p345s678s55p', '8s'), 'sanshoku'), /索子が345/);
assert.match(why(near('123456m678m345p88s', '5p'), 'ittsu'), /789がありません/);
// ランダムな2万手: ついた役を「惜しい」と言わない。ロンが理由のものは、ツモに変えると本当につく
const list = JSON.parse(require('fs').readFileSync(0, 'utf8')), n = {}; let hands = 0, some = 0, flips = 0;
for (const { w } of list) {
  const r = E.evaluate(w); if (!r) continue; hands++;
  const before = JSON.stringify(r), miss = nearMiss(w, r, 99), got = new Set(r.yaku.map(y => y.id)); if (miss.length) some++;
  assert.equal(JSON.stringify(r), before);
  for (const x of miss) {
    n[x.id] = (n[x.id] || 0) + 1;
    assert(!got.has(x.id) && !/undefined|NaN/.test(x.why + x.name) && x.ks.every(k => k >= 0 && k < 34), x.why);
    const all = E.countsOf(w.hand.concat(...w.melds.map(m => m.tiles))); for (const k of new Set(x.ks)) assert(all[k] >= x.ks.filter(j => j === k).length, x.id);
    if (/ロンで3枚目/.test(x.why)) { flips++; const t = E.evaluate({ ...w, tsumo: true }); assert(t.yakuman || t.yaku.some(y => y.id === x.id), x.id + JSON.stringify(w)); }
    if (['iipeiko', 'tsumo'].includes(x.id) || /鳴いている/.test(x.why)) assert(!r.menzen);
  }
}
assert(hands > 1000 && flips > 50);
console.log('near OK', JSON.stringify({ hands, some, flips, ...n }));
