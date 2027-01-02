/* 対局の進行、CPUの判断、コーチの分析（画面に依存しない）
   playHand は generator。{ev} は画面演出用、{req} は判断の依頼。
   判断を順に記録しておけば、同じ局を何度でも再現できる（中断・待った） */
(function (root) {
'use strict';
const E = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.E;
const { shanten, shantenStd, shantenChiitoi, countsOf, isYao, waits, ukeire, evaluate, doraOf, RED } = E;
const WIND = ['東', '南', '西', '北'];

/* ---------- 局の準備 ---------- */
function newGame(opt) { // opt: { len: 1|4|8, aka: bool }
  return { opt, scores: [25000, 25000, 25000, 25000], first: Math.random() * 4 | 0, round: 0, honba: 0, sticks: 0, seed: Math.random() * 2 ** 32 >>> 0, over: false };
}
// 練習の1局。牌の並びを決めうちにして、あなたの親番から始める
const newGuide = seed => ({ ...newGame({ len: 1, aka: false }), first: 0, seed });
const dealerOf = G => (G.first + G.round) % 4;
const seatOf = (G, p) => (p - dealerOf(G) + 4) % 4;
const roundWind = G => G.round >> 2;
const roundName = G => WIND[roundWind(G)] + (G.round % 4 + 1) + '局' + (G.honba ? ' ' + G.honba + '本場' : '');

function setup(G) {
  const wall = E.shuffle(Array.from({ length: 136 }, (_, i) => i), E.rng(G.seed));
  const H = { wall, ptr: 0, kans: 0, turn: dealerOf(G), drawn: -1, calls: 0, pl: [0, 1, 2, 3].map(() => ({ hand: [], melds: [], pond: [], riichi: 0, ippatsu: false, tempF: false, safe: [] })) };
  for (let i = 0; i < 52; i++) H.pl[(dealerOf(G) + i) % 4].hand.push(wall[H.ptr++]);
  for (const p of H.pl) p.hand.sort((a, b) => a - b);
  G.h = H; return H;
}
const remaining = H => 122 - H.ptr - H.kans;
const doraInd = H => Array.from({ length: H.kans + 1 }, (_, i) => H.wall[130 - 2 * i] >> 2);
const uraInd = H => Array.from({ length: H.kans + 1 }, (_, i) => H.wall[131 - 2 * i] >> 2);
const isMenzen = P => P.melds.every(m => m.type === 'ankan');
function ownCounts(P) { const c = countsOf(P.hand); for (const m of P.melds) for (const t of m.tiles) c[t >> 2]++; return c; }
const waitsOf = P => waits(countsOf(P.hand), P.melds.length, ownCounts(P)); // 13枚の時に使う
function isFuriten(P, w = waitsOf(P)) { return P.tempF || w.some(k => P.pond.some(d => d.t >> 2 === k)); }

function winInput(G, p, tile, tsumo, extra = {}) {
  const H = G.h, P = H.pl[p];
  return Object.assign({
    hand: tsumo ? P.hand.slice() : P.hand.concat(tile), melds: P.melds, win: tile, tsumo, seat: seatOf(G, p), round: roundWind(G),
    riichi: P.riichi, ippatsu: P.ippatsu, last: remaining(H) === 0, first: tsumo && !H.calls && !P.pond.length,
    dora: doraInd(H), ura: uraInd(H), aka: G.opt.aka,
  }, extra);
}

function turnOptions(G, p, called) {
  const H = G.h, P = H.pl[p], o = { tsumo: false, riichi: [], ankan: [], kakan: [], kyuushu: false, ban: called ? called.ban : [] };
  if (called) return o;
  const c = countsOf(P.hand), left = remaining(H), dk = H.drawn >> 2;
  o.tsumo = !!evaluate(winInput(G, p, H.drawn, true, { rinshan: H.rinshan }));
  if (!P.riichi && isMenzen(P) && G.scores[p] >= 1000 && left >= 4) {
    for (const k of new Set(P.hand.map(t => t >> 2))) { c[k]--; const own = ownCounts(P); own[k]--; if (waits(c, P.melds.length, own).length) o.riichi.push(k); c[k]++; }
  }
  if (left > 0 && H.kans < 4) {
    for (let k = 0; k < 34; k++) if (c[k] === 4) {
      if (P.riichi) { // リーチ後は待ちが変わらない暗槓だけ
        if (k !== dk) continue;
        const b = c.slice(); b[k] = 3; const w0 = waits(b, P.melds.length).join(); b[k] = 0; const w1 = waits(b, P.melds.length + 1).join();
        if (w0 !== w1) continue;
      }
      o.ankan.push(k);
    }
    if (!P.riichi) for (const m of P.melds) if (m.type === 'pon' && c[m.tiles[0] >> 2]) o.kakan.push(m.tiles[0] >> 2);
  }
  if (!H.calls && !P.pond.length && c.filter((n, k) => n && isYao(k)).length >= 9) o.kyuushu = true;
  return o;
}
function callOptions(G, q, from, tile) {
  const H = G.h, P = H.pl[q], k = tile >> 2, o = { pon: [], chi: [], kan: null };
  if (P.riichi || remaining(H) <= 0) return null;
  const mine = P.hand.filter(t => t >> 2 === k), canDiscard = (ids, ban) => P.hand.some(t => !ids.includes(t) && !ban.includes(t >> 2));
  const red = a => a.some(t => G.opt.aka && RED.has(t));
  if (mine.length >= 2) {
    const srt = mine.slice().sort((a, b) => red([b]) - red([a]));
    if (canDiscard(srt.slice(0, 2), [k])) o.pon.push({ use: srt.slice(0, 2), ban: [k] });
  }
  if (mine.length === 3 && H.kans < 4) o.kan = { use: mine };
  if (q === (from + 1) % 4 && k < 27) {
    const n = k % 9;
    for (const [a, b] of [[-2, -1], [-1, 1], [1, 2]]) {
      if (n + a < 0 || n + b > 8) continue;
      const pickT = x => { const l = P.hand.filter(t => t >> 2 === x); return l.length ? l.sort((s, t) => red([t]) - red([s]))[0] : -1; };
      const x = pickT(k + a), y = pickT(k + b); if (x < 0 || y < 0) continue;
      const ban = [k]; if (a === 1 && n + 3 <= 8) ban.push(k + 3); if (b === -1 && n - 3 >= 0) ban.push(k - 3); // 喰い替え
      if (canDiscard([x, y], ban)) o.chi.push({ use: [x, y], ban });
    }
  }
  return o.pon.length || o.chi.length || o.kan ? o : null;
}

/* ---------- 1局の流れ ---------- */
function* playHand(G) {
  const H = G.h || setup(G), log = (ev, o) => Object.assign({ ev }, o);
  yield log('deal');
  let p = H.turn, mode = 'draw', called = null;
  const breakIppatsu = () => { for (const P of H.pl) P.ippatsu = false; };
  function* askRon(tile, from, extra) {
    const rons = [], pass = [];
    for (let i = 1; i < 4; i++) {
      const q = (from + i) % 4, Q = H.pl[q], w = waitsOf(Q);
      if (!w.includes(tile >> 2)) continue;
      if (!isFuriten(Q, w) && evaluate(winInput(G, q, tile, false, extra))) {
        const a = yield { req: 'react', p: q, tile, from, opts: { ron: true, extra } };
        if (a.a === 'ron') { rons.push(q); continue; }
      }
      pass.push(q);
    }
    if (!rons.length) for (const q of pass) H.pl[q].tempF = true;
    return rons;
  }
  while (true) {
    const P = H.pl[p]; H.turn = p;
    if (mode !== 'call') {
      if (mode === 'draw' && remaining(H) <= 0) return yield* finishDraw(G);
      const t = mode === 'rinshan' ? H.wall[135 - (H.kans - 1)] : H.wall[H.ptr++];
      H.rinshan = mode === 'rinshan'; P.hand.push(t); H.drawn = t;
      if (!P.riichi) P.tempF = false;
      yield log('draw', { p, t });
    } else H.drawn = -1;
    const opts = turnOptions(G, p, called); called = null;
    const a = yield { req: 'turn', p, opts };
    if (a.a === 'tsumo') return yield* finishWin(G, [p], -1, H.drawn, { rinshan: H.rinshan });
    if (a.a === 'kyuushu') { const r = { type: 'abort', name: '九種九牌', p, delta: [0, 0, 0, 0], renchan: true }; yield log('end', { r }); return r; }
    if (a.a === 'ankan' || a.a === 'kakan') {
      const tiles = P.hand.filter(t => t >> 2 === a.k); P.hand = P.hand.filter(t => t >> 2 !== a.k).sort((x, y) => x - y);
      if (a.a === 'ankan') P.melds.push({ type: 'ankan', tiles });
      else {
        const m = P.melds.find(m => m.type === 'pon' && m.tiles[0] >> 2 === a.k); m.type = 'kakan'; m.tiles.push(tiles[0]);
        yield log('call', { p, type: 'kan' });
        const rons = yield* askRon(tiles[0], p, { chankan: true, last: false });
        if (rons.length) { m.type = 'pon'; m.tiles.pop(); return yield* finishWin(G, rons, p, tiles[0], { chankan: true, last: false }); }
      }
      H.kans++; H.calls++; breakIppatsu(); H.drawn = -1;
      yield log(a.a === 'ankan' ? 'call' : 'dora', { p, type: 'kan' });
      mode = 'rinshan'; continue;
    }
    // 打牌
    const t = a.t, declare = !!a.riichi;
    const tg = t === H.drawn; P.hand.splice(P.hand.indexOf(t), 1); P.hand.sort((x, y) => x - y);
    P.ippatsu = false;
    if (declare) P.riichi = !H.calls && !P.pond.length ? 2 : 1;
    P.pond.push({ t, r: declare, tg }); H.drawn = -1; H.rinshan = false;
    for (const Q of H.pl) if (Q.riichi) Q.safe.push(t >> 2);
    yield log(declare ? 'riichi' : 'discard', { p, t });
    const rons = yield* askRon(t, p, {});
    if (rons.length) return yield* finishWin(G, rons, p, t, {});
    if (declare) { G.scores[p] -= 1000; G.sticks++; P.ippatsu = true; yield log('stick', { p }); }
    const wants = [];
    for (let i = 1; i < 4; i++) {
      const q = (p + i) % 4, o = callOptions(G, q, p, t); if (!o) continue;
      const x = yield { req: 'react', p: q, tile: t, from: p, opts: o };
      if (x.a !== 'pass') wants.push({ q, x });
    }
    const got = wants.find(w => w.x.a !== 'chi') || wants[0];
    if (!got) { p = (p + 1) % 4; mode = 'draw'; continue; }
    const { q, x } = got, Q = H.pl[q];
    P.pond[P.pond.length - 1].called = true; H.calls++; breakIppatsu();
    Q.hand = Q.hand.filter(i => !x.use.includes(i));
    Q.melds.push({ type: x.a === 'kan' ? 'minkan' : x.a, tiles: x.use.concat(t), from: p, got: t });
    p = q;
    if (x.a === 'kan') { H.kans++; mode = 'rinshan'; } else { mode = 'call'; called = { ban: x.ban }; }
    H.turn = p; yield log('call', { p, type: x.a });
  }
}
function* finishWin(G, ps, from, tile, extra) {
  const H = G.h, wins = [], delta = [0, 0, 0, 0], d = dealerOf(G);
  ps.forEach((p, i) => {
    const input = winInput(G, p, tile, from < 0, extra), res = evaluate(input), hb = i ? 0 : G.honba, dl = [0, 0, 0, 0];
    if (from >= 0) { const v = res.pay.ron + 300 * hb; dl[from] -= v; dl[p] += v; }
    else for (let q = 0; q < 4; q++) if (q !== p) { const v = (res.pay.all || (q === d ? res.pay.fromDealer : res.pay.fromChild)) + 100 * hb; dl[q] -= v; dl[p] += v; }
    const st = i ? 0 : G.sticks * 1000; dl[p] += st;
    dl.forEach((v, q) => delta[q] += v);
    wins.push({ p, input: JSON.parse(JSON.stringify(input)), res, honba: hb, sticks: st, delta: dl });
  });
  const r = { type: 'win', wins, from, tile, delta, renchan: ps.includes(d) };
  yield { ev: 'end', r }; return r;
}
function* finishDraw(G) {
  const H = G.h, ten = H.pl.map(P => waitsOf(P)), n = ten.filter(w => w.length).length, delta = [0, 0, 0, 0];
  if (n > 0 && n < 4) ten.forEach((w, p) => delta[p] = w.length ? 3000 / n : -3000 / (4 - n));
  const r = { type: 'draw', waits: ten, delta, renchan: ten[dealerOf(G)].length > 0 };
  yield { ev: 'end', r }; return r;
}
// 結果を反映して次の局へ
function advance(G, r) {
  const d = dealerOf(G);
  r.delta.forEach((v, p) => G.scores[p] += v);
  if (r.type === 'win') G.sticks = 0;
  const top = G.scores.every((s, p) => p === d || G.scores[d] > s), last = G.round >= G.opt.len - 1;
  let over = G.scores.some(s => s < 0);
  if (G.opt.len === 1 && r.type !== 'abort') over = true;
  if (r.renchan) { G.honba++; if (last && top && r.type !== 'abort') over = true; }
  else { G.honba = r.type === 'win' ? 0 : G.honba + 1; if (last) over = true; else G.round++; }
  G.h = null; G.seed = (G.seed * 1664525 + 1013904223) >>> 0; G.over = over;
  if (over && G.sticks) { const o = ranking(G)[0]; G.scores[o] += G.sticks * 1000; G.sticks = 0; }
  return G;
}
const ranking = G => [0, 1, 2, 3].sort((a, b) => G.scores[b] - G.scores[a] || seatStart(G, a) - seatStart(G, b));
const seatStart = (G, p) => (p - G.first + 4) % 4;

/* ---------- 見えている牌・危険度 ---------- */
function seenBy(G, p) {
  const H = G.h, s = countsOf(H.pl[p].hand);
  for (const k of doraInd(H)) s[k]++;
  for (const P of H.pl) { for (const m of P.melds) for (const t of m.tiles) s[t >> 2]++; for (const d of P.pond) if (!d.called) s[d.t >> 2]++; }
  return s;
}
// 0=絶対安全(現物) … 10=とても危険
function danger(k, Q, seen) {
  const safe = new Set(Q.safe.concat(Q.pond.map(d => d.t >> 2)));
  if (safe.has(k)) return 0;
  if (k >= 27) return seen[k] >= 4 ? 0 : seen[k] === 3 ? 1 : seen[k] === 2 ? 3 : 5;
  const n = k % 9, lo = n >= 3 && safe.has(k - 3), hi = n <= 5 && safe.has(k + 3);
  if (n <= 2) return hi ? 2 + n / 2 : [5, 7, 8][n];
  if (n >= 6) return lo ? 2 + (8 - n) / 2 : [5, 7, 8][8 - n];
  return lo && hi ? 3 : lo || hi ? 8 : 10;
}
function dangerWord(v) { return v === 0 ? '安全' : v <= 3 ? 'ほぼ安全' : v <= 5 ? 'やや危険' : '危険'; }

/* ---------- 役までの距離 ---------- */
function toitoiDist(c, open) {
  let m = 0, p = 0; for (const n of c) { if (n >= 3) m++; else if (n === 2) p++; }
  m = Math.min(m, 4 - open); return 2 * (4 - open - m) - Math.min(p, 5 - open - m);
}
const filt = (c, ok) => c.map((n, k) => ok(k) ? n : 0);
// 各役について fn(手の中の枚数)=あと何枚でテンパイか（0=テンパイ, -1=完成）
function routes(melds, seat, round) {
  const open = melds.length, mk = melds.flatMap(m => m.tiles.map(t => t >> 2)), menzen = melds.every(m => m.type === 'ankan'), out = [];
  const add = (id, label, han, fn) => out.push({ id, label, han, fn });
  const trip = k => melds.some(m => m.type !== 'chi' && m.tiles[0] >> 2 === k);
  if (menzen) add('riichi', 'リーチ', 1, c => shanten(c, open));
  if (mk.every(k => !isYao(k))) add('tanyao', 'タンヤオ', 1, c => shantenStd(filt(c, k => !isYao(k)), open));
  for (const [k, id, nm] of [[31, 'haku', '役牌 白'], [32, 'hatsu', '役牌 發'], [33, 'chun', '役牌 中'], [27 + round, 'round', '場風 ' + WIND[round]], [27 + seat, 'seat', '自風 ' + WIND[seat]]]) {
    if (id === 'seat' && seat === round) continue;
    const han = seat === round && k === 27 + seat ? 2 : 1;
    if (trip(k)) add(id, nm, han, c => shantenStd(c, open));
    else if (open < 4) add(id, nm, han, c => { const b = c.slice(), h = Math.min(3, b[k]); b[k] -= h; return shantenStd(b, open + 1) + 3 - h; });
  }
  if (menzen && !open) add('pinfu', '平和', 1, c => shantenStd(c.map((n, k) => k >= 31 || k === 27 + seat || k === 27 + round ? 0 : n), 0, true));
  if (menzen && !open) add('chiitoi', '七対子', 2, c => shantenChiitoi(c));
  if (melds.every(m => m.type !== 'chi')) add('toitoi', '対々和', 2, c => toitoiDist(c, open));
  for (let s = 0; s < 3; s++) if (mk.every(k => k >= 27 || (k / 9 | 0) === s)) add('honitsu', '混一色（' + '萬筒索'[s] + '子）', menzen ? 3 : 2, c => shantenStd(filt(c, k => k >= 27 || (k / 9 | 0) === s), open));
  const need = (id, label, han, ks) => {
    const sat = new Set(); let other = 0;
    for (const m of melds) { const k = Math.min(...m.tiles.map(t => t >> 2)); if (m.type === 'chi' && ks.includes(k) && !sat.has(k)) sat.add(k); else other++; }
    if (other > 1) return;
    const rest = ks.filter(k => !sat.has(k));
    add(id, label, han, c => { const b = c.slice(); let x = 0; for (const k of rest) for (let i = 0; i < 3; i++) if (b[k + i]) b[k + i]--; else x++; return x + shantenStd(b, 3 + other); });
  };
  for (let n = 0; n < 7; n++) need('sanshoku', '三色同順（' + (n + 1) + (n + 2) + (n + 3) + '）', menzen ? 2 : 1, [n, n + 9, n + 18]);
  for (let s = 0; s < 3; s++) need('ittsu', '一気通貫（' + '萬筒索'[s] + '子）', menzen ? 2 : 1, [s * 9, s * 9 + 3, s * 9 + 6]);
  return out;
}
// 画面に出す「ねらえる役」。同じ役は一番近いものだけ
function targets(P, seat, round) {
  const c = countsOf(P.hand), best = {};
  for (const r of routes(P.melds, seat, round)) { const d = r.fn(c); if (!best[r.id] || d < best[r.id].d) best[r.id] = { id: r.id, label: r.label, han: r.han, d }; }
  return Object.values(best).sort((a, b) => a.d - b.d || b.han - a.han);
}

/* ---------- 手の組み分け（はじめての人に見せる用） ----------
   type: run/tri=3枚組, pair=ペア, part=あと1枚で3枚組, one=ひとりぼっち。向聴数が一番小さくなる分け方を選ぶ */
function groups(c, open = 0) {
  const need = 4 - open; let all = new Map([['0,0,0', { q: 0, l: [] }]]);
  for (let s = 0; s < 4; s++) {
    const lo = s * 9, hi = s < 3 ? lo + 9 : 34, a = c.slice(), best = new Map();
    (function rec(k, m, t, p, q, l) {
      while (k < hi && !a[k]) k++;
      if (k >= hi) { const key = [m, t, p].join(), b = best.get(key); if (!b || q > b.q) best.set(key, { q, l: l.slice() }); return; }
      const n = k - lo, go = (type, ks, dm, dt, dp, dq) => { for (const x of ks) a[x]--; l.push({ type, ks }); rec(k, m + dm, t + dt, p + dp, q + dq, l); l.pop(); for (const x of ks) a[x]++; };
      const r1 = s < 3 && n < 8 && a[k + 1], r2 = s < 3 && n < 7 && a[k + 2];
      if (m < need && a[k] >= 3) go('tri', [k, k, k], 1, 0, 0, 0);
      if (m < need && r1 && r2) go('run', [k, k + 1, k + 2], 1, 0, 0, .1);
      if (a[k] >= 2) { if (!p) go('pair', [k, k], 0, 0, 1, 0); go('part', [k, k], 0, 1, 0, 2); }
      if (r1) go('part', [k, k + 1], 0, 1, 0, n === 0 || n === 7 ? 1 : 3);
      if (r2) go('part', [k, k + 2], 0, 1, 0, 1.2);
      go('one', [k], 0, 0, 0, 0);
    })(lo, 0, 0, 0, 0, []);
    const nx = new Map();
    for (const [x, u] of all) for (const [y, v] of best) {
      const [m, t, p] = x.split(',').map((n, i) => +n + +y.split(',')[i]); if (p > 1 || m > need) continue;
      const key = [m, t, p].join(), q = u.q + v.q, b = nx.get(key); if (!b || q > b.q) nx.set(key, { q, l: u.l.concat(v.l) });
    }
    all = nx;
  }
  let out = null;
  for (const [key, { q, l }] of all) {
    const [sets, parts, pair] = key.split(',').map(Number), s = 2 * (need - sets) - Math.min(parts, need - sets) - pair, v = -s * 1000 + sets * 100 + pair * 50 + q;
    if (!out || v > out.v) out = { v, sets, parts, pair, list: l };
  }
  return out;
}
// おすすめの牌を捨てる理由を、ふつうのことばで
function whyCut(k, c, open, route) {
  if (route.id === 'tanyao' && isYao(k)) return 'タンヤオには、1・9・字の牌を使えないからです。';
  if (route.id === 'honitsu' && k < 27 && route.fn(c.map((n, i) => i === k ? 0 : n)) === route.fn(c)) return '1つの色に集めているので、ほかの色はいらないからです。';
  const g = groups(c, open).list.filter(x => x.ks.includes(k)), one = g.some(x => x.type === 'one');
  if (one && k >= 27) return c[k] === 1 ? '1枚だけの字の牌は、そろえにくいからです。' : '同じ牌が余っているからです。';
  if (one) {
    const n = k % 9, near = [-2, -1, 1, 2].some(d => n + d >= 0 && n + d <= 8 && c[k + d]);
    if (!near && c[k] === 1) return '近い数字がなく、ひとりぼっちだからです。';
    return n === 0 || n === 8 ? 'はしの数字は、つながる相手が少ないからです。' : 'どの組にも入らず、余っているからです。';
  }
  if (g.some(x => x.type === 'part' || x.type === 'pair')) return 'ほかの組のほうが、そろいやすいからです。';
  return '捨てたあとに、ほしい牌が一番多く残るからです。';
}

/* ---------- 打牌の分析（CPU・コーチ共通） ---------- */
const STYLE = [
  { call: 1, flush: 1 },                 // 0: あなた（コーチの基準）
  { call: 2, flush: 0 },                 // 1: 下家 ポン太 鳴いて速攻
  { call: 0, flush: 0 },                 // 2: 対面 リー子 門前リーチ
  { call: 1, flush: 2 },                 // 3: 上家 コン 染め手好き
];
function chooseRoute(G, p, hand, melds) {
  const c = countsOf(hand), seat = seatOf(G, p), rs = routes(melds, seat, roundWind(G)).map(r => ({ r, d: r.fn(c) }));
  const base = rs.find(x => x.r.id === 'riichi'), hon = rs.filter(x => x.r.id === 'honitsu').sort((a, b) => a.d - b.d)[0];
  if (hon && STYLE[p].flush === 2 && hon.d <= (base ? base.d + 1 : 9) && hon.d <= 3) return hon;
  if (base) return base;
  rs.sort((a, b) => a.d - b.d || b.r.han - a.r.han);
  return rs[0] || { r: { id: 'none', label: '役なし', fn: x => shantenStd(x, melds.length) }, d: 9 };
}
function analyze(G, p, ban = []) {
  const H = G.h, P = H.pl[p], hand = P.hand, melds = P.melds, c = countsOf(hand), seen = seenBy(G, p), dora = doraInd(H).map(doraOf);
  const route = chooseRoute(G, p, hand, melds), fn = route.r.id === 'riichi' ? shanten : x => route.r.fn(x), own = ownCounts(P);
  const foes = H.pl.filter((Q, q) => q !== p && Q.riichi), out = [];
  for (const k of new Set(hand.map(t => t >> 2))) {
    if (ban.includes(k)) continue;
    c[k]--; const s = fn(c, melds.length); c[k]++;
    out.push({ k, s });
  }
  const min = Math.min(...out.map(o => o.s));
  for (const o of out) {
    const { k } = o;
    o.uke = { list: [], total: 0 };
    if (o.s === min) { c[k]--; o.uke = ukeire(c, melds.length, seen, fn); c[k]++; }
    // 残しておきたさ: ドラ・赤・真ん中・役牌
    let keep = dora.includes(k) ? 3 : dora.some(d => d < 27 && k < 27 && (d / 9 | 0) === (k / 9 | 0) && Math.abs(d - k) <= 2) ? .8 : 0;
    if (k < 27) keep += 1 + Math.min(k % 9, 8 - k % 9) * .35;
    else keep += (k >= 31 || k === 27 + seatOf(G, p) || k === 27 + roundWind(G)) && own[k] + seen[k] - own[k] < 3 ? .7 : 0;
    if (G.opt.aka && [4, 13, 22].includes(k) && hand.filter(t => t >> 2 === k).every(t => RED.has(t))) keep += 2.5;
    o.danger = foes.length ? Math.max(...foes.map(Q => danger(k, Q, seen))) : 0;
    o.keep = keep; o.score = -o.s * 100 + o.uke.total - keep * (min >= 2 ? 2 : 1) - (foes.length ? o.danger * (min <= 0 ? .3 : 1.2) : 0);
  }
  // 相手のリーチに対して、自分の手が遠ければ守る
  const fold = foes.length > 0 && !P.riichi && (min >= 2 || (min === 1 && Math.min(...out.filter(o => o.s === 1).map(o => o.danger)) > 5));
  out.sort((a, b) => fold ? a.danger - b.danger || b.score - a.score : b.score - a.score);
  return { list: out, best: out[0], min, fold, route: route.r, foes: foes.length };
}
const tileOf = (G, p, k) => { const l = G.h.pl[p].hand.filter(t => t >> 2 === k); return l.sort((a, b) => (G.opt.aka && RED.has(a)) - (G.opt.aka && RED.has(b)))[0]; };

/* ---------- CPU・おすすめの判断 ---------- */
function decide(G, rq) {
  const H = G.h, p = rq.p, P = H.pl[p], o = rq.opts;
  if (rq.req === 'react') {
    if (o.ron) return { a: 'ron', why: 'ロンであがれます！' };
    return decideCall(G, rq);
  }
  if (o.tsumo) return { a: 'tsumo', why: 'ツモであがれます！' };
  if (o.kyuushu && E.shantenKokushi(countsOf(P.hand)) > 3) return { a: 'kyuushu', why: '1・9・字牌が9種類以上。流してやり直せます。' };
  if (P.riichi) { if (o.ankan.length) return { a: 'ankan', k: o.ankan[0], why: '待ちが変わらないので、カンしてドラを増やせます。' }; return { a: 'discard', t: H.drawn }; }
  const A = analyze(G, p, o.ban);
  if (!A.fold) for (const k of o.ankan) {
    const c = countsOf(P.hand), s0 = shanten(c, P.melds.length); c[k] = 0;
    if (shanten(c, P.melds.length + 1) <= s0 && !A.foes) return { a: 'ankan', k, why: '手が遠回りにならないので、カンしてドラを増やせます。' };
  }
  if (!A.foes && A.min <= 1 && o.kakan.length && !(A.route.fn(countsOf(P.hand)) < A.min)) {
    const k = o.kakan[0], c = countsOf(P.hand); c[k]--; if (shantenStd(c, P.melds.length) <= A.min) return { a: 'kakan', k, why: '余っている牌なので、カンして符とドラを増やせます。' };
  }
  const k = A.best.k, t = tileOf(G, p, k);
  if (!A.fold && o.riichi.includes(k) && A.best.s === 0 && A.best.uke.total > 0) return { a: 'discard', t, riichi: true, A };
  return { a: 'discard', t, A };
}
function decideCall(G, { p, tile, opts: o }) {
  const H = G.h, P = H.pl[p], style = STYLE[p], c = countsOf(P.hand), open = P.melds.length, seat = seatOf(G, p), rw = roundWind(G), k = tile >> 2;
  const pass = why => ({ a: 'pass', why });
  const before = shanten(c, open), wasOpen = !isMenzen(P);
  if (H.pl.some((Q, q) => q !== p && Q.riichi) && before > 1) return pass('相手がリーチ中で、こちらの手はまだ遠いです。鳴かずに守りましょう。');
  if (!wasOpen && before === 0) return pass('もうテンパイです。鳴かなければリーチできます。');
  const cand = [];
  for (const [a, list] of [['pon', o.pon], ['chi', o.chi]]) for (const x of list) {
    const hand = P.hand.filter(t => !x.use.includes(t)), melds = P.melds.concat({ type: a, tiles: x.use.concat(tile) }), b = countsOf(hand);
    const rs = routes(melds, seat, rw).filter(r => r.id !== 'riichi').map(r => ({ r, d: r.fn(b) })).sort((s, t) => s.d - t.d || t.r.han - s.r.han);
    if (rs.length) cand.push({ a, x, d: rs[0].d, r: rs[0].r });
  }
  cand.sort((s, t) => s.d - t.d || t.r.han - s.r.han);
  const b = cand[0]; if (!b) return pass('鳴くと役がなくなって、あがれなくなります。スルーしましょう。');
  const cur = wasOpen ? chooseRoute(G, p, P.hand, P.melds).d : before;
  const yakuhai = b.a === 'pon' && (k >= 31 || k === 27 + seat || k === 27 + rw);
  const go = yakuhai ? b.d <= cur && (style.call || b.d <= 1) : b.d < cur && (wasOpen || b.d <= [0, 1, 2][style.call] || (b.r.id === 'honitsu' && style.flush === 2 && b.d <= 2));
  if (go) return { a: b.a, use: b.x.use, ban: b.x.ban, why: yakuhai ? `${b.a === 'pon' ? 'ポン' : 'チー'}すると「役牌」が確定。鳴いてもあがれる手になります。` : `鳴いても「${b.r.label}」がねらえて、手が1歩進みます。` };
  if (b.d > cur) return pass(`鳴くと役が作りにくくなり、かえって遠回りです。`);
  if (b.d === cur) return pass('鳴いても手は進みません。スルーで大丈夫。');
  return pass(isMenzen(P) ? '鳴くとリーチができなくなります。まだ手が遠いので、スルーがおすすめ。' : 'ここはスルーがおすすめです。');
}

const M = { WIND, newGame, newGuide, groups, whyCut, setup, playHand, advance, ranking, dealerOf, seatOf, roundWind, roundName, remaining, doraInd, uraInd, isMenzen, waitsOf, ownCounts, isFuriten, seenBy, danger, dangerWord, routes, targets, analyze, decide, tileOf, winInput, turnOptions, STYLE };
if (typeof module !== 'undefined' && module.exports) module.exports = M; else root.M = M;
})(this);
