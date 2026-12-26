// 役図鑑の例が本当にその役になっているか、レッスンのデータが壊れていないか
const E = require('../js/engine.js'), D = require('../js/data.js'); let bad = 0;
for (const id of Object.keys(E.YAKU)) {
  if (!D.YAKU_INFO[id]) { bad++; console.log('図鑑にない', id); continue; }
  const w = D.example(id), n = w.hand.length + w.melds.length * 3, r = E.evaluate(w);
  if (n !== 14 || Math.max(...E.countsOf(w.hand.concat(...w.melds.map(m => m.tiles)))) > 4 || !r || !r.yaku.some(y => y.id === id)) { bad++; console.log('NG', id, n, r && r.yaku.map(y => y.name).join()); }
}
for (const l of D.LESSONS) for (const s of l.steps) { if (s.ch && (new Set(s.ch).size !== 4 || !(s.ok in s.ch))) { bad++; console.log('NG', l.id, s.q); } if (s.tap) { const all = D.parse(s.tap2 || s.tiles).filter(Boolean).map(x => x.k); if (!D.parse(s.tap).every(x => all.includes(x.k))) { bad++; console.log('NG tap', s.q); } } }
console.log(bad ? 'NG ' + bad : 'data OK'); process.exit(bad ? 1 : 0);
