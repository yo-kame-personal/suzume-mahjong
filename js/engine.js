/* 牌・向聴数・役・符・点数の計算（画面に依存しない）
   牌ID: 0..135 / 種類 kind = id>>2
   kind: 0-8 萬子, 9-17 筒子, 18-26 索子, 27-30 東南西北, 31 白, 32 發, 33 中 */
(function (root) {
'use strict';
const kindOf = id => id >> 2;
const isHonor = k => k >= 27;
const isYao = k => k >= 27 || k % 9 === 0 || k % 9 === 8;
const RED = new Set([16, 52, 88]);
const KANJI = '一二三四五六七八九';
const HONOR = ['東', '南', '西', '北', '白', '發', '中'];
const kindName = k => k >= 27 ? HONOR[k - 27] : KANJI[k % 9] + '萬筒索'[k / 9 | 0];
const doraOf = k => k >= 31 ? 31 + (k - 31 + 1) % 3 : k >= 27 ? 27 + (k - 27 + 1) % 4 : (k / 9 | 0) * 9 + (k % 9 + 1) % 9;
const countsOf = ids => { const c = new Array(34).fill(0); for (const t of ids) c[t >> 2]++; return c; };

/* ---------- 向聴数 ---------- */
// 1つの色について [雀頭の有無][面子数] ごとの最大ターツ数を求めて覚えておく
const memo = [new Map(), new Map(), new Map(), new Map()];
function suitInfo(c, from, len, mode) { // mode: 0 数牌, 1 字牌, 2 数牌・順子だけ, 3 字牌・雀頭だけ
  let key = 0;
  for (let i = 0; i < len; i++) key = key * 5 + c[from + i];
  const m = memo[mode], hit = m.get(key);
  if (hit) return hit;
  const a = c.slice(from, from + len), best = new Int8Array(10).fill(-1);
  const runs = mode === 0 || mode === 2, same = mode < 2;
  (function rec(i, ms, t, p) {
    while (i < len && !a[i]) i++;
    if (i >= len) { const x = p * 5 + Math.min(ms, 4); if (t > best[x]) best[x] = t; return; }
    if (same && a[i] >= 3) { a[i] -= 3; rec(i, ms + 1, t, p); a[i] += 3; }
    if (runs && i < len - 2 && a[i + 1] && a[i + 2]) { a[i]--; a[i + 1]--; a[i + 2]--; rec(i, ms + 1, t, p); a[i]++; a[i + 1]++; a[i + 2]++; }
    if (a[i] >= 2) {
      a[i] -= 2;
      if (!p) rec(i, ms, t, 1);
      if (same) rec(i, ms, t + 1, p);
      a[i] += 2;
    }
    if (runs && i < len - 1 && a[i + 1]) { a[i]--; a[i + 1]--; rec(i, ms, t + 1, p); a[i]++; a[i + 1]++; }
    if (runs && i < len - 2 && a[i + 2]) { a[i]--; a[i + 2]--; rec(i, ms, t + 1, p); a[i]++; a[i + 2]++; }
    a[i]--; rec(i, ms, t, p); a[i]++;
  })(0, 0, 0, 0);
  m.set(key, best);
  return best;
}
// 4面子1雀頭の形だけを見た向聴数。open は鳴いた面子の数
function shantenStd(c, open = 0, runsOnly = false) {
  const need = 4 - open;
  let f = new Int8Array(10).fill(-1); f[0] = 0;
  for (let s = 0; s < 4; s++) {
    const b = s < 3 ? suitInfo(c, s * 9, 9, runsOnly ? 2 : 0) : suitInfo(c, 27, 7, runsOnly ? 3 : 1);
    const g = new Int8Array(10).fill(-1);
    for (let i = 0; i < 10; i++) if (f[i] >= 0) for (let j = 0; j < 10; j++) if (b[j] >= 0) {
      const p = (i / 5 | 0) + (j / 5 | 0), m = i % 5 + j % 5;
      if (p > 1 || m > need) continue;
      const v = f[i] + b[j], x = p * 5 + m;
      if (v > g[x]) g[x] = v;
    }
    f = g;
  }
  let best = 8;
  for (let i = 0; i < 10; i++) if (f[i] >= 0) {
    const p = i / 5 | 0, m = i % 5;
    best = Math.min(best, 2 * (need - m) - Math.min(f[i], need - m) - p);
  }
  return best;
}
function shantenChiitoi(c) { let p = 0, k = 0; for (const n of c) { if (n) k++; if (n >= 2) p++; } return 6 - p + Math.max(0, 7 - k); }
function shantenKokushi(c) { let k = 0, p = 0; for (let i = 0; i < 34; i++) if (isYao(i) && c[i]) { k++; if (c[i] >= 2) p = 1; } return 13 - k - p; }
function shanten(c, open = 0) {
  const s = shantenStd(c, open);
  return open ? s : Math.min(s, shantenChiitoi(c), shantenKokushi(c));
}
// 13枚相当の手の待ち。own は鳴いた面子も含む自分の枚数（4枚使い切りの牌は待ちに数えない）
function waits(c, open = 0, own = c) {
  if (shanten(c, open) !== 0) return [];
  const r = [];
  for (let k = 0; k < 34; k++) if (own[k] < 4) { c[k]++; if (shanten(c, open) === -1) r.push(k); c[k]--; }
  return r;
}
// 受け入れ（引くと向聴数が進む牌）
function ukeire(c, open, seen, fn = shanten) {
  const s = fn(c, open), list = []; let total = 0;
  for (let k = 0; k < 34; k++) {
    const left = 4 - seen[k];
    if (left <= 0 || c[k] >= 4) continue;
    c[k]++; const ok = fn(c, open) < s; c[k]--;
    if (ok) { list.push({ k, n: left }); total += left; }
  }
  return { shanten: s, list, total };
}

/* ---------- 和了形の分解 ---------- */
function decompose(c, need) {
  const out = [];
  for (let h = 0; h < 34; h++) if (c[h] >= 2) {
    c[h] -= 2;
    (function rec(i, acc) {
      while (i < 34 && !c[i]) i++;
      if (i === 34) { if (acc.length === need) out.push({ pair: h, sets: acc.slice() }); return; }
      if (acc.length === need) return;
      if (c[i] >= 3) { c[i] -= 3; acc.push({ run: false, k: i }); rec(i, acc); acc.pop(); c[i] += 3; }
      if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; acc.push({ run: true, k: i }); rec(i, acc); acc.pop(); c[i]++; c[i + 1]++; c[i + 2]++; }
    })(0, []);
    c[h] += 2;
  }
  return out;
}

/* ---------- 役の一覧: [id, 名前, 門前の翻, 鳴きの翻(0=不可)]  13=役満 ---------- */
const YAKU = {
  riichi: ['リーチ', 1, 0], ippatsu: ['一発', 1, 0], tsumo: ['門前清自摸和', 1, 0], pinfu: ['平和', 1, 0], tanyao: ['タンヤオ', 1, 1],
  iipeiko: ['一盃口', 1, 0], haku: ['役牌 白', 1, 1], hatsu: ['役牌 發', 1, 1], chun: ['役牌 中', 1, 1], seat: ['役牌 自風', 1, 1], round: ['役牌 場風', 1, 1],
  haitei: ['海底摸月', 1, 1], houtei: ['河底撈魚', 1, 1], rinshan: ['嶺上開花', 1, 1], chankan: ['槍槓', 1, 1],
  wriichi: ['ダブルリーチ', 2, 0], sanshoku: ['三色同順', 2, 1], ittsu: ['一気通貫', 2, 1], chanta: ['混全帯么九', 2, 1], chiitoi: ['七対子', 2, 0],
  toitoi: ['対々和', 2, 2], sanankou: ['三暗刻', 2, 2], sankantsu: ['三槓子', 2, 2], sandoukou: ['三色同刻', 2, 2], honroutou: ['混老頭', 2, 2], shousangen: ['小三元', 2, 2],
  honitsu: ['混一色', 3, 2], junchan: ['純全帯么九', 3, 2], ryanpeiko: ['二盃口', 3, 0], chinitsu: ['清一色', 6, 5],
  kokushi: ['国士無双', 13, 0], suuankou: ['四暗刻', 13, 0], daisangen: ['大三元', 13, 13], shousuushi: ['小四喜', 13, 13], daisuushi: ['大四喜', 13, 13],
  tsuuiisou: ['字一色', 13, 13], ryuuiisou: ['緑一色', 13, 13], chinroutou: ['清老頭', 13, 13], suukantsu: ['四槓子', 13, 13], chuuren: ['九蓮宝燈', 13, 0],
  tenhou: ['天和', 13, 0], chiihou: ['地和', 13, 0],
};
const GREEN = new Set([19, 20, 21, 23, 25, 32]);
const up100 = x => Math.ceil(x / 100) * 100;

function basePoints(han, fu, yakuman = 0) {
  if (yakuman) return { base: 8000 * yakuman, limit: yakuman > 1 ? yakuman + '倍役満' : '役満' };
  if (han >= 13) return { base: 8000, limit: '数え役満' };
  if (han >= 11) return { base: 6000, limit: '三倍満' };
  if (han >= 8) return { base: 4000, limit: '倍満' };
  if (han >= 6) return { base: 3000, limit: '跳満' };
  const b = fu * 2 ** (han + 2);
  if (han >= 5 || b >= 2000) return { base: 2000, limit: '満貫' };
  return { base: b, limit: '' };
}
function payment(base, dealer, tsumo) {
  if (!tsumo) { const v = up100(base * (dealer ? 6 : 4)); return { ron: v, total: v }; }
  if (dealer) { const v = up100(base * 2); return { all: v, total: v * 3 }; }
  const d = up100(base * 2), c = up100(base); return { fromDealer: d, fromChild: c, total: d + 2 * c };
}
const payText = p => p.ron ? p.ron + '点' : p.all ? p.all + '点オール' : p.fromChild + '・' + p.fromDealer + '点';

/* 和了の評価。w = { hand:[和了牌を含む手の中の牌ID], melds:[{type,tiles}], win, tsumo, seat, round,
   riichi:0|1|2, ippatsu, last, rinshan, chankan, first, dora:[表示牌kind], ura:[], aka } */
function evaluate(w) {
  const melds = w.melds || [], c = countsOf(w.hand), wk = w.win >> 2, seat = w.seat, round = w.round, dealer = seat === 0;
  const menzen = melds.every(m => m.type === 'ankan'), open = melds.length;
  if (shanten(c, open) !== -1) return null;
  const all = c.slice(); for (const m of melds) for (const t of m.tiles) all[t >> 2]++;
  const kinds = []; for (let k = 0; k < 34; k++) if (all[k]) kinds.push(k);
  const suits = new Set(kinds.filter(k => k < 27).map(k => k / 9 | 0)), hon = kinds.some(isHonor);
  const situ = [];
  if (w.riichi === 2) situ.push('wriichi'); else if (w.riichi) situ.push('riichi');
  if (w.riichi && w.ippatsu) situ.push('ippatsu');
  if (menzen && w.tsumo) situ.push('tsumo');
  if (w.rinshan) situ.push('rinshan'); else if (w.last) situ.push(w.tsumo ? 'haitei' : 'houtei');
  if (w.chankan) situ.push('chankan');
  const ym0 = w.first && w.tsumo && !open ? [dealer ? 'tenhou' : 'chiihou'] : [];
  const flat = []; // 形によらない役
  if (kinds.every(k => !isYao(k))) flat.push('tanyao');
  if (suits.size === 1) flat.push(hon ? 'honitsu' : 'chinitsu');
  if (kinds.every(isYao)) flat.push('honroutou');
  const ymFlat = ym0.slice();
  if (!suits.size) ymFlat.push('tsuuiisou');
  if (kinds.every(k => GREEN.has(k))) ymFlat.push('ryuuiisou');
  if (!hon && kinds.every(isYao)) ymFlat.push('chinroutou');

  const ids = w.hand.concat(...melds.map(m => m.tiles));
  let dora = 0, ura = 0, aka = 0;
  for (const i of w.dora || []) dora += all[doraOf(i)];
  if (w.riichi) for (const i of w.ura || []) ura += all[doraOf(i)];
  if (w.aka) for (const t of ids) if (RED.has(t)) aka++;

  let best = null;
  const offer = (yk, ym, fu, fuItems, shape) => {
    let list, han, r;
    if (ym.length) { list = ym.map(id => ({ id, name: YAKU[id][0], han: 13 })); han = 13 * ym.length; r = basePoints(han, fu, ym.length); }
    else {
      if (!yk.length) return;
      list = yk.map(id => ({ id, name: YAKU[id][0], han: menzen ? YAKU[id][1] : YAKU[id][2] }));
      if (dora) list.push({ id: 'dora', name: 'ドラ', han: dora });
      if (aka) list.push({ id: 'aka', name: '赤ドラ', han: aka });
      if (ura) list.push({ id: 'ura', name: '裏ドラ', han: ura });
      han = list.reduce((s, y) => s + y.han, 0); r = basePoints(han, fu);
    }
    const pay = payment(r.base, dealer, w.tsumo);
    const res = { yaku: list, han, fu, fuItems, yakuman: ym.length, base: r.base, limit: r.limit, pay, dealer, tsumo: !!w.tsumo, menzen, shape };
    if (!best || pay.total > best.pay.total || (pay.total === best.pay.total && (han > best.han || (han === best.han && fu > best.fu)))) best = res;
  };

  if (!open && shantenKokushi(c) === -1) offer([], ['kokushi'].concat(ym0), 30, [], 'kokushi');
  if (!open && shantenChiitoi(c) === -1) offer(situ.concat(flat, 'chiitoi'), ymFlat, 25, [{ label: '七対子はいつでも25符', fu: 25 }], 'chiitoi');

  const fixed = melds.map(m => ({ run: m.type === 'chi', k: Math.min(...m.tiles.map(kindOf)), open: m.type !== 'ankan', kan: /kan/.test(m.type) }));
  for (const d of decompose(c, 4 - open)) {
    const spots = [];
    if (d.pair === wk) spots.push(-1);
    const seenSpot = new Set();
    d.sets.forEach((s, i) => { const key = s.run + ':' + s.k; if (seenSpot.has(key)) return; if (s.run ? wk >= s.k && wk <= s.k + 2 && wk < 27 : s.k === wk) { seenSpot.add(key); spots.push(i); } });
    for (const sp of spots) {
      const sets = d.sets.map((s, i) => ({ run: s.run, k: s.k, open: false, kan: false, ronned: i === sp && !w.tsumo && !s.run })).concat(fixed);
      let wait = 'tanki';
      if (sp >= 0) { const s = d.sets[sp]; if (!s.run) wait = 'shanpon'; else { const o = wk - s.k, n = s.k % 9; wait = o === 1 ? 'kanchan' : (n === 0 && o === 2) || (n === 6 && o === 0) ? 'penchan' : 'ryanmen'; } }
      const runs = sets.filter(s => s.run), tris = sets.filter(s => !s.run), con = tris.filter(s => !s.open && !s.ronned).length;
      const pairFu = (d.pair >= 31 ? 2 : 0) + (d.pair === 27 + seat ? 2 : 0) + (d.pair === 27 + round ? 2 : 0);
      const pinfu = menzen && runs.length === 4 && wait === 'ryanmen' && !pairFu;
      // 役
      const yk = situ.concat(flat), ym = ymFlat.slice(), has = k => tris.some(s => s.k === k);
      if (pinfu) yk.push('pinfu');
      if (menzen) {
        const cnt = {}; for (const s of runs) cnt[s.k] = (cnt[s.k] || 0) + 1;
        const pp = Object.values(cnt).reduce((s, n) => s + (n >> 1), 0);
        if (pp === 2) yk.push('ryanpeiko'); else if (pp === 1) yk.push('iipeiko');
      }
      if (has(31)) yk.push('haku'); if (has(32)) yk.push('hatsu'); if (has(33)) yk.push('chun');
      if (has(27 + seat)) yk.push('seat'); if (has(27 + round)) yk.push('round');
      for (let n = 0; n < 9; n++) {
        if ([0, 9, 18].every(o => runs.some(s => s.k === n + o))) yk.push('sanshoku');
        if ([0, 9, 18].every(o => has(n + o))) yk.push('sandoukou');
      }
      for (const o of [0, 9, 18]) if ([0, 3, 6].every(n => runs.some(s => s.k === o + n))) yk.push('ittsu');
      if (runs.length && isYao(d.pair) && sets.every(s => s.run ? s.k % 9 === 0 || s.k % 9 === 6 : isYao(s.k))) yk.push(hon ? 'chanta' : 'junchan');
      if (tris.length === 4) yk.push('toitoi');
      if (con === 3) yk.push('sanankou');
      const kans = sets.filter(s => s.kan).length; if (kans === 3) yk.push('sankantsu');
      const dr = [31, 32, 33].filter(has).length, wd = [27, 28, 29, 30].filter(has).length;
      if (dr === 2 && d.pair >= 31) yk.push('shousangen');
      if (dr === 3) ym.push('daisangen');
      if (wd === 4) ym.push('daisuushi'); else if (wd === 3 && d.pair >= 27 && d.pair <= 30) ym.push('shousuushi');
      if (con === 4) ym.push('suuankou'); if (kans === 4) ym.push('suukantsu');
      if (!open && suits.size === 1 && !hon) { const o = kinds[0] - kinds[0] % 9; if ([3, 1, 1, 1, 1, 1, 1, 1, 3].every((n, i) => c[o + i] >= n)) ym.push('chuuren'); }
      // 符
      const it = [{ label: '基本の符（副底）', fu: 20 }]; let fu;
      if (menzen && !w.tsumo) it.push({ label: '門前でロン', fu: 10 });
      if (w.tsumo && !pinfu) it.push({ label: 'ツモあがり', fu: 2 });
      for (const s of tris) {
        const closed = !s.open && !s.ronned, y = isYao(s.k), f = (s.kan ? 8 : 2) * (closed ? 2 : 1) * (y ? 2 : 1);
        it.push({ label: (y ? '1・9・字牌の' : '2〜8の') + (s.kan ? (closed ? '暗槓' : '明槓') : (closed ? '暗刻' : '明刻')) + (s.ronned ? '（ロンで完成は明刻あつかい）' : ''), fu: f, k: s.k, n: s.kan ? 4 : 3 });
      }
      if (pairFu) it.push({ label: pairFu === 4 ? '雀頭が場風かつ自風' : '雀頭が役牌', fu: pairFu, k: d.pair, n: 2 });
      if (wait !== 'ryanmen' && wait !== 'shanpon') it.push({ label: { tanki: '単騎待ち', kanchan: '嵌張（真ん中）待ち', penchan: '辺張（はし）待ち' }[wait], fu: 2, k: wk, n: 1 });
      const raw = it.reduce((s, x) => s + x.fu, 0);
      if (raw === 20 && !w.tsumo) { it.push({ label: '鳴いた平和形は30符に固定', fu: 10 }); fu = 30; }
      else fu = Math.ceil(raw / 10) * 10;
      offer(yk, ym, fu, it, 'std');
      if (best && best.shape === 'std' && best.fuItems === it) { best.wait = wait; best.sets = sets; best.pair = d.pair; }
    }
  }
  return best;
}

/* ---------- 乱数（局の再現・待ったに使う） ---------- */
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

const E = { kindOf, isHonor, isYao, RED, HONOR, kindName, doraOf, countsOf, shantenStd, shantenChiitoi, shantenKokushi, shanten, waits, ukeire, decompose, YAKU, basePoints, payment, payText, evaluate, rng, shuffle };
if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.E = E;
})(this);
