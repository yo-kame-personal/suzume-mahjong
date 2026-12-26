// ランダムな和了形を作り、engine の結果と一緒に JSON で出す（crosscheck.py が読む）
const E = require('../js/engine.js');
const r = E.rng(7), ri = n => r() * n | 0, out = [];
while (out.length < 20000) {
  const style = ri(8), used = new Array(34).fill(0), sets = [];
  const s0 = ri(3), pick = () => {
    if (style === 1) return s0 * 9 + ri(9);
    if (style === 2) return r() < .45 ? 27 + ri(7) : s0 * 9 + ri(9);
    if (style === 3) { const y = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]; return y[ri(13)]; }
    if (style === 4) return ri(3) * 9 + [0, 6][ri(2)];
    return ri(34);
  };
  const take = (k, n) => { used[k] += n; return used[k] <= 4; };
  let ok = true;
  if (style === 7) { const ks = E.shuffle([...Array(34).keys()], r).slice(0, 7); for (const k of ks) take(k, 2); }
  const base = ri(7);
  if (style !== 7) for (let i = 0; i < 4 && ok; i++) {
    let k = style === 5 ? ri(3) * 9 + base : pick();
    const run = style === 3 ? false : style === 6 ? r() < .15 : r() < .65;
    if (run && k < 27 && k % 9 < 7) { ok = take(k, 1) && take(k + 1, 1) && take(k + 2, 1); sets.push({ run: true, k }); }
    else { const kan = r() < .12; ok = take(k, kan ? 4 : 3); sets.push({ run: false, k, kan }); }
  }
  let pair = -1; if (style !== 7 && ok) { pair = pick(); ok = take(pair, 2); }
  if (!ok) continue;
  const pool = Array.from({ length: 34 }, (_, k) => E.shuffle([0, 1, 2, 3].map(i => k * 4 + i), r));
  const melds = [], hand = [];
  if (style === 7) { for (let k = 0; k < 34; k++) if (used[k]) hand.push(pool[k].pop(), pool[k].pop()); }
  else {
    for (const s of sets) {
      const t = s.run ? [0, 1, 2].map(i => pool[s.k + i].pop()) : Array.from({ length: s.kan ? 4 : 3 }, () => pool[s.k].pop());
      if (s.kan) melds.push({ type: r() < .5 ? 'ankan' : 'minkan', tiles: t });
      else if (r() < .25) melds.push({ type: s.run ? 'chi' : 'pon', tiles: t });
      else hand.push(...t);
    }
    hand.push(pool[pair].pop(), pool[pair].pop());
  }
  const menzen = melds.every(m => m.type === 'ankan'), tsumo = r() < .5, riichi = menzen && r() < .5 ? 1 : 0;
  const w = { hand, melds, win: hand[ri(hand.length)], tsumo, seat: ri(4), round: ri(2), riichi, ippatsu: riichi && r() < .2, last: r() < .05, dora: [ri(34)], ura: [], aka: true };
  const e = E.evaluate(w);
  out.push({ w, e: e && { han: e.han, fu: e.fu, yakuman: e.yakuman, pay: e.pay, yaku: e.yaku.map(y => y.id) } });
}
console.log(JSON.stringify(out));
