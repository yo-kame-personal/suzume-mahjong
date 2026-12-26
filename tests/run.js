// 実行: node tests/run.js [対局数]
const assert = require('assert'), E = require('../js/engine.js'), M = require('../js/game.js');
const C = s => { const r = []; let b = []; for (const x of s) { if (/\d/.test(x)) b.push(+x); else { for (const n of b) r.push({ m: 0, p: 9, s: 18, z: 27 }[x] + n - 1); b = []; } } const c = Array(34).fill(0); r.forEach(k => c[k]++); return c; };
// 向聴数の既知例
for (const [h, s] of [['123m456p789s1122z', 0], ['123m456p789s11222z', -1], ['1199m1199p1199s1z', 0], ['19m19p19s1234567z', 0], ['1m4m7m2p5p8p3s6s9s1234z', 6], ['1112345678999m', 0], ['2233445566778m', 0]]) assert.equal(E.shanten(C(h)), s, h);
assert.equal(E.waits(C('1112345678999m')).length, 9);
assert.deepEqual(E.waits(C('23456m234p55678s')).map(E.kindName), ['一萬', '四萬', '七萬']);
// CPU同士の対局: 牌の枚数・点棒の合計が崩れない、同じ判断の記録から同じ局が再現できる
const N = +process.argv[2] || 60, st = { hands: 0, win: 0, tsumo: 0, draw: 0, abort: 0, riichi: 0, multi: 0, ms: 0, yaku: {}, by: [0, 0, 0, 0], open: [0, 0, 0, 0], han: 0, kan: 0 };
for (let g = 0; g < N; g++) {
  const G = M.newGame({ len: 8, aka: true }); let guard = 0;
  while (!G.over) {
    assert(++guard < 60);
    const start = JSON.stringify(G), answers = []; const it = M.playHand(G); let r = it.next();
    while (!r.done) {
      const v = r.value, H = G.h;
      if (v.ev) {
        if (v.ev === 'riichi') st.riichi++;
        const all = [...H.wall.slice(H.ptr, 122 - H.kans), ...H.pl.flatMap(P => [...P.hand, ...P.melds.flatMap(m => m.tiles), ...P.pond.filter(d => !d.called).map(d => d.t)])];
        if (v.ev !== 'end') assert.equal(new Set(all).size, all.length, 'dup ' + v.ev);
        if (v.ev === 'discard') for (const P of H.pl) assert.equal(P.hand.length + P.melds.length * 3, 13);
        assert.equal(G.scores.reduce((a, b) => a + b) + G.sticks * 1000, 100000);
        r = it.next();
      } else { const t = process.hrtime.bigint(); const a = M.decide(G, v); st.ms = Math.max(st.ms, Number(process.hrtime.bigint() - t) / 1e6); delete a.A; answers.push(a); r = it.next(a); }
    }
    const R = r.value; st.hands++; st[R.type]++; st.kan += G.h.kans;
    if (R.type === 'win') { if (R.wins.length > 1) st.multi++; if (R.from < 0) st.tsumo++; for (const w of R.wins) { st.by[w.p]++; if (!w.res.menzen) st.open[w.p]++; st.han += w.res.han; w.res.yaku.forEach(y => st.yaku[y.name] = (st.yaku[y.name] || 0) + 1); } }
    if (g < 8) { const G2 = JSON.parse(start), i2 = M.playHand(G2); let q = i2.next(), n = 0; while (!q.done) q = q.value.ev ? i2.next() : i2.next(answers[n++]); assert.deepEqual(JSON.parse(JSON.stringify(q.value)), JSON.parse(JSON.stringify(R))); }
    M.advance(G, R); assert.equal(G.scores.reduce((a, b) => a + b) + G.sticks * 1000, 100000);
  }
}
console.log('OK', JSON.stringify(st, null, 1));
