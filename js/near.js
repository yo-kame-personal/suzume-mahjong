/* 惜しい役: あと少しでつかなかった役と、その理由（画面に依存しない）
   nearMiss(w, res) → [{ id, name, why, ks }]  w と res は E.evaluate の入力と結果。ks は理由になった牌の種類
   先に書いたものほど優先して見せる */
(function (root) {
'use strict';
const E = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.E;
const { kindName, isYao, YAKU } = E;
const SUIT = ['萬子', '筒子', '索子'], WAIT = { tanki: '単騎待ち', kanchan: '嵌張（真ん中）待ち', penchan: '辺張（はし）待ち' };
const suitOf = k => k / 9 | 0, nums = k => [0, 1, 2].map(i => k % 9 + 1 + i).join('');

function nearMiss(w, res, max = 3) {
  if (!res || res.yakuman || (res.shape !== 'std' && res.shape !== 'chiitoi')) return [];
  const out = [], got = new Set(res.yaku.map(y => y.id)), { menzen } = res;
  const add = (id, why, ks, name) => { if (!got.has(id)) out.push({ id, name: name || YAKU[id][0], why, ks }); };
  const std = res.shape === 'std', sets = std ? res.sets : [], pair = res.pair;
  const tris = sets.filter(s => !s.run), runs = sets.filter(s => s.run);
  const ksOf = s => s.run ? [s.k, s.k + 1, s.k + 2] : Array(s.kan ? 4 : 3).fill(s.k);
  const blocks = std ? sets.map(ksOf).concat([[pair, pair]]) : [...new Set(w.hand.map(t => t >> 2))].map(k => [k, k]);
  const winds = [27 + w.round, 27 + w.seat];

  if (!menzen && w.tsumo) add('tsumo', '自分で引いてあがりましたが、鳴いているのでつきません。ツモの役は、一度も鳴いていない時だけです。', []);
  if (std) {
    // 暗刻の数: ロンで完成した組と、鳴いた組は数えない
    const hid = tris.filter(s => !s.open && !s.ronned), bad = tris.find(s => s.ronned) || tris.find(s => s.open);
    if (bad && (hid.length === 2 || hid.length === 3)) {
      const n = kindName(bad.k), id = hid.length === 2 ? 'sanankou' : 'suuankou';
      add(id, (bad.ronned ? `${n}は、ロンで3枚目がそろったので暗刻に数えません。` : `${n}は、${bad.kan ? '相手の牌でカンした' : 'ポンした'}ので暗刻に数えません。`) + `暗刻は${hid.length}組だけです。` + (bad.ronned ? `自分で${n}を引いていたら、${YAKU[id][0]}でした。` : ''), ksOf(bad));
    }
    for (const s of tris) if (s.k >= 27 && s.k <= 30 && !winds.includes(s.k)) add('wind', `${kindName(s.k)}は、場風（${kindName(winds[0])}）でも自風（${kindName(winds[1])}）でもないので、3枚そろえても役になりません。`, ksOf(s), '役牌');
    const dr = tris.filter(s => s.k >= 31).map(s => s.k);
    if (dr.length === 2) {
      const rest = [31, 32, 33].find(k => !dr.includes(k));
      if (pair === rest) add('daisangen', `${kindName(rest)}が2枚だけです。3枚そろっていたら、役満の大三元でした。`, [rest, rest]);
      else add('shousangen', `${dr.map(kindName).join('と')}は3枚そろっていますが、雀頭が${kindName(rest)}ではありません。`, [pair, pair]);
    }
    // 平和
    const pairYaku = pair >= 31 || winds.includes(pair);
    if (runs.length === 4) {
      if (menzen && pairYaku) add('pinfu', `雀頭の${kindName(pair)}が役牌だからです。平和の雀頭は、役牌以外と決まっています。`, [pair, pair]);
      else if (menzen && WAIT[res.wait]) add('pinfu', `${WAIT[res.wait]}だったからです。平和は、両面待ちであがった時だけつきます。`, [w.win >> 2]);
      else if (!menzen && !pairYaku && res.wait === 'ryanmen') add('pinfu', '鳴いているからです。平和は、鳴かずに作った時だけつきます。', []);
    }
    if (!menzen) {
      const twin = runs.find((s, i) => runs.findIndex(x => x.k === s.k) < i);
      if (twin) add('iipeiko', '同じ順子が2組ありますが、鳴いているのでつきません。', ksOf(twin).concat(ksOf(twin)));
    }
  }
  const yao = blocks.filter(b => b.some(isYao));
  if (yao.length === 1) { const k = yao[0].find(isYao); add('tanyao', `${kindName(k)}が入っているからです。タンヤオは、2〜8の牌だけで作る役です。`, yao[0]); }
  if (tris.length === 3 && runs.length === 1) add('toitoi', 'この組だけが順子（続き番号）だからです。対々和は、4組とも同じ牌でそろえます。', ksOf(runs[0]));
  const by = [0, 1, 2].map(s => blocks.filter(b => b[0] < 27 && suitOf(b[0]) === s)), used = [0, 1, 2].filter(s => by[s].length), hon = blocks.some(b => b[0] >= 27);
  if (used.length === 2) {
    const odd = used.find(s => by[s].length === 1), main = used.find(s => s !== odd);
    if (odd !== undefined && by[main].length > 1) add(hon ? 'honitsu' : 'chinitsu', `ほかは${SUIT[main]}${hon ? 'と字牌' : ''}だけですが、この組が${SUIT[odd]}だからです。`, by[odd][0]);
  }
  if (std) {
    const has = (s, n) => runs.some(r => r.k === s * 9 + n);
    look: for (let n = 0; n < 7; n++) for (let s = 0; s < 3; s++) {
      const [a, b] = [0, 1, 2].filter(x => x !== s), off = [n - 1, n + 1].find(m => m >= 0 && m < 7 && has(s, m));
      if (has(a, n) && has(b, n) && !has(s, n) && off !== undefined) { add('sanshoku', `${SUIT[a]}と${SUIT[b]}は${nums(n)}ですが、${SUIT[s]}が${nums(off)}で、1つずれています。`, ksOf({ run: true, k: s * 9 + off })); break look; }
    }
    for (let s = 0; s < 3; s++) {
      const miss = [0, 3, 6].filter(n => !has(s, n));
      if (miss.length === 1 && runs.filter(r => suitOf(r.k) === s).length === 3) add('ittsu', `${SUIT[s]}の${[0, 3, 6].filter(n => n !== miss[0]).map(nums).join('と')}はありますが、${nums(miss[0])}がありません。`, [0, 3, 6].filter(n => n !== miss[0]).flatMap(n => ksOf({ run: true, k: s * 9 + n })));
    }
    const mid = blocks.filter(b => !b.some(isYao));
    if (mid.length === 1 && runs.some(r => ksOf(r).some(isYao))) add(hon ? 'chanta' : 'junchan', `この組にだけ、${hon ? '1・9・字牌' : '1か9'}が入っていないからです。`, mid[0]);
    const pairWhy = pair >= 31 ? '' : pair === winds[0] ? '場風の' : '自風の';
    if ((pair >= 31 || winds.includes(pair)) && !out.some(x => x.ks[0] === pair)) add('yakupair', `${pairWhy}${kindName(pair)}は2枚だけです。役牌は、3枚そろうと役になります。`, [pair, pair], '役牌');
  }
  return out.slice(0, max);
}
if (typeof module !== 'undefined' && module.exports) module.exports = { nearMiss }; else E.nearMiss = nearMiss;
})(this);
