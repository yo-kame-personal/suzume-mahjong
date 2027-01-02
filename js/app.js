/* 画面と操作 */
{
'use strict';
const $ = s => document.querySelector(s), KEY = 'suzume-mahjong-v1';
const { kindName, YAKU, evaluate, countsOf, RED, payText } = E;
const NAMES = ['あなた', 'ポン太', 'リー子', 'コン'], CHAR = ['', '鳴いて速攻のたぬき', 'リーチ一筋のつる', '染め手好きのきつね'];
const DEF = { set: { len: 4, cpu: 'easy', coach: 'full', quiz: 'easy', words: 'easy', tap: 2, num: true, sound: true, speed: 'mid', aka: true }, seen: {}, yaku: {}, dojo: {}, lessons: {}, rec: { games: 0, place: [0, 0, 0, 0], hands: 0, wins: 0, best: 0 }, save: null, stash: null, guided: 0 };
const load = () => { try { const o = JSON.parse(localStorage.getItem(KEY)) || {}; return { ...DEF, ...o, set: { ...DEF.set, ...o.set }, rec: { ...DEF.rec, ...o.rec } }; } catch { return structuredClone(DEF); } };
let S = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* 保存できない環境でも遊べる */ } };
// 練習の1局のあいだだけ、先生と進み方を決めうちにする
const GSET = { coach: 'full', words: 'easy', cpu: 'norm', tap: 2, quiz: 'off' }, C = k => S.save && S.save.guide && k in GSET ? GSET[k] : S.set[k], easy = () => C('words') === 'easy';
const applySet = () => document.body.classList.toggle('nonum', !S.set.num);

/* ---------- 牌の表示 ---------- */
const svgT = (k, red) => `<svg viewBox="0 0 60 80" aria-hidden="true"><use href="#t${k}${red ? 'r' : ''}"/></svg>`;
const T = (k, cls = '', red = false) => `<i class="t ${cls}" role="img" aria-label="${red ? '赤' : ''}${kindName(k)}">${svgT(k, red)}</i>`;
const Tid = (id, cls = '', aka = true) => T(id >> 2, cls, aka && RED.has(id));
const BACK = '<i class="t back"></i>', GAP = '<span class="gap"></span>';
const str = s => D.parse(s).map(x => x ? T(x.k, '', x.red) : GAP).join('');
const handHtml = w => { // あがった手: 手の中 + 鳴き + あがり牌
  const h = w.hand.slice(); h.splice(h.indexOf(w.win), 1); h.sort((a, b) => a - b);
  return h.map(t => Tid(t, '', w.aka)).join('') + w.melds.map(m => GAP + meldHtml(m, w.aka)).join('') + GAP + Tid(w.win, 'win', w.aka);
};
const fitN = (n, g) => `style="--n:${(n + g * .3 + .15).toFixed(2)};--px:${(n + g) * 3 + 6}px"`; // 1行におさまる牌の大きさ
const fitW = w => fitN(w.hand.length + w.melds.reduce((s, m) => s + m.tiles.length, 0), w.melds.length + 1);
const meldHtml = (m, aka = true) => { const t = m.tiles.slice().sort((a, b) => a - b); return m.type === 'ankan' ? BACK + Tid(t[1], '', aka) + Tid(t[2], '', aka) + BACK : t.map(x => Tid(x, '', aka)).join(''); };

/* ---------- 音 ---------- */
let ac;
function snd(type) {
  if (!S.set.sound) return;
  try {
    ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime, note = (f, at, len, v = .12, w = 'triangle') => { const o = ac.createOscillator(), g = ac.createGain(); o.type = w; o.frequency.value = f; g.gain.setValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0008, t + at + len); o.connect(g).connect(ac.destination); o.start(t + at); o.stop(t + at + len); };
    if (type === 'tap') { note(1500, 0, .04, .16, 'square'); note(420, 0, .06, .2); }
    if (type === 'call') { note(520, 0, .1); note(780, .08, .16); }
    if (type === 'riichi') [440, 660, 880].forEach((f, i) => note(f, i * .09, .3));
    if (type === 'win') [523, 659, 784, 1047].forEach((f, i) => note(f, i * .1, .45));
    if (type === 'ok') { note(880, 0, .12); note(1320, .1, .25); }
    if (type === 'ng') { note(260, 0, .18); note(200, .12, .25); }
  } catch { /* 音が出せなくても続ける */ }
}

/* ---------- モーダル ---------- */
let modalFn = null;
const modal = (html, fn) => { $('#modal').innerHTML = `<div class="card" role="dialog" aria-modal="true">${html}</div>`; $('#modal').hidden = false; modalFn = fn || null; $('#modal .card').scrollTop = 0; };
const closeModal = () => { $('#modal').hidden = true; $('#modal').innerHTML = ''; modalFn = null; };
// ことば辞典: 文章の中に出てきたことばを、タップで説明が出るボタンにする
const WORD = D.WORDS.flatMap(([, l]) => l).map(([w, yomi, p, tiles, re]) => ({ w, yomi, p, tiles, re: re === undefined ? w : re }));
const WRE = new RegExp(WORD.map((x, i) => [x, i]).filter(([x]) => x.re).sort((a, b) => b[0].w.length - a[0].w.length).map(([x, i]) => `(?<w${i}>${x.re})`).join('|'), 'g');
const gl = (text, skip = -1) => { const done = new Set([skip]); return text.replace(WRE, (...m) => { const g = m.at(-1), i = +Object.keys(g).find(k => g[k] !== undefined).slice(1); if (done.has(i)) return m[0]; done.add(i); return `<button class="gl" data-a="word" data-v="${i}">${m[0]}</button>`; }); };
const wordHtml = (x, i) => `<div class="word"><b>${x.w}</b>${x.yomi ? `<span>${x.yomi}</span>` : ''}<p>${gl(x.p, i)}</p>${x.tiles ? `<div class="tiles">${str(x.tiles)}</div>` : ''}</div>`;
const pop = html => { $('#word').innerHTML = `<div class="card" role="dialog" aria-modal="true">${html}<button class="btn red wide" data-a="wordx">もどる</button></div>`; $('#word').hidden = false; };
const closePop = () => { $('#word').hidden = true; $('#word').innerHTML = ''; };
const teacher = (title, body) => `<div class="top">${ART.sparrow}<h2>${title}</h2></div>${body}`;
function tip(key) { if (S.seen[key] || C('coach') === 'off') return false; S.seen[key] = 1; save(); const [h, p] = D.TIPS[key]; modal(teacher(h, `<p>${gl(p)}</p><button class="btn red wide" data-a="close">わかった</button>`)); return true; }

/* ====================== 対局 ====================== */
let run = 0, cur = null, ui = {};
const LAND = matchMedia('(orientation:landscape) and (max-height:560px)'); // スマホ横向き（style.css と同じ条件）
const FAST = { slow: 1.7, mid: 1, fast: .4 };
const wait = ms => new Promise(r => setTimeout(r, ms * FAST[S.set.speed]));
function startGame() {
  const G = M.newGame({ len: S.set.len, aka: S.set.aka });
  S.save = { start: JSON.stringify(G), log: [], good: 0, all: 0 }; save(); goPlay();
}
// 練習の1局。途中の対局はよけておき、終わったら（やめたら）戻す
function startGuide() {
  const stash = S.save && !S.save.guide ? S.save : S.stash;
  S.stash = stash || null; S.save = { start: JSON.stringify(M.newGuide(D.GUIDE_SEED)), log: [], good: 0, all: 0, guide: 1, shown: {} }; save();
  if (location.hash === '#play') route(); else location.hash = 'play';
}
const endGuide = () => { if (S.save && S.save.guide) { S.save = S.stash; S.stash = null; save(); } };
function guideTip(G, v) {
  const sv = S.save, o = v.opts, n = G.h.pl[0].pond.length, key = o.ron ? 'ron' : v.req !== 'turn' ? '' : o.tsumo ? 'tsumo' : o.riichi.length ? 'riichi' : !n ? 'first' : !sv.shown.second ? 'second' : ui.A.min === 1 ? 'near' : '';
  if (!key || sv.shown[key]) return G.h.pl.some((Q, q) => q && Q.riichi) && tip('foe');
  sv.shown[key] = 1; save();
  const [h, p, grp, last] = D.GUIDE[key];
  modal(teacher(h, `<p>${gl(p)}</p>${grp ? groupsHtml(G.h.pl[0], false) : ''}<p><b>${last}</b></p><button class="btn red wide" data-a="close">わかった</button>`));
}
const goPlay = () => { if (location.hash === '#play') route(); else location.hash = 'play'; };
// CPU。「やさしい」は時々あまり良くない牌を捨て、あまり鳴かない
function cpu(G, v) {
  const a = M.decide(G, v);
  if (C('cpu') !== 'easy') return a;
  if (v.req === 'react' && (a.a === 'pon' || a.a === 'chi') && Math.random() < .5) return { a: 'pass' };
  if (v.req === 'turn' && a.a === 'discard' && a.A && !a.riichi && !G.h.pl[v.p].riichi && Math.random() < .3) { const l = a.A.list.slice(1, 4).filter(x => !a.A.fold || x.danger <= 3); if (l.length) return { a: 'discard', t: M.tileOf(G, v.p, l[Math.random() * l.length | 0].k) }; }
  return a;
}
const clean = a => { const { a: k, t, riichi, use, ban } = a, o = { a: k }; if (a.k !== undefined) o.k = a.k; if (t !== undefined) o.t = t; if (riichi) o.riichi = true; if (use) o.use = use; if (ban) o.ban = ban; return o; };
async function playLoop() {
  const my = ++run, sv = S.save, G = JSON.parse(sv.start), replay = sv.log.slice();
  cur = { G }; ui = { msg: '', sel: -1, noCall: ui.noCall || false };
  const it = M.playHand(G); let r = it.next(); sv.log = [];
  while (!r.done) {
    const v = r.value;
    if (v.ev) {
      if (!replay.length) { onEvent(v); await wait({ deal: 500, draw: v.p ? 160 : 60, discard: v.p ? 420 : 200, call: 750, riichi: 950, stick: 60, dora: 350, end: 700 }[v.ev]); while (my === run && !$('#modal').hidden) await new Promise(r => setTimeout(r, 120)); if (my !== run) return; } // 説明を読んでいる間は待つ
      r = it.next();
    } else {
      let a, me = false;
      if (replay.length) { const e = replay.shift(); a = e.a; me = !!e.me; }
      else if (v.p) a = cpu(G, v);
      else {
        a = autoMe(G, v);
        if (a) { if (v.req === 'turn') await wait(350); } else { a = await ask(G, v); me = true; }
        if (my !== run) return;
      }
      a = clean(a); sv.log.push(me ? { a, me: 1 } : { a }); if (!replay.length) save();
      r = it.next(a);
    }
  }
  finish(r.value);
}
function autoMe(G, v) {
  const o = v.opts;
  if (v.req === 'turn') { if (G.h.pl[0].riichi && !o.tsumo && !o.ankan.length) return { a: 'discard', t: G.h.drawn }; return null; }
  if (!o.ron && (ui.noCall || S.save.guide)) return { a: 'pass' };
  return null;
}
function onEvent(v) {
  ui.say = null; ui.fresh = v.ev === 'discard' || v.ev === 'riichi' ? v.p : -1;
  if (v.ev === 'discard') snd('tap');
  if (v.ev === 'riichi') { ui.say = { p: v.p, t: 'リーチ' }; snd('riichi'); }
  if (v.ev === 'call') { ui.say = { p: v.p, t: { pon: 'ポン', chi: 'チー', kan: 'カン' }[v.type] }; snd('call'); }
  if (v.ev === 'end') { const r = v.r; if (r.type === 'win') { ui.say = { p: r.wins[0].p, t: r.from < 0 ? 'ツモ' : 'ロン' }; snd('win'); } }
  if (v.ev === 'draw' && v.p === 0) ui.msg = '';
  draw();
}
function ask(G, v) {
  return new Promise(res => {
    const rec = M.decide(G, v);
    ui.pend = { v, rec, res: a => { ui.pend = null; ui.sel = -1; ui.riichi = false; ui.hint = false; res(a); } };
    ui.sel = -1; ui.riichi = false; ui.hint = C('coach') === 'full';
    if (v.req === 'turn') ui.A = rec.A || M.analyze(G, 0, v.opts.ban);
    draw();
    const P = G.h.pl[0], w = v.req === 'turn' ? [] : M.waitsOf(P);
    if (S.save.guide) { guideTip(G, v); return; }
    if (tip('start')) return;
    if (v.req === 'react' && !v.opts.ron) { if (tip('call')) return; }
    if (v.req === 'turn' && v.opts.riichi.length && tip('riichi')) return;
    if (G.h.pl.some((Q, q) => q && Q.riichi) && tip('foe')) return;
    if (w.length && M.isFuriten(P, w)) tip('furiten');
  });
}
// 自分の打牌を先生の評価とくらべる
function judge(G, t) {
  const A = ui.A, k = t >> 2, me = A.list.find(x => x.k === k), b = A.best; if (!me) return;
  S.save.all++;
  const names = l => l.slice(0, 5).map(u => T(u.k)).join('') + (l.length > 5 ? 'ほか' : '');
  if (A.fold) { if (me.danger <= b.danger + 2) { S.save.good++; ui.msg = `<b>ナイス守り。</b>${kindName(k)}は${M.dangerWord(me.danger)}な牌です。`; } else ui.msg = `<b>少し危険でした。</b>${T(b.k)}なら${M.dangerWord(b.danger)}でした。`; }
  else if (k === b.k || (me.s === b.s && me.uke.total >= b.uke.total * .85)) { S.save.good++; ui.msg = `<b>いい一打。</b>${me.s === 0 ? easy() ? '来れば完成する牌は' : '待ちは' : '次にほしい牌は'}${names(me.uke.list)}<b>${me.uke.total}枚</b>`; }
  else if (me.s > b.s) ui.msg = `<b>1歩遠回り。</b>${T(b.k)}を切れば、${easy() ? steps(b.s) : b.s ? 'テンパイまであと' + b.s + '枚' : 'テンパイ'}でした。`;
  else ui.msg = easy() ? `<b>おしい。</b>${T(b.k)}なら、ほしい牌が${b.uke.total}枚。いまのは${me.uke.total}枚でした。` : `<b>おしい。</b>${T(b.k)}なら受け入れ${b.uke.total}枚、いまのは${me.uke.total}枚でした。`;
  if (C('coach') === 'off') ui.msg = '';
}
const steps = (s, e = easy()) => s < 0 ? '完成' : e ? s ? `完成まであと<b>${s + 1}枚</b>` : '<b>あと1枚で完成</b>' : s === 0 ? 'テンパイ' : `テンパイまであと<b>${s}枚</b>`;
function coachText(G) {
  const P = G.h.pl[0], p = ui.pend, off = C('coach') === 'off';
  const w = P.hand.length % 3 === 1 ? M.waitsOf(P) : []; // 引いた直後の14枚では数えない
  if (p && p.v.req === 'react') {
    if (p.v.opts.ron) return `<b>${kindName(p.v.tile)}でロンできます！</b>`;
    return `${T(p.v.tile >> 2)}<b>${easy() ? 'がもらえます（鳴き）。' : 'が鳴けます。'}</b>` + (ui.hint ? p.rec.why : 'どうしますか？');
  }
  if (p) {
    const o = p.v.opts, A = ui.A, s = ui.sel >= 0 && A.list.find(x => x.k === ui.sel >> 2);
    if (o.tsumo) return '<b>ツモであがれます！</b>';
    if (off) return ui.riichi ? 'リーチして捨てる牌を選んでください。' : ui.sel >= 0 ? 'もう一度タップで捨てます。' : 'あなたの番です。';
    if (ui.riichi && ui.sel < 0) return '<b>リーチ！</b>光っている牌から、捨てる1枚を選んでください。';
    if (s) return `${T(s.k)}を切ると${steps(s.s)}` + (s.uke.total ? `。${easy() ? s.s ? '次にほしい牌は' : '来れば完成する牌は' : s.s ? '受け入れ' : '待ち'}${s.uke.list.slice(0, 4).map(u => T(u.k)).join('')}${easy() && s.uke.list.length > 4 ? 'など' : ''}<b>${s.uke.total}枚</b>` : s.s > A.min ? '（遠回り）' : '') + (A.foes ? `・${M.dangerWord(s.danger)}` : '');
    if (p.rec.a !== 'discard' && ui.hint) return p.rec.why;
    if (!ui.hint) return A.min === 0 && !easy() ? 'テンパイできます。どれを切る？' : `${steps(A.min)}。どれを切る？`;
    const b = A.best, U = `受け入れ<b>${b.uke.total}枚</b>`;
    if (A.fold) return `<b>守りましょう。</b>${T(b.k)}は${M.dangerWord(b.danger)}。手がまだ遠いので、無理は禁物。`;
    if (easy()) {
      const to = b.uke.list.map(u => T(u.k)).join('');
      if (b.s === 0) return p.rec.riichi ? ui.riichi ? `${T(b.k)}を捨てると<b>リーチ成立</b>。来れば完成する牌は${to}` : `<b>あと1枚で完成！</b>「リーチ」を押して、${T(b.k)}を捨てましょう。` : `${T(b.k)}を捨てると、<b>あと1枚で完成</b>。来れば完成する牌は${to}`;
      return `おすすめは${T(b.k)}。${M.whyCut(b.k, countsOf(P.hand), P.melds.length, A.route)}${steps(b.s)}${P.melds.length && !M.isMenzen(P) ? `（${A.route.label}ねらい）` : ''}`;
    }
    if (p.rec.riichi) return `${T(b.k)}を切って<b>リーチ！</b>待ちは${b.uke.list.map(u => T(u.k)).join('')}<b>${b.uke.total}枚</b>`;
    if (b.s === 0) return `${T(b.k)}を切って<b>テンパイ！</b>待ちは${b.uke.list.map(u => T(u.k)).join('')}<b>${b.uke.total}枚</b>`;
    return `おすすめは${T(b.k)}。${steps(b.s)}、${U}${P.melds.length && !M.isMenzen(P) ? `（${A.route.label}ねらい）` : ''}`;
  }
  if (off) return P.riichi ? 'リーチ中です。' : '相手の番です。';
  if (w.length) {
    const seen = M.seenBy(G, 0), fu = M.isFuriten(P, w), ok = P.riichi || w.some(k => evaluate(M.winInput(G, 0, k * 4 + 1, false)));
    if (!ok) S.seen.noyaku || (ui.noyaku = true);
    if (easy()) return `${P.riichi ? '<b>リーチ中。</b>' : '<b>あと1枚で完成。</b>'}ほしい牌は${w.map(k => T(k)).join('')}<b>残り${w.reduce((s, k) => s + 4 - seen[k], 0)}枚</b>${fu ? '。自分が捨てた牌が入っているので、ロンはできません（<b>フリテン</b>）' : ''}${ok ? '' : '。でも<b>役がない</b>ので、ロンはできません'}`;
    return `${P.riichi ? '<b>リーチ中。</b>' : ''}待ちは${w.map(k => T(k)).join('')}<b>残り${w.reduce((s, k) => s + 4 - seen[k], 0)}枚</b>${fu ? '・<b>フリテン</b>（ツモのみ）' : ''}${ok ? '' : '・<b>役なし</b>（ロン不可）'}`;
  }
  return ui.msg || '相手の番です。';
}
const GLAB = { run: '3枚組', tri: '3枚組', pair: 'ペア', part: 'あと1枚で3枚組', one: '仲間がいない' };
function groupsHtml(P, head = true) {
  const c = countsOf(P.hand), g = M.groups(c, P.melds.length), pool = P.hand.slice(), ord = { run: 0, tri: 0, pair: 1, part: 2, one: 3 }, sets = g.sets + P.melds.length;
  const take = k => pool.splice(pool.findIndex(t => t >> 2 === k), 1)[0], aka = cur.G.opt.aka, by = [[], [], [], []];
  for (const m of P.melds) by[0].push(`<div class="grp g0"><div>${m.tiles.slice().sort((a, b) => a - b).map(t => Tid(t, '', aka)).join('')}</div>もらった組</div>`);
  const one = []; for (const x of g.list) { const t = x.ks.map(k => Tid(take(k), '', aka)).join(''), i = ord[x.type]; if (i === 3) one.push(t); else by[i].push(`<div class="grp g${i}"><div>${t}</div>${GLAB[x.type]}</div>`); }
  if (one.length) by[3].push(`<div class="grp g3"><div>${one.join('')}</div>${GLAB.one}</div>`);
  const seven = !P.melds.length && E.shantenChiitoi(c) < E.shantenStd(c, 0);
  return `${head ? '<h3>いまの手の分け方</h3>' : ''}<div class="grps">${by.flat().join('')}</div><p class="have"><span>3枚組 <b>${sets}</b>/4</span><span>ペア <b>${g.pair}</b>/1</span></p>${seven ? '<p class="small">ペアが多いので、ペアを7組集める「七対子」のほうが近い手です。</p>' : ''}`;
}
// いま何をする場面か、あがりまでに何が足りないか
function nowHtml(G) {
  const P = G.h.pl[0], p = ui.pend, o = p && p.v.opts, turn = p && p.v.req === 'turn', w = P.hand.length % 3 === 1 ? M.waitsOf(P) : [], s = o && (o.tsumo || o.ron) ? -1 : turn ? ui.A.min : w.length ? 0 : E.shanten(countsOf(P.hand), P.melds.length), men = M.isMenzen(P);
  const k = p && !turn ? p.v.tile >> 2 : -1, tap = C('tap') === 2 ? 'いらない牌を1回タップで選び、もう1回タップで捨てます。' : 'いらない牌をタップすると捨てます。';
  const [h, t] = !p ? P.riichi ? ['あがり牌を待っています', 'リーチ中は、先生が自動で進めます。あがれる牌が出ると、ボタンが出ます。'] : ['相手の番です', '自動で進みます。することはありません。'] : o.ron ? ['ロンであがれます', `相手が捨てた${kindName(k)}で完成です。「ロン」を押しましょう。`] : o.tsumo ? ['ツモであがれます', '引いた牌で完成しました。「ツモ」を押しましょう。']
    : !turn ? [`${kindName(k)}をもらうか、決める番です`, `もらう時は${[o.pon && o.pon.length && '「ポン」', o.chi && o.chi.length && '「チー」', o.kan && '「カン」'].filter(Boolean).join('か')}、もらわない時は「スルー」。迷ったらスルーで大丈夫です。`]
    : o.riichi.length ? ['リーチできます', '「リーチ」を押してから、光っている牌を捨てます。あとは待つだけです。'] : ['あなたの番です', `${tap}${C('coach') === 'full' ? '迷ったら、赤いしるしの牌を捨てれば大丈夫。' : ''}`];
  const fu = w.length && M.isFuriten(P, w), can = w.length && w.some(x => evaluate(M.winInput(G, 0, x * 4 + 1, false))), near = men ? null : M.targets(P, M.seatOf(G, 0), M.roundWind(G))[0];
  const yaku = P.riichi ? [1, 'リーチが役になっています。'] : men ? [1, '鳴いていないので、あと1枚になったらリーチできます。リーチは役です。'] : w.length && can ? [1, 'いまの待ちには、役があります。'] : near ? [0, `鳴いたので、リーチはできません。一番近い役は「${near.label}」です。`] : [0, '鳴いたので、リーチはできません。役を作れる形に組みかえましょう。'];
  const rows = [[s <= 0 ? 1 : 0, s < 0 ? '手は完成しています。' : s === 0 ? turn ? '捨て方しだいで、あと1枚で完成です。' : 'あと1枚で完成です。' : `完成まで、あと${s + 1}枚です。`, '形'], [...yaku, '役']];
  if (fu) rows.push([0, '自分が捨てた牌が待ちに入っているので、ロンはできません。ツモならあがれます。', 'フリテン']);
  return `<h3>${h}</h3><p>${gl(t)}</p><h3>あがりまでの道のり</h3><div class="road">${rows.map(([ok, t, n]) => `<div class="${ok ? 'ok' : ''}"><b>${n}</b><span>${gl(t)}</span></div>`).join('')}</div>${groupsHtml(P)}`;
}
function sideHtml(G) {
  const P = G.h.pl[0], A = ui.A, p = ui.pend; let h = '';
  if (C('coach') === 'off') h += '<h3>コーチはお休み中</h3><p>設定で「いつも教える」にすると、おすすめの牌やねらえる役が出ます。</p>';
  else {
    if (p && p.v.req === 'turn' && A && ui.hint) h += `<h3>${A.fold ? '安全な順' : 'おすすめの捨て牌'}</h3>` + A.list.slice(0, 3).map(x => `<div class="cand">${T(x.k)}<div>${A.foes ? `<b>${M.dangerWord(x.danger)}</b>・` : ''}${steps(x.s)}${x.uke.total ? `・${easy() ? 'ほしい牌' : ''}${x.uke.total}枚<div class="tiles">${x.uke.list.slice(0, 12).map(u => T(u.k)).join('')}</div>` : ''}</div></div>`).join('');
    h += groupsHtml(P);
    const g = M.targets(P, M.seatOf(G, 0), M.roundWind(G)).filter(x => x.d <= 4).slice(0, 6);
    h += '<h3>ねらえる役</h3>' + g.map(x => `<div class="goal ${x.d <= 0 ? 'ok' : ''}"><div>${x.label}<small> ${x.han}翻</small></div><span>${x.d < 0 ? '完成' : easy() ? 'あと' + (x.d + 1) + '枚' : x.d === 0 ? 'テンパイ' : 'あと' + x.d + '枚'}</span><div class="m"><i style="width:${Math.max(8, 100 - Math.max(0, x.d) * 20)}%"></i></div></div>`).join('') + `<p class="small">「あと○枚」は、その役で${easy() ? '完成' : 'テンパイ'}するまでの枚数です。</p>`;
  }
  const rec = S.save && S.save.all ? `<p class="small">先生との一致率 ${Math.round(S.save.good / S.save.all * 100)}%（${S.save.all}打中）</p>` : '';
  return h + rec + (easy() ? '' : '<h3>符のヒント</h3><p class="small">あがりは20符から。門前ロン＋10、ツモ＋2。暗刻は4符、1・9・字牌なら8符。最後に10の位へ切り上げ。</p>');
}
function draw() {
  if (!cur || $('#play').hidden) return;
  const G = cur.G, H = G.h, p = ui.pend, dora = M.doraInd(H).map(E.doraOf), dc = k => dora.includes(k) ? 'dora' : '', aka = G.opt.aka, end = !!ui.open;
  const seat = q => {
    const P = H.pl[q], rows = [[], [], []]; P.pond.forEach((d, i) => rows[Math.min(2, i / 6 | 0)].push([d, i]));
    const one = ([d, i]) => { const c = `${dc(d.t >> 2)} ${d.called ? 'gone' : ''} ${i === P.pond.length - 1 && ui.fresh === q ? 'new' : ''}`; return d.r ? `<span class="side" style="display:block">${Tid(d.t, c, aka)}</span>` : Tid(d.t, c, aka); };
    const hand = q ? (ui.open && ui.open.includes(q) ? P.hand.map(t => Tid(t, '', aka)).join('') : BACK.repeat(P.hand.length)) : '';
    return `<div class="seat s${q}">${H.turn === q && !end ? '<div class="turn"></div>' : ''}${P.riichi && !(P.pond.at(-1).r && G.h.turn === q && ui.say) ? '<div class="stick"></div>' : ''}<div class="pond">${rows.map(r => `<div>${r.map(one).join('')}</div>`).join('')}</div><div class="strip">${hand}${P.melds.map(m => `<span class="m">${meldHtml(m, aka)}</span>`).join('')}</div></div>`;
  };
  const who = q => { const w = M.seatOf(G, q); return `<div class="who w${q} ${H.turn === q && !end ? 'on' : ''}"><div class="av">${ART.chars[q]}</div><small><i class="${w ? '' : 'oya'}">${M.WIND[w]}</i>${NAMES[q]}</small><b>${G.scores[q]}</b></div>`; };
  const P = H.pl[0], myTurn = p && p.v.req === 'turn', A = ui.A, o = p && p.v.opts;
  // 手牌: せまい画面では、種類の切れ目で2段に分ける
  const ids = P.hand.filter(t => t !== H.drawn || H.turn !== 0), drawn = H.turn === 0 && H.drawn >= 0 ? H.drawn : -1, total = ids.length + (drawn >= 0 ? 1 : 0);
  const W = Math.min($('#play').clientWidth, innerWidth) - 24 - (LAND.matches ? Math.min(innerHeight, innerWidth / 2) : innerWidth >= 900 ? 380 : 0);
  let cut = 0, w = Math.min(54, (W - 14) / total - 2);
  if (w < 36 && total > 8) {
    let best = -1; for (let i = Math.max(1, total - 8); i <= Math.min(8, ids.length - 1); i++) { const a = ids[i - 1] >> 2, b = ids[i] >> 2, sc = (a >= 27 && b >= 27 ? a !== b ? 3 : 0 : a >= 27 || b >= 27 || (a / 9 | 0) !== (b / 9 | 0) ? 10 : Math.min(3, b - a)) - Math.abs(i - total / 2) * .8; if (best < 0 || sc > best) { best = Math.max(0, sc); cut = i; } }
    w = Math.min(46, (W - 12) / Math.max(cut, total - cut) - 2);
  }
  const btn = t => {
    const k = t >> 2, inf = myTurn && A && A.list.find(x => x.k === k), ban = myTurn && (o.ban.includes(k) || (ui.riichi && !o.riichi.includes(k)) || (P.riichi && t !== H.drawn));
    const rec = myTurn && ui.hint && !P.riichi && p.rec.a === 'discard' && p.rec.t === t, tag = inf && A.foes && !P.riichi && C('coach') !== 'off' ? `<span class="tag ${inf.danger === 0 ? '' : inf.danger <= 5 ? 'w' : 'x'}">${inf.danger === 0 ? '安全' : inf.danger <= 3 ? '安め' : inf.danger <= 5 ? '注意' : '危険'}</span>` : '';
    return `<button class="t ${dc(k)} ${ban ? 'dim' : ''} ${ui.sel === t ? 'sel' : ''} ${rec ? 'rec' : ''} ${t === drawn ? 'drawn' : ''}" data-a="tile" data-v="${t}" aria-label="${aka && RED.has(t) ? '赤' : ''}${kindName(k)}${rec ? '（おすすめ）' : ''}">${svgT(k, aka && RED.has(t))}${tag}</button>`;
  };
  const row = a => `<div>${a.map(btn).join('')}</div>`, tail = drawn >= 0 ? [drawn] : [];
  const hand = cut ? row(ids.slice(0, cut)) + row(ids.slice(cut).concat(tail)) : row(ids.concat(tail));
  // ボタン
  let b = ''; const B = (a, label, cls = '', v = '') => `<button class="btn ${cls}" data-a="${a}" data-v='${v}'>${label}</button>`, rc = x => p && ui.hint && p.rec.a === x ? 'rec' : '', two = (a, x) => easy() ? `<span class="btn2">${a}<small>${x}</small></span>` : a;
  if (myTurn) {
    if (o.tsumo) b += B('act', two('ツモ', 'あがる'), 'red ' + rc('tsumo'), '{"a":"tsumo"}');
    if (o.riichi.length) b += B('riichi', ui.riichi ? 'やめる' : two('リーチ', 'あと1枚の宣言'), ui.riichi ? '' : 'gold ' + (p.rec.riichi && ui.hint ? 'rec' : ''));
    for (const k of o.ankan) b += B('act', 'カン' + T(k), rc('ankan'), `{"a":"ankan","k":${k}}`);
    for (const k of o.kakan) b += B('act', 'カン' + T(k), rc('kakan'), `{"a":"kakan","k":${k}}`);
    if (o.kyuushu) b += B('act', '九種九牌で流す', rc('kyuushu'), '{"a":"kyuushu"}');
    if (P.riichi && (o.tsumo || o.ankan.length)) b += B('act', 'そのまま捨てる', '', `{"a":"discard","t":${H.drawn}}`);
    if (!ui.hint && C('coach') === 'ask') b += B('hint', 'ヒント', 'line');
  } else if (p) {
    if (o.ron) b += B('act', two('ロン', 'あがる'), 'red rec', '{"a":"ron"}');
    else {
      for (const x of o.pon) b += B('act', two('ポン', '同じ牌を3枚に'), rc('pon'), JSON.stringify({ a: 'pon', ...x }));
      for (const x of o.chi) b += B('act', 'チー' + x.use.slice().sort((s, t) => s - t).map(t => Tid(t, '', aka)).join(''), rc('chi') && p.rec.use.join() === x.use.join() ? 'rec' : '', JSON.stringify({ a: 'chi', ...x }));
      if (o.kan) b += B('act', two('カン', '4枚の組に'), '', JSON.stringify({ a: 'kan', ...o.kan }));
      if (!ui.hint && C('coach') === 'ask') b += B('hint', 'ヒント', 'line');
    }
    b += B('act', two('スルー', 'もらわない'), 'line ' + rc('pass'), '{"a":"pass"}');
  }
  const back = S.save && S.save.log.some(e => e.me), scr = $('#play .side'), top = scr ? scr.scrollTop : 0;
  $('#play').innerHTML = `<div class="bar"><button data-a="home">戻る</button><span class="sp"></span><button data-a="nocall" aria-pressed="${ui.noCall}">鳴きなし</button><button data-a="undo" ${back && !end ? '' : 'disabled'}>待った</button><button data-a="opts">設定</button><button class="help" data-a="help" data-v="now">ヘルプ</button></div>
  <div class="wrap"><div class="board">${[0, 1, 2, 3].map(seat).join('')}<div class="mid"><b>${M.roundName(G).split(' ')[0]}</b><span>${G.honba}本場・供託${G.sticks}</span><div class="d"><span>ドラ</span>${dora.map(k => T(k)).join('')}</div><span>残り${Math.max(0, M.remaining(H))}枚</span></div>${[0, 1, 2, 3].map(who).join('')}${ui.say ? `<div class="say y${ui.say.p}">${ui.say.t}</div>` : ''}</div></div>
  <div class="dock"><div class="coach" aria-live="polite">${ART.sparrow}<div>${coachText(G)}</div><button data-a="more">くわしく</button></div><div class="acts">${b}</div><div class="hand" style="--w:${w.toFixed(1)}px">${hand}</div></div>
  <aside class="side sheet">${sideHtml(G)}</aside>`;
  $('#play .side').scrollTop = top;
  if (ui.noyaku && $('#modal').hidden) { ui.noyaku = false; tip('noyaku'); }
}
function discard(t) {
  const p = ui.pend, G = cur.G, o = p.v.opts, k = t >> 2, P = G.h.pl[0];
  if (o.ban.includes(k) || (ui.riichi && !o.riichi.includes(k)) || (P.riichi && t !== G.h.drawn)) return;
  if (C('tap') === 2 && ui.sel !== t) { ui.sel = t; draw(); return; }
  if (!P.riichi && !o.tsumo) judge(G, t);
  p.res(ui.riichi ? { a: 'discard', t, riichi: true } : { a: 'discard', t });
}
function undo() { // 直前の自分の判断まで戻す
  const l = S.save.log; let j = l.length - 1; while (j >= 0 && !l[j].me) j--; if (j < 0) return;
  S.save.log = l.slice(0, j); save(); closeModal(); playLoop();
}

/* ---------- 局の結果 ---------- */
function finish(r) {
  const G = cur.G; ui.pend = null; ui.A = null; cur.r = r;
  ui.open = r.type === 'win' ? r.wins.map(w => w.p) : r.type === 'draw' ? r.waits.map((w, p) => w.length ? p : -1) : [];
  if (S.save.guide) { draw(); return guideEnd(G, r); }
  if (!S.save.done) { S.save.done = 1; S.rec.hands++; if (r.type === 'win') for (const w of r.wins) if (!w.p) { S.rec.wins++; S.rec.best = Math.max(S.rec.best, w.res.pay.total); for (const y of w.res.yaku) S.yaku[y.id] = (S.yaku[y.id] || 0) + 1; } save(); }
  draw();
  if (r.type === 'win') showWin(0, S.set.quiz !== 'off');
  else {
    const body = r.type === 'draw' ? `<p>山がなくなりました。${r.delta.some(x => x) ? 'テンパイの人が、ノーテンの人から合計3000点をもらいます。' : '全員が同じ状態なので、点の移動はありません。'}</p><div class="list">${r.waits.map((w, p) => `<div><span>${NAMES[p]}</span><b>${w.length ? '待ち ' + w.map(k => T(k)).join('') : 'ノーテン'}</b></div>`).join('')}</div>${deltaHtml(G, r.delta)}` : `<p>${NAMES[r.p]}の最初の手に、1・9・字牌が9種類以上ありました。この局はやり直しです。</p>`;
    modal(teacher(r.type === 'draw' ? '流局' : r.name, body + '<button class="btn red wide" data-a="next">次へ</button>'));
  }
}
// 練習の1局の結び。点の計算より「なぜあがれたか」を見せる
function guideEnd(G, r) {
  const w = r.type === 'win' && r.wins.find(w => !w.p); S.guided = 1; endGuide(); cur.r = null;
  const btns = (a, b) => `<button class="btn red wide" data-a="${a[0]}">${a[1]}</button><div class="row">${b.map(([x, t]) => `<button class="btn" data-a="${x}">${t}</button>`).join('')}</div>`;
  if (!w) { modal(teacher(r.type === 'win' ? `${NAMES[r.wins[0].p]}があがりました` : '今回は引き分けです', `<p>麻雀では、だれか1人があがると、その局は終わりです。練習の1局は、赤いしるしの牌を捨てていけば必ずあがれます。</p>${btns(['guide', 'もう一度やってみる'], [['home', '店先へ']])}`)); return; }
  const res = w.res, f = x => D.YAKU_INFO[x.id], I = w.input, std = E.shantenStd(countsOf(I.hand), I.melds.length) < 0;
  modal(teacher('おめでとう！', `<h3>1. 形がそろった</h3>${std ? groupsHtml(I, false) : `<div class="tiles fit" ${fitW(I)}>${handHtml(I)}</div>`}<p>${std ? '3枚組が4つと、ペアが1つ。' : '特別な形でそろいました。'}${r.from < 0 ? '最後の1枚は、自分で引きました。' : ''}</p><h3>2. 役があった</h3><div class="list">${res.yaku.map(y => `<div><span>${f(y) ? `<b>${y.name}</b>${f(y)[0] !== y.name ? `<small>（${f(y)[0]}）</small>` : ''}<br><small>${gl(f(y)[2])}</small>` : y.name}</span><b>${y.han}翻</b></div>`).join('')}</div><h3>3. 点をもらった</h3><div class="big">${res.pay.total}点</div><p>${r.from < 0 ? `自分で引いたので、3人から${res.pay.all}点ずつもらえます。` : '捨てた1人から、全部もらえます。'}計算は自動なので、覚えなくて大丈夫です。</p>${btns(['first', 'やさしい設定で対局する'], [['guide', 'もう一度練習'], ['home', '店先へ']])}`));
  snd('ok');
}
const deltaHtml = (G, d) => `<div class="delta">${[0, 1, 2, 3].map(p => `<div>${ART.chars[p]}${NAMES[p]}<b class="${d[p] > 0 ? 'p' : d[p] < 0 ? 'n' : ''}">${d[p] > 0 ? '+' : ''}${d[p]}</b>${G.scores[p] + d[p]}</div>`).join('')}</div>`;
const situHtml = w => `<div class="situ"><span>${w.seat === 0 ? '親' : '子'}の${w.tsumo ? 'ツモ' : 'ロン'}</span>${w.melds.some(m => m.type !== 'ankan') ? '<span>鳴きあり</span>' : ''}<span>場風${T(27 + w.round)}</span><span>自風${T(27 + w.seat)}</span>${w.riichi ? `<span>${w.riichi === 2 ? 'ダブルリーチ' : 'リーチ'}${w.ippatsu ? '・一発' : ''}</span>` : ''}${w.dora.length ? `<span>ドラ${w.dora.map(k => T(E.doraOf(k))).join('')}</span>` : ''}${w.riichi && w.ura.length ? `<span>裏ドラ${w.ura.map(k => T(E.doraOf(k))).join('')}</span>` : ''}${w.last ? '<span>最後の1枚</span>' : ''}${w.rinshan ? '<span>嶺上牌</span>' : ''}${w.chankan ? '<span>槍槓</span>' : ''}</div>`;
// 点数の4択。となりの翻・符・親子を取り違えた時の点をまぜる
function choicesFor(res) {
  const set = new Set([payText(res.pay)]), add = (h, f, d) => { if (h < 1 || f < 20) return; if (res.tsumo ? h === 1 && f === 20 : f === 20) return; set.add(payText(E.payment(E.basePoints(h, f).base, d, res.tsumo))); };
  const h = res.yakuman ? 13 : res.han, c = [[h + 1, res.fu, res.dealer], [h - 1, res.fu, res.dealer], [h, res.fu + 10, res.dealer], [h, res.fu, !res.dealer], [h, res.fu === 25 ? 30 : res.fu - 10, res.dealer], [h + 1, res.fu + 10, res.dealer], [h - 2, res.fu, res.dealer], [h - 4, res.fu, res.dealer], [h + 3, res.fu, res.dealer]].map(x => [Math.random() + (x[1] !== res.fu ? .2 : 0), x]).sort((a, b) => a[0] - b[0]);
  for (const [, x] of c) if (set.size < 4) add(...x);
  for (let i = 1; set.size < 4; i++) add(i, 30, res.dealer);
  return [...set].sort((a, b) => parseInt(a) - parseInt(b));
}
const choiceHtml = (l, a) => `<div class="choices">${l.map((x, i) => `<button class="btn" data-a="${a}" data-v="${i}">${x}</button>`).join('')}</div>`;
// 惜しくもつかなかった役と、その理由
function nearHtml(w, res) {
  const l = E.nearMiss(w, res); if (!l.length) return '';
  return `<div class="near"><h3>惜しい！ つかなかった役</h3>${l.map(x => `<div><p>${D.YAKU_INFO[x.id] ? `<button class="gl" data-a="yk" data-v="${x.id}">${x.name}</button>` : `<b>${x.name}</b>`}${x.ks.length ? `<span>${x.ks.map(k => T(k)).join('')}</span>` : ''}</p><p>${x.why}</p></div>`).join('')}</div>`;
}
function explain(res, w) {
  const y = `<div><h3>役 ${res.yakuman ? '' : `合計${res.han}翻`}</h3><div class="list">${res.yaku.map(y => `<div><span>${D.YAKU_INFO[y.id] ? `<button class="gl" data-a="yk" data-v="${y.id}">${y.name}</button>` : y.name}${E.YAKU[y.id] && y.han < E.YAKU[y.id][1] ? `<small class="down">鳴いたので${E.YAKU[y.id][1]}翻→${y.han}翻</small>` : ''}</span><b>${y.han >= 13 ? '役満' : y.han + '翻'}</b></div>`).join('')}</div></div>`;
  const f = res.fuItems.length && !res.yakuman ? `<div><h3>符 ${res.fu}符${res.han >= 5 ? '（5翻以上は数えなくてOK）' : ''}</h3><div class="list">${res.fuItems.map(i => `<div><span>${i.n ? T(i.k).repeat(i.n) + ' ' : ''}${i.label}</span><b>${i.fu}符</b></div>`).join('')}${(s => s !== res.fu ? `<div class="sum"><span>合計${s}符を10の位へ切り上げ</span><b>${res.fu}符</b></div>` : '')(res.fuItems.reduce((s, i) => s + i.fu, 0))}</div></div>` : '';
  return y + (w ? nearHtml(w, res) : '') + f + `<div class="calc">${calcText(res)}</div>`;
}
function calcText({ han, fu, base, limit, pay, dealer, tsumo, yakuman }) {
  const who = dealer ? '親' : '子'; let a;
  if (yakuman) a = `役満の基本点は${base}点。`;
  else if (han >= 5) a = `${han}翻なので、符に関係なく${limit}。基本点は${base}点。`;
  else if (limit) a = `${fu}符 × 2の${han + 2}乗 ＝ ${fu * 2 ** (han + 2)}点。2000点を超えるので満貫（基本点2000点）。`;
  else a = `基本点 ＝ ${fu}符 × 2の（${han}翻＋2）乗 ＝ ${base}点。`;
  const up = (m, v) => `${base * m}点${base * m !== v ? ` → 百の位へ切り上げて${v}点` : ''}`;
  if (!tsumo) a += `<br>${who}のロンは${dealer ? 6 : 4}倍で、${up(dealer ? 6 : 4, pay.ron)}。`;
  else if (dealer) a += `<br>親のツモは、全員から2倍ずつ。${up(2, pay.all)}ずつ、合計${pay.total}点。`;
  else a += `<br>子のツモは、親から2倍で${up(2, pay.fromDealer)}、子から1倍で${up(1, pay.fromChild)}。合計${pay.total}点。`;
  return a;
}
function showWin(i, quiz, pick = -1) {
  const r = cur.r, w = r.wins[i], res = w.res, head = `<div class="top">${ART.chars[w.p]}<h2>${NAMES[w.p]}の${r.from < 0 ? 'ツモ' : 'ロン'}</h2></div><div class="tiles fit" ${fitW(w.input)}>${handHtml(w.input)}</div>${situHtml(w.input)}`;
  if (quiz) {
    ui.ch = ui.ch && ui.ch.i === i ? ui.ch : { i, l: choicesFor(res) };
    const hint = S.set.quiz === 'easy' ? `<div class="list">${res.yaku.map(y => `<div><span>${y.name}</span><b>${y.han >= 13 ? '役満' : y.han + '翻'}</b></div>`).join('')}</div><p><b>${res.yakuman ? '役満' : `合計${res.han}翻${res.han < 5 ? '・' + res.fu + '符' : ''}`}</b></p>` : '<p>役・翻・符を自分で数えてみましょう。</p>';
    modal(head + hint + '<h3>さて、何点でしょう？</h3>' + choiceHtml(ui.ch.l, 'quiz') + '<button class="btn line wide" data-a="skipquiz">答えを見る</button>'); ui.wi = i; return;
  }
  ui.wi = i;
  const v = pick >= 0 ? (ui.ch.l[pick] === payText(res.pay) ? '<p class="verdict">正解！</p>' : `<p class="verdict ng">おしい。あなたの答え ${ui.ch.l[pick]}</p>`) : '';
  modal(v + head + `<div class="big"><small>${res.limit || res.han + '翻' + res.fu + '符'}</small>${payText(res.pay)}</div>` + explain(res, w.input) + (w.honba || w.sticks ? `<p class="small">このほかに、${w.honba ? `本場の${w.honba * 300}点` : ''}${w.honba && w.sticks ? 'と' : ''}${w.sticks ? `供託のリーチ棒${w.sticks}点` : ''}が加わります。</p>` : '') + deltaHtml(cur.G, w.delta) + '<button class="btn red wide" data-a="next">次へ</button>');
}
function next() {
  const r = cur.r; if (!r) return;
  if (r.type === 'win' && ui.wi < r.wins.length - 1) return showWin(ui.wi + 1, S.set.quiz !== 'off');
  const G = M.advance(cur.G, r), sv = S.save; cur.r = null; ui.ch = null; ui.open = null;
  if (!G.over) { S.save = { start: JSON.stringify(G), log: [], good: sv.good, all: sv.all }; save(); closeModal(); playLoop(); return; }
  const o = M.ranking(G), me = o.indexOf(0), pct = sv.all ? Math.round(sv.good / sv.all * 100) : 0;
  if (G.opt.len > 1) { S.rec.games++; S.rec.place = S.rec.place.map((n, i) => n + (i === me ? 1 : 0)); } S.save = null; save(); snd('win');
  modal(teacher(G.opt.len > 1 ? ['1位、おみごと！', '2位、いい勝負！', '3位でした', '4位、次があります'][me] : '1局おつかれさま', `<div class="list">${o.map((p, i) => `<div><span>${i + 1}位　${NAMES[p]}</span><b>${G.scores[p]}点</b></div>`).join('')}</div>${sv.all ? `<p>捨て牌の一致率は<b>${pct}%</b>（${sv.all}打中${sv.good}打）。${pct >= 80 ? 'かなりいい目をしています。' : pct >= 60 ? '基本はつかめています。道場の「何を切る？」でさらに上へ。' : 'まずは、1枚だけの字牌とはしの牌から捨ててみましょう。'}</p>` : ''}<div class="row"><button class="btn" data-a="home">店先へ</button><button class="btn red" data-a="again">もう一度</button></div>`));
}

/* ====================== ホーム・設定 ====================== */
const NAV = [['guide', 31, 'はじめてガイド', '基本ルール・困った時・ことば辞典'], ['lesson', 1, 'レッスン', '10回でルールと点数'], ['dojo', 32, '点数道場', '符・点数・待ちの練習'], ['yaku', 18, '役図鑑', 'あがった役を集める'], ['table', 13, '点数早見表', '計算の理由つき']];
function home() {
  if (!$('#scene').innerHTML) $('#scene').innerHTML = ART.scene();
  const fresh = !S.rec.hands && !S.save && !S.guided;
  $('#homeplay').innerHTML = (fresh ? '<a class="btn red" href="#guide">はじめての人はこちら</a><button class="btn" data-a="new">対局する</button>' : S.save ? '<button class="btn red" data-a="resume">つづきから打つ</button><button class="btn" data-a="new">新しく対局する</button>' : '<button class="btn red" data-a="new">対局する</button>');
  $('#homenav').innerHTML = (fresh ? NAV.slice(1) : NAV).map(([h, k, n, s]) => `<a href="#${h}">${T(k)}<b>${n}</b><span>${s}</span></a>`).join('');
  const r = S.rec; $('#homestat').textContent = r.hands ? `これまで ${r.hands}局・あがり${r.wins}回${r.best ? `・最高${r.best}点` : ''}${r.games ? `・1位${r.place[0]}回` : ''}` : '';
}
const SETS = {
  len: ['長さ', [[1, '1局だけ'], [4, '東風戦'], [8, '半荘']], { 1: '3分ほどで終わるお試し。', 4: '東1局から東4局まで。', 8: '東場と南場。じっくり打つ人向け。' }],
  cpu: ['相手の強さ', [['easy', 'やさしい'], ['norm', 'ふつう']], { easy: '時々ミスをします。', norm: '3人とも、効率よく打って守りも固めます。' }],
  coach: ['すずめ先生', [['full', 'いつも教える'], ['ask', '聞いた時だけ'], ['off', 'お休み']], { full: 'おすすめの牌に赤いしるしが出ます。', ask: '「ヒント」を押した時だけ。捨てた後の講評は出ます。', off: '実力だけで打ちます。' }],
  words: ['先生のことば', [['easy', 'やさしい'], ['norm', '麻雀用語']], { easy: 'ふつうの言葉で、おすすめの理由も話します。', norm: 'テンパイ・受け入れなどの用語で、短く話します。' }],
  quiz: ['点数クイズ', [['easy', '翻と符を見て'], ['hard', '手牌だけで'], ['off', 'なし']], { easy: 'だれかがあがるたびに、点数を4択で答えます。', hard: '役も符も自分で数えます。', off: '結果と計算の説明だけを出します。' }],
  tap: ['捨て方', [[2, '2回タップ'], [1, '1回タップ']], { 2: '1回目で見通しを確認できます。', 1: 'すぐに捨てます。' }],
  speed: ['進む速さ', [['slow', 'ゆっくり'], ['mid', 'ふつう'], ['fast', 'はやい']]],
  num: ['牌のすみの数字', [[true, '出す'], [false, '出さない']]], sound: ['音', [[true, 'あり'], [false, 'なし']]], aka: ['赤ドラ', [[true, 'あり'], [false, 'なし']]],
};
const setHtml = ks => `<div class="opts">${ks.map(k => { const [n, l, d] = SETS[k]; return `<fieldset><legend>${n}</legend><div class="seg">${l.map(([v, t]) => `<button data-a="set" data-v='${JSON.stringify([k, v])}' aria-pressed="${S.set[k] === v}">${t}</button>`).join('')}</div>${d ? `<em>${d[S.set[k]]}</em>` : ''}</fieldset>`; }).join('')}</div>`;
const newDlg = () => modal(teacher('対局の準備', setHtml(['len', 'cpu', 'coach', 'quiz', 'aka']) + (S.save ? '<p class="small">始めると、途中の対局は消えます。</p>' : '') + '<div class="row"><button class="btn" data-a="close">やめる</button><button class="btn red" data-a="start">始める</button></div>'), newDlg);
const RULES = '喰いタンあり・後付けあり、赤ドラは各色1枚。ダブロンあり、親のテンパイで連荘、だれかが0点未満で終了。連風牌の雀頭は4符、切り上げ満貫なし、役満は重なると2倍以上。途中流局は九種九牌のみで、流し満貫・包（責任払い）はありません。';
const optDlg = () => modal(teacher('設定', (S.save && S.save.guide ? '<p class="small">練習の1局では、先生・ことば・捨て方は決まっています。</p>' : '') + setHtml(['coach', 'words', 'quiz', 'tap', 'speed', 'num', 'sound']) + `<div><h3>この店のルール</h3><p class="small">${RULES}</p></div><button class="btn red wide" data-a="close">閉じる</button>`), optDlg);

/* ====================== レッスン ====================== */
let L = null;
const pageTo = (title, html, back = '') => { $('#phead').innerHTML = `<a href="#${back || 'home'}" data-a="${back ? 'back' : ''}" aria-label="戻る"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4L7 12L15 20"/></svg></a><h1>${title}</h1>`; $('#pbody').innerHTML = html; };
function lessonList() {
  L = null; const n = D.LESSONS.filter(l => S.lessons[l.id]).length;
  pageTo('レッスン', `<p>麻雀がまったくはじめてなら、先に<a class="gl" href="#guide">はじめてガイド</a>をどうぞ。レッスンは1〜4で対局できるようになり、9と10で点数がわかります。${n ? `いま${n}/${D.LESSONS.length}回まで終わりました。` : ''}</p><div class="grid">${D.LESSONS.map((l, i) => `<button class="item" data-a="lesson" data-v="${i}">${T([18, 31, 27, 32, 33, 13, 26, 28, 9, 4][i])}<b>${i + 1}. ${l.name}</b><span>${l.lead}</span><em>${S.lessons[l.id] ? '修了' : ''}</em></button>`).join('')}</div>`);
}
const barsHtml = b => `<div class="bars">${b.map(([n, v]) => `<div>${n}<i style="width:${v / Math.max(...b.map(x => x[1])) * 100}%"></i><span>${v}</span></div>`).join('')}</div>`;
function lessonStep(pick) {
  const l = D.LESSONS[L.i], s = l.steps[L.s], q = !!s.q, done = pick !== undefined; let ok = false, h = `<div class="prog">${l.steps.map((_, i) => `<i class="${i < L.s ? 'ok' : i === L.s ? 'now' : ''}"></i>`).join('')}</div>`;
  if (q && s.ch && !L.ord) L.ord = E.shuffle(s.ch.map((_, i) => i), Math.random);
  if (!q) h += `<div class="top">${ART.sparrow}<h2>${s.h}</h2></div>${s.tiles ? `<div class="tiles fit">${str(s.tiles)}</div>` : ''}${s.bars ? barsHtml(s.bars) : ''}<p>${gl(s.p)}</p>`;
  else {
    h += `<div class="top">${ART.sparrow}<h2>${s.q}</h2></div>`;
    const good = s.tap && D.parse(s.tap).map(x => x.k);
    if (s.tap) {
      if (s.tap2) h += `<div class="tiles fit">${str(s.tiles)}</div>`;
      ok = good.includes(pick); h += `<div class="pick">${D.parse(s.tap2 || s.tiles).filter(Boolean).map(x => `<button class="t ${done ? good.includes(x.k) ? 'ok' : pick === x.k ? 'on' : '' : ''}" data-a="lans" data-v="${x.k}" aria-label="${kindName(x.k)}">${svgT(x.k)}</button>`).join('')}</div>`;
    } else { ok = pick === s.ok; h += (s.tiles ? `<div class="tiles fit">${str(s.tiles)}</div>` : '') + `<div class="choices">${L.ord.map(i => `<button class="btn ${done ? i === s.ok ? 'ok' : i === pick ? 'ng' : '' : ''}" data-a="lans" data-v="${i}">${s.ch[i]}</button>`).join('')}</div>`; }
    if (done) { snd(ok ? 'ok' : 'ng'); h += `<p class="verdict ${ok ? '' : 'ng'}">${ok ? '正解！' : 'ざんねん。'}</p><p>${gl(s.exp)}</p>`; }
  }
  L.done = !q || done;
  h += `<div class="row">${L.s ? '<button class="btn" data-a="lprev">前へ</button>' : ''}${L.done ? `<button class="btn red" data-a="lnext">${L.s === l.steps.length - 1 ? '修了する' : '次へ'}</button>` : ''}</div>`;
  pageTo(`${L.i + 1}. ${l.name}`, `<div class="paper">${h}</div>`, 'lesson');
}
function lessonNext() {
  const l = D.LESSONS[L.i]; L.ord = null;
  if (L.s < l.steps.length - 1) { L.s++; return lessonStep(); }
  S.lessons[l.id] = 1; save(); snd('win'); const n = L.i + 1 < D.LESSONS.length;
  pageTo(l.name, `<div class="paper"><div class="top">${ART.sparrow}<h2>「${l.name}」修了！</h2></div><p>${n ? `次は「${D.LESSONS[L.i + 1].name}」です。` : '全部終わりました。あとは対局と道場で慣れるだけです。'}</p><div class="row"><button class="btn" data-a="back">一覧へ</button>${n ? `<button class="btn red" data-a="lesson" data-v="${L.i + 1}">次のレッスン</button>` : '<a class="btn red" href="#dojo" style="text-decoration:none">道場へ</a>'}</div></div>`, 'lesson');
}

/* ====================== はじめてガイド・ヘルプ ====================== */
const lab = (t, n) => `<div class="grp g${n}"><div>${str(t[0])}</div>${t[1]}</div>`;
const READ = ['イー', 'リャン', 'サン', 'スー', 'ウー', 'ロー', 'チー', 'パー', 'キュー'];
const GPAGE = {
  basic: ['きほん', () => `<div class="paper"><div class="top">${ART.sparrow}<h2>麻雀って、どんなゲーム？</h2></div><p>トランプのように、絵柄をそろえるゲームです。4人で遊び、<b>一番早くそろえた1人</b>が点をもらいます。</p><div class="flow"><div><b>1</b>1枚引く</div><div><b>2</b>1枚捨てる</div><div><b>3</b>となりの人へ</div></div><p>することは、このくり返しだけ。14枚がそろったら「あがり」です。</p></div>
  <div class="paper"><h2>そろえる形</h2><p><b>3枚組を4つ</b>と、<b>ペアを1つ</b>。これで14枚です。</p><div class="grps">${[['234m', '3枚組'], ['567p', '3枚組'], ['345s', '3枚組'], ['777z', '3枚組']].map(x => lab(x, 0)).join('')}${lab(['88p', 'ペア'], 1)}</div><h3>3枚組の作り方は2つ</h3><div class="grps">${lab(['456s', '同じ絵柄で、続き番号'], 0)}${lab(['222p', 'まったく同じ牌'], 0)}</div><h3>これは3枚組になりません</h3><div class="grps">${lab(['891m', '9と1はつながらない'], 3)}${lab(['3m4p5s', '絵柄がばらばら'], 3)}${lab(['123z', '字の牌は続かない'], 3)}</div></div>
  <div class="paper"><h2>最初に捨てる牌</h2><p>仲間ができにくい牌から、順に捨てます。</p><div class="flow"><div><span>${T(29)}</span>1枚だけの字の牌</div><div><span>${T(0)}</span>1枚だけの1や9</div><div><span>${T(15)}</span>近い数字がない牌</div></div></div>
  <div class="paper"><h2>あがり方は2つ</h2><div class="road"><div class="ok"><b>ツモ</b><span>最後の1枚を、自分で引いた。点は3人からもらいます。</span></div><div class="ok"><b>ロン</b><span>最後の1枚を、相手が捨てた。点は捨てた人からもらいます。</span></div></div></div>
  <div class="paper"><h2>もうひとつだけ、大事な決まり</h2><p>形がそろっても、<b>「役」が1つないと、あがれません。</b>役は42種類ありますが、最初は1つで十分です。</p><div class="road"><div class="ok"><b>リーチ</b><span>あと1枚で完成する時に「リーチ」と宣言する。それだけで役になります。</span></div></div><p>大事なのは、<b>相手の牌をもらわないこと</b>。ポンやチーをすると、リーチはできません。慣れてきたら、次の2つも便利です。</p><div class="grps">${lab(['234m 567p 33p', 'タンヤオ: 2〜8だけで作る'], 2)}${lab(['555z 666z 777z', '役牌: どれか1つを3枚'], 2)}</div></div>
  <div class="paper try"><div class="top">${ART.sparrow}<h2>先生と、1局やってみよう</h2></div><p>3分ほどの練習です。赤いしるしの牌を捨てていけば、必ずあがれます。</p><button class="btn red wide" data-a="guide">練習の1局を始める</button></div>`],
  tiles: ['牌の名前', () => `<div class="paper"><h2>数字の牌</h2><p>3つの絵柄に、1〜9があります。</p>${[['萬子', 'マンズ。漢字の牌', 0, 'ワン'], ['筒子', 'ピンズ。丸の牌', 9, 'ピン'], ['索子', 'ソーズ。竹の牌（1だけ鳥）', 18, 'ソー']].map(([n, y, o, e]) => `<h3>${n}<small> ${y}</small></h3><div class="names">${READ.map((r, i) => `<div>${T(o + i)}<span>${r}${e}</span></div>`).join('')}</div>`).join('')}</div>
  <div class="paper"><h2>字の牌</h2><p>続き番号にはならず、同じ牌を集めて使います。白は、四角い枠だけの牌です。</p><div class="names">${['トン', 'ナン', 'シャー', 'ペー', 'ハク', 'ハツ', 'チュン'].map((r, i) => `<div>${T(27 + i)}<span>${r}</span></div>`).join('')}</div><p class="small">どの牌も4枚ずつ、全部で136枚あります。</p></div>`],
  screen: ['画面の見方', () => `<div class="paper mapwrap">${ART.board()}<ol class="maplist">${D.SCREEN.map(([h, p]) => `<li><b>${h}</b><p>${gl(p)}</p></li>`).join('')}</ol></div>`],
  faq: ['困った時', () => `<div class="paper faq">${D.FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${gl(a)}</p></details>`).join('')}</div>`],
  words: ['ことば', () => `<div class="paper"><label class="find"><span>わからないことばを探す</span><input id="wq" type="search" placeholder="例: リーチ、あと1枚" autocomplete="off"></label><div id="wl">${wordList('')}</div></div>`],
};
function wordList(q) {
  let i = -1; const hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).toLowerCase(), key = hira(q.trim());
  return D.WORDS.map(([cat, l]) => { const hit = l.map(() => ++i).filter(n => !key || hira(WORD[n].w + ' ' + WORD[n].yomi + ' ' + WORD[n].p).includes(key)); return hit.length ? `<h3>${cat}</h3>${hit.map(n => wordHtml(WORD[n], n)).join('')}` : ''; }).join('') || '<p>見つかりませんでした。短いことばで探してみてください。</p>';
}
let gp = 'basic', hp = 'now';
const tabs = (l, on, a) => `<div class="seg tabs">${l.map(([k, n]) => `<button data-a="${a}" data-v="${k}" aria-pressed="${k === on}">${n}</button>`).join('')}</div>`;
function guidePage() { pageTo('はじめてガイド', tabs(Object.entries(GPAGE).map(([k, [n]]) => [k, n]), gp, 'gp') + GPAGE[gp][1]()); }
// 対局中のヘルプ。開いている間は対局が止まる
function helpDlg() {
  const body = hp === 'now' ? nowHtml(cur.G) : GPAGE[hp][1]();
  modal(`${tabs([['now', 'いまの場面'], ...Object.entries(GPAGE).map(([k, [n]]) => [k, n])], hp, 'help')}<div class="helpbody">${body}</div><button class="btn red wide stay" data-a="close">対局にもどる</button>`, helpDlg);
}

/* ====================== 道場 ====================== */
const DOJO = { ten: ['何点？', '翻と符から点数を出す', 13], fu: ['何符？', '刻子・待ち・雀頭を数える', 27], han: ['何翻？', '手牌から役を見つける', 32], machi: ['何待ち？', 'あがり牌を全部見つける', 20], kiru: ['何を切る？', '一番広く受ける1枚', 4] };
let Q = null; const rnd = n => Math.random() * n | 0;
function makeHand(o = {}) { // 実戦らしい形のあがり手を作る
  for (;;) {
    const used = Array(34).fill(0), sets = [], st = rnd(6), s0 = rnd(3), tri = o.tri || .32; let ok = true;
    const pk = () => { if (st === 0) { const k = rnd(27); return k % 9 === 0 || k % 9 === 8 ? k % 9 ? k - 1 : k + 1 : k; } if (st === 1 || o.flush) return !o.flush && Math.random() < .35 ? 27 + rnd(7) : s0 * 9 + rnd(9); return Math.random() < .14 ? 27 + rnd(7) : rnd(27); };
    const take = (k, n) => (used[k] += n) <= 4;
    if (st === 5 && !o.flush && Math.random() < .35) { for (const k of E.shuffle([...Array(34).keys()], Math.random).slice(0, 7)) take(k, 2); sets.push('7'); }
    else { for (let i = 0; i < 4 && ok; i++) { const k = pk(); if (k < 27 && k % 9 < 7 && Math.random() > tri) { ok = take(k, 1) && take(k + 1, 1) && take(k + 2, 1); sets.push([k, k + 1, k + 2]); } else { const n = !o.flush && Math.random() < .07 ? 4 : 3; ok = take(k, n); sets.push(Array(n).fill(k)); } } const p = pk(); ok = ok && take(p, 2); sets.push([p, p]); }
    if (!ok) continue;
    const pool = Array.from({ length: 34 }, (_, k) => E.shuffle([0, 1, 2, 3].map(i => k * 4 + i), Math.random)), melds = [], hand = [], opn = !o.flush && Math.random() < .35;
    if (sets[0] === '7') used.forEach((n, k) => { if (n) hand.push(pool[k].pop(), pool[k].pop()); });
    else sets.forEach(s => { const t = s.map(k => pool[k].pop()); if (t.length === 4) melds.push({ type: opn ? 'minkan' : 'ankan', tiles: t }); else if (t.length === 3 && opn && Math.random() < .5) melds.push({ type: s[0] === s[1] ? 'pon' : 'chi', tiles: t }); else hand.push(...t); });
    const menzen = melds.every(m => m.type === 'ankan'), left = pool.flatMap(p => p), ind = () => left[rnd(left.length)] >> 2, riichi = menzen && Math.random() < .5 ? 1 : 0;
    const w = { hand, melds, win: hand[rnd(hand.length)], tsumo: Math.random() < .4, seat: Math.random() < .3 ? 0 : 1 + rnd(3), round: rnd(2), riichi, ippatsu: false, dora: [ind()], ura: [], aka: S.set.aka };
    const res = evaluate(w); if (!res || (res.yakuman && !o.flush)) continue;
    return { w, res };
  }
}
function makeQ(m) {
  if (m === 'machi') { const hard = Q.n >= 5; for (;;) { const { w } = makeHand({ flush: hard || Math.random() < .4 }); const c = countsOf(w.hand); c[w.win >> 2]--; const own = c.slice(); w.melds.forEach(x => x.tiles.forEach(t => own[t >> 2]++)); const a = E.waits(c, w.melds.length, own); if (!a.length || (!w.melds.length && E.shantenKokushi(c) === 0)) continue; const h = w.hand.slice(); h.splice(h.indexOf(w.win), 1); if (new Set(h.map(t => t / 36 | 0)).size === 1 && a.length < 2 && Math.random() < .6) continue; return { ids: h.sort((x, y) => x - y), melds: w.melds, a, sel: [] }; } }
  if (m === 'kiru') for (;;) {
    const { w } = makeHand(); if (w.melds.length) continue; const keep = E.shuffle(w.hand.slice(), Math.random).slice(0, 14 - 2 - rnd(2)), rest = E.shuffle(Array.from({ length: 136 }, (_, i) => i).filter(i => !keep.includes(i)), Math.random), ids = keep.concat(rest.slice(0, 14 - keep.length)).sort((x, y) => x - y), c = countsOf(ids);
    if (E.shanten(c) < 1 || E.shanten(c) > 2) continue; const seen = c.slice(), list = [];
    for (const k of new Set(ids.map(t => t >> 2))) { c[k]--; const u = E.ukeire(c, 0, seen); list.push({ k, ...u }); c[k]++; }
    list.sort((x, y) => x.shanten - y.shanten || y.total - x.total); const top = list.filter(x => x.shanten === list[0].shanten && x.total === list[0].total); if (top.length > 2) continue;
    return { ids, list, a: top.map(x => x.k) };
  }
  let h; for (let i = 0; i < 60; i++) { h = makeHand({ tri: m === 'fu' ? .6 : .35 }); const r = h.res; if (m === 'fu' ? (r.fu === 30 && Math.random() < .6) || (r.han >= 5 && Math.random() < .8) : m === 'ten' ? r.han >= 5 && Math.random() < .7 : r.han === 1 && Math.random() < .5) continue; break; }
  const { w, res } = h; let l, a;
  if (m === 'ten') { l = choicesFor(res); a = l.indexOf(payText(res.pay)); }
  if (m === 'fu') { const f = [20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110], i = f.indexOf(res.fu), s = Math.max(0, Math.min(f.length - 4, i - rnd(4))); l = f.slice(s, s + 4).map(x => x + '符'); a = l.indexOf(res.fu + '符'); }
  if (m === 'han') { const s = Math.max(1, res.han - rnd(4)); l = [0, 1, 2, 3].map(i => s + i + '翻'); a = l.indexOf(res.han + '翻'); }
  return { w, res, l, a };
}
function dojoList() {
  Q = null;
  pageTo('点数道場', `<p>1回10問。まちがえた理由までその場でわかります。</p><div class="grid">${Object.entries(DOJO).map(([m, [n, d, k]]) => { const r = S.dojo[m]; return `<button class="item" data-a="dojo" data-v="${m}">${T(k)}<b>${n}</b><span>${d}</span><em>${r ? '最高 ' + r.best + '/10' : ''}</em></button>`; }).join('')}</div><div class="paper"><h3>おすすめの順番</h3><p>「何待ち？」と「何を切る？」で手の形に慣れてから、「何翻？」「何符？」「何点？」へ。翻が数えられれば、点数の8割は決まります。</p></div>`);
}
const dojoStart = m => { Q = { m, n: 0, log: [] }; Q.q = makeQ(m); dojoShow(); };
function dojoShow(pick) {
  const q = Q.q, m = Q.m, done = pick !== undefined; let ok = false, h = `<div class="prog">${Array.from({ length: 10 }, (_, i) => `<i class="${i < Q.log.length ? Q.log[i] ? 'ok' : 'ng' : i === Q.n ? 'now' : ''}"></i>`).join('')}</div>`, ex = '';
  if (m === 'machi') {
    ok = done && q.sel.length === q.a.length && q.a.every(k => q.sel.includes(k));
    const used = [...new Set(q.ids.map(t => t >> 2))], pal = Array.from({ length: 34 }, (_, k) => k).filter(k => q.a.includes(k) || used.some(u => k === u || (k >= 27 ? u >= 27 : u < 27 && (k / 9 | 0) === (u / 9 | 0))));
    h += `<h2>待ちを全部選んでください</h2><div class="tiles fit" ${fitN(q.ids.length + q.melds.reduce((s, m) => s + m.tiles.length, 0), q.melds.length)}>${q.ids.map(t => Tid(t, '', false)).join('')}${q.melds.map(x => GAP + meldHtml(x, false)).join('')}</div><div class="pick">${pal.map(k => `<button class="t ${done ? q.a.includes(k) ? q.sel.includes(k) ? 'ok' : 'miss' : q.sel.includes(k) ? 'on' : '' : q.sel.includes(k) ? 'on' : ''}" data-a="dsel" data-v="${k}" aria-pressed="${q.sel.includes(k)}" aria-label="${kindName(k)}">${svgT(k)}</button>`).join('')}</div>${done ? '' : '<button class="btn red wide" data-a="dans" data-v="0">これで答える</button>'}`;
    if (done) ex = `<p>待ちは${q.a.length}種類。${q.a.map(k => kindName(k)).join('、')}です。</p>` + q.a.map(k => { const c = countsOf(q.ids); c[k]++; const d = E.decompose(c, 4 - q.melds.length)[0]; return `<div class="tiles fit">${T(k, 'win')}${GAP}${d ? d.sets.map(s => (s.run ? [0, 1, 2].map(i => T(s.k + i)).join('') : T(s.k).repeat(3)) + GAP).join('') + T(d.pair).repeat(2) : '七対子の形'}</div>`; }).join('');
  } else if (m === 'kiru') {
    ok = done && q.a.includes(pick);
    h += `<h2>何を切りますか？</h2><p>${steps(q.list[0].shanten, false)}。次に進む牌が一番多くなる1枚を選びましょう。</p><div class="pick">${q.ids.map(t => `<button class="t ${done ? q.a.includes(t >> 2) ? 'ok' : pick === t >> 2 ? 'on' : '' : ''}" data-a="dans" data-v="${t >> 2}" aria-label="${kindName(t >> 2)}">${svgT(t >> 2)}</button>`).join('')}</div>`;
    if (done) { const row = x => `<div class="cand">${T(x.k)}<div>${steps(x.shanten, false)}・受け入れ<b>${x.total}枚</b><div class="tiles">${x.list.map(u => T(u.k)).join('')}</div></div></div>`, mine = q.list.find(x => x.k === pick); ex = row(q.list[0]) + (ok ? '' : row(mine)) + (!ok && mine.shanten > q.list[0].shanten ? '<p>選んだ牌を切ると、テンパイが1歩遠くなります。</p>' : ''); }
  } else {
    ok = done && pick === q.a;
    h += `<h2>${DOJO[m][0]}</h2><div class="tiles fit" ${fitW(q.w)}>${handHtml(q.w)}</div>${situHtml(q.w)}${m === 'ten' && !done ? Q.hint ? `<p><b>${q.res.han}翻${q.res.fu}符</b>（${q.res.yaku.map(y => y.name).join('・')}）</p>` : '<button class="btn line" data-a="dhint">翻と符を見る</button>' : ''}${m === 'fu' ? '<p class="small">赤い枠があがり牌です。</p>' : ''}<div class="choices">${q.l.map((x, i) => `<button class="btn ${done ? i === q.a ? 'ok' : i === pick ? 'ng' : '' : ''}" data-a="dans" data-v="${i}">${x}</button>`).join('')}</div>`;
    if (done) ex = explain(q.res, m === 'fu' ? null : q.w);
  }
  if (done) { snd(ok ? 'ok' : 'ng'); Q.log.push(ok); h = h.replace('class="now"', `class="${ok ? 'ok' : 'ng'}"`) + `<p class="verdict ${ok ? '' : 'ng'}">${ok ? '正解！' : 'ざんねん。'}</p><button class="btn red wide" data-a="dnext">${Q.n === 9 ? '結果を見る' : '次の問題'}</button>${ex}`; }
  Q.done = done; pageTo(DOJO[m][0] + ` ${Q.n + 1}/10`, `<div class="paper">${h}</div>`, 'dojo');
}
function dojoNext() {
  Q.n++; Q.hint = false;
  if (Q.n < 10) { Q.q = makeQ(Q.m); dojoShow(); scrollTo(0, 0); return; }
  const g = Q.log.filter(Boolean).length, r = S.dojo[Q.m] || { best: 0, plays: 0 }, rec = g > r.best; S.dojo[Q.m] = { best: Math.max(g, r.best), plays: r.plays + 1 }; save(); snd('win');
  pageTo(DOJO[Q.m][0], `<div class="paper"><div class="top">${ART.sparrow}<h2>10問中 ${g}問正解</h2></div><div class="prog">${Q.log.map(x => `<i class="${x ? 'ok' : 'ng'}"></i>`).join('')}</div><p>${rec && r.plays ? '自己ベスト更新！' : ''}${g >= 9 ? '免許皆伝です。' : g >= 6 ? 'いい調子。もう一回で定着します。' : '解説を読みながらくり返せば、必ず伸びます。'}</p><div class="row"><button class="btn" data-a="back">ほかの練習</button><button class="btn red" data-a="dojo" data-v="${Q.m}">もう10問</button></div></div>`, 'dojo'); scrollTo(0, 0);
}

/* ====================== 役図鑑・早見表 ====================== */
let yf = 'all', tb = { d: false, t: false, h: 2, f: 30 };
function yakuPage() {
  const F = { all: 'すべて', first: 'まず覚える', open: '鳴いてOK', got: 'あがった' }, ids = Object.keys(YAKU).filter(id => yf === 'all' || (yf === 'first' ? D.YAKU_INFO[id][1] === 3 : yf === 'open' ? YAKU[id][2] : S.yaku[id])), n = Object.keys(YAKU).filter(id => S.yaku[id]).length;
  const cardY = id => { const [nm, c, o] = YAKU[id], [yomi, , desc, tp] = D.YAKU_INFO[id]; return `<article class="yaku"><header><b>${nm}</b>${yomi !== nm ? `<span>${yomi}</span>` : ''}<i>${c >= 13 ? '役満' : c + '翻'}${o === 0 ? '・門前のみ' : o < c ? `・鳴くと${o >= 13 ? '役満' : o + '翻'}` : ''}</i></header><div class="tiles" ${fitW(D.example(id))}>${handHtml(D.example(id))}</div><p>${desc}</p><p class="tip">${tp}</p>${S.yaku[id] ? `<div class="got">${S.yaku[id]}回あがりました</div>` : ''}</article>`; };
  const g = [[1, '1翻'], [2, '2翻'], [3, '3翻'], [6, '6翻'], [13, '役満']];
  pageTo('役図鑑', `<p>あがった役 ${n}/${Object.keys(YAKU).length}</p><div class="seg" style="color:var(--ink)">${Object.entries(F).map(([k, v]) => `<button data-a="yf" data-v="${k}" aria-pressed="${yf === k}">${v}</button>`).join('')}</div>${ids.length ? g.map(([h, t]) => { const l = ids.filter(id => YAKU[id][1] === h); return l.length ? `<h2>${t}</h2><div class="grid">${l.map(cardY).join('')}</div>` : ''; }).join('') : '<div class="paper"><h3>まだありません</h3><p>対局であがると、その役がここに集まります。</p></div>'}`);
}
function tablePage() {
  const cell = (h, f) => (f === 20 && (!tb.t || h < 2)) || (f === 25 && (h < 2 || (tb.t && h < 3))) || (f === 110 && h === 1 && tb.t) ? null : E.payment(E.basePoints(h, f).base, tb.d, tb.t);
  if (!cell(tb.h, tb.f)) { tb.h = 2; tb.f = 30; }
  const show = p => p.ron || (p.all ? p.all + '<br>オール' : p.fromChild + '<br>' + p.fromDealer), b = E.basePoints(tb.h, tb.f), pay = E.payment(b.base, tb.d, tb.t);
  const lim = [['満貫 5翻', 5], ['跳満 6〜7', 6], ['倍満 8〜10', 8], ['三倍満 11〜', 11], ['役満', 13]].map(([n, h]) => [n, E.payment(E.basePoints(h, 30).base, tb.d, tb.t).total]);
  const seg = (k, a) => `<div class="seg">${a.map(([v, t]) => `<button data-a="tb" data-v='["${k}",${v}]' aria-pressed="${tb[k] === v}">${t}</button>`).join('')}</div>`;
  pageTo('点数早見表', `<div class="grid two"><div class="paper"><div class="row">${seg('d', [[false, '子'], [true, '親']])}${seg('t', [[false, 'ロン'], [true, 'ツモ']])}</div>
  <table><thead><tr><th>符</th>${[1, 2, 3, 4].map(h => `<th>${h}翻</th>`).join('')}</tr></thead><tbody>${[20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110].map(f => `<tr><th>${f}</th>${[1, 2, 3, 4].map(h => { const p = cell(h, f); return p ? `<td class="${f === 30 || f === 40 ? 'key' : ''}"><button data-a="cell" data-v="[${h},${f}]" aria-pressed="${tb.h === h && tb.f === f}">${show(p)}</button></td>` : '<td class="no">なし</td>'; }).join('')}</tr>`).join('')}</tbody></table>
  <p class="small">黄色の30符と40符だけで、ほとんどのあがりをカバーできます。${tb.t && !tb.d ? '上が子、下が親の支払いです。' : ''}</p></div>
  <div class="grid" style="grid-template-columns:minmax(0,1fr);align-content:start"><div class="paper"><h3>${tb.h}翻${tb.f}符の計算</h3><div class="big">${payText(pay)}</div><div class="calc">${calcText({ han: tb.h, fu: tb.f, base: b.base, limit: b.limit, pay, dealer: tb.d, tsumo: tb.t })}</div></div>
  <div class="paper"><h3>5翻から上は、符を数えない</h3>${barsHtml(lim)}${tb.t ? '<p class="small">ツモの合計点です。</p>' : ''}</div>
  <div class="paper"><h3>符の数え方</h3><div class="list">${[['どのあがりも', 20], ['門前でロン', 10], ['ツモ（平和は除く）', 2], ['嵌張・辺張・単騎待ち', 2], ['雀頭が役牌', 2], [T(13).repeat(3) + ' ポンした刻子', 2], [T(13).repeat(3) + ' 手の中の刻子', 4], [T(27).repeat(3) + ' 1・9・字牌なら', '2倍'], [T(27).repeat(4) + ' カンなら、さらに', '4倍']].map(([a, v]) => `<div><span>${a}</span><b>${typeof v === 'number' ? v + '符' : v}</b></div>`).join('')}<div class="sum"><span>足したら10の位へ切り上げ</span><b>例 32→40符</b></div></div><p class="small">例外は3つ。平和ツモは20符、七対子は25符、鳴いた平和形のロンは30符です。</p></div></div></div>`);
}

/* ====================== 画面の切りかえと操作 ====================== */
const PAGES = { guide: guidePage, lesson: lessonList, dojo: dojoList, yaku: yakuPage, table: tablePage };
function route() {
  if (location.hash !== '#play') endGuide();
  const h = location.hash.slice(1), v = h === 'play' && S.save ? 'play' : PAGES[h] ? 'page' : 'home';
  run++; ui.pend = null; closePop(); closeModal(); for (const s of ['home', 'play', 'page']) $('#' + s).hidden = s !== v;
  if (v === 'play') playLoop(); else if (v === 'page') PAGES[h](); else home();
  scrollTo(0, 0);
}
const ACT = {
  close: () => { closeModal(); }, home: () => { closeModal(); if (location.hash === '#home') route(); else location.hash = 'home'; }, back: () => route(),
  guide: () => { closeModal(); startGuide(); }, gp: v => { gp = v; guidePage(); }, help: v => { hp = v; helpDlg(); },
  first: () => { Object.assign(S.set, { len: 1, cpu: 'easy', coach: 'full', quiz: 'off', words: 'easy' }); save(); newDlg(); },
  word: v => pop(wordHtml(WORD[v], +v)), wordx: closePop, yk: v => { const [yomi, , desc, tp] = D.YAKU_INFO[v]; pop(`<div class="word"><b>${YAKU[v][0]}</b>${yomi !== YAKU[v][0] ? `<span>${yomi}</span>` : ''}<p>${gl(desc)}</p><p class="small">${tp}</p></div><div class="tiles fit" ${fitW(D.example(v))}>${handHtml(D.example(v))}</div>`); },
  new: newDlg, start: () => { closeModal(); startGame(); }, again: () => { closeModal(); startGame(); }, resume: goPlay, opts: optDlg,
  set: v => { const [k, x] = JSON.parse(v); S.set[k] = x; save(); applySet(); if (ui.pend && k === 'coach') ui.hint = x === 'full'; draw(); if (modalFn) { const y = $('#modal .card').scrollTop; modalFn(); $('#modal .card').scrollTop = y; } },
  tile: v => { if (ui.pend && ui.pend.v.req === 'turn') discard(+v); },
  act: v => { if (!ui.pend) return; const a = JSON.parse(v); if (a.a === 'pass') ui.msg = ''; ui.pend.res(a); },
  riichi: () => { ui.riichi = !ui.riichi; ui.sel = -1; draw(); }, hint: () => { ui.hint = true; draw(); },
  nocall: () => { ui.noCall = !ui.noCall; if (ui.noCall && ui.pend && ui.pend.v.req === 'react' && !ui.pend.v.opts.ron) ui.pend.res({ a: 'pass' }); else draw(); }, undo,
  more: () => modal(sideHtml(cur.G) + '<button class="btn red wide" data-a="close">閉じる</button>'),
  quiz: v => { const ok = ui.ch.l[+v] === payText(cur.r.wins[ui.wi].res.pay); snd(ok ? 'ok' : 'ng'); showWin(ui.wi, false, +v); }, skipquiz: () => showWin(ui.wi, false), next,
  lesson: v => { L = { i: +v, s: 0 }; lessonStep(); scrollTo(0, 0); }, lans: v => { if (!L.done) lessonStep(+v); }, lnext: lessonNext, lprev: () => { L.s--; L.ord = null; lessonStep(); },
  dojo: v => { dojoStart(v); scrollTo(0, 0); }, dans: v => { if (!Q.done) dojoShow(+v); }, dnext: dojoNext, dhint: () => { Q.hint = true; dojoShow(); },
  dsel: v => { if (Q.done) return; const s = Q.q.sel, i = s.indexOf(+v); if (i < 0) s.push(+v); else s.splice(i, 1); dojoShow(); },
  install: async () => { const p = inst; inst = null; $('#install').hidden = true; if (p) p.prompt(); },
  yf: v => { yf = v; yakuPage(); }, tb: v => { const [k, x] = JSON.parse(v); tb[k] = x; tablePage(); }, cell: v => { [tb.h, tb.f] = JSON.parse(v); tablePage(); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || !b.dataset.a) return; if (b.tagName === 'A') e.preventDefault(); ACT[b.dataset.a](b.dataset.v); });
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('#word').hidden) closePop(); else if (modalFn) closeModal(); });
document.addEventListener('input', e => { if (e.target.id === 'wq') $('#wl').innerHTML = wordList(e.target.value); });
addEventListener('hashchange', route);
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(draw, 80); });
// ホーム画面への追加（Android の Chrome が対応しているときだけボタンを出す）と、圏外でも遊べるようにする準備
let inst = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; $('#install').hidden = false; });
addEventListener('appinstalled', () => { inst = null; $('#install').hidden = true; });
if (!window.claude && 'serviceWorker' in navigator && location.protocol.startsWith('http')) addEventListener('load', async () => {
  try {
    await navigator.serviceWorker.register('sw.js'); await document.fonts.ready;
    const reg = await navigator.serviceWorker.ready; // 1回目の訪問で読んだ文字の形も保存しておく
    reg.active.postMessage(performance.getEntriesByType('resource').map(r => r.name).filter(u => /^https:\/\/fonts\./.test(u)));
  } catch { /* 保存できない環境でも遊べる */ }
});
$('#sprite').innerHTML = ART.sprite(); applySet();
// 新しい版が出てページが入れかわっても、対局中ならそのまま続ける
const hot = window.claude?.hot, boot = d => { if (d && d.playing && S.save && location.hash !== '#play') location.hash = 'play'; else route(); };
hot?.snapshot?.(() => ({ playing: !$('#play').hidden }));
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
