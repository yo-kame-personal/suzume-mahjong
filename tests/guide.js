// はじめての人向け機能の確認: 練習の1局があがりまで進むか、手の組み分けが向聴数と合うか、ことば辞典が壊れていないか
const assert = require('assert'), E = require('../js/engine.js'), M = require('../js/game.js'), D = require('../js/guide.js');

// おすすめどおりに打つと、画面の説明（最初・2巡目・接近・リーチ・ツモ）が全部出る順で進む
const G = M.newGuide(D.GUIDE_SEED), it = M.playHand(G); let r = it.next(), mins = [], riichi = 0, turns = 0;
while (!r.done) {
  const v = r.value;
  if (v.ev) { assert(v.ev !== 'riichi' || !v.p, '相手が先にリーチ'); assert(v.ev !== 'call', '鳴きが入る'); r = it.next(); continue; }
  const a = M.decide(G, v);
  if (!v.p) { assert.equal(v.req, 'turn'); turns++; if (a.A) mins.push(a.A.min); if (a.riichi) riichi = turns; }
  r = it.next(a);
}
assert.equal(r.value.type, 'win'); assert.deepEqual(r.value.wins.map(w => w.p), [0]); assert.equal(r.value.from, -1);
assert.deepEqual([mins.slice(0, 4).join(), riichi, turns], ['2,2,1,0', 4, 6]);

// 組み分け: 牌が過不足なく、向聴数と一致する
for (let i = 0; i < 20000; i++) {
  const open = i % 4, flush = i % 5 === 0, pool = E.shuffle(Array.from({ length: flush ? 60 : 136 }, (_, t) => t), Math.random), n = 13 - open * 3 + i % 2, c = E.countsOf(pool.slice(0, n)), g = M.groups(c, open), back = Array(34).fill(0);
  for (const x of g.list) for (const k of x.ks) back[k]++;
  assert.deepEqual(back, c); const need = 4 - open;
  assert.equal(2 * (need - g.sets) - Math.min(g.parts, need - g.sets) - g.pair, E.shantenStd(c, open), E.countsOf(pool.slice(0, n)).join(''));
}

// ことば辞典
const all = D.WORDS.flatMap(([, l]) => l), names = all.map(w => w[0]);
assert.equal(new Set(names).size, names.length, 'ことばの重複');
for (const w of all) { assert(w[2].length > 5, w[0]); if (w[3]) assert(D.parse(w[3]).filter(Boolean).every(x => x.k >= 0 && x.k < 34), w[0]); new RegExp(w[4] === undefined ? w[0] : w[4]); }
console.log('guide OK', names.length + '語');
