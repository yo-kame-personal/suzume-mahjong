/* 牌とキャラクターの絵（すべてSVG） */
(function (root) {
'use strict';
const B = '#1f4e9c', R = '#cf2f22', G = '#15734a', K = '#1c2126', F = `font-family="'Shippori Mincho B1','Hiragino Mincho ProN','Yu Mincho',serif" font-weight="800" text-anchor="middle"`;
const ring = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * .68}" fill="#fffaf0"/><circle cx="${x}" cy="${y}" r="${r * .4}" fill="${c}"/>`;
const PIN = [null, null,
  [[30, 23, 11.5, G], [30, 57, 11.5, B]], [[15, 18, 9.5, B], [30, 40, 9.5, R], [45, 62, 9.5, G]],
  [[17, 22, 10.5, B], [43, 22, 10.5, G], [17, 58, 10.5, G], [43, 58, 10.5, B]],
  [[15, 20, 9.5, B], [45, 20, 9.5, G], [30, 40, 9.5, R], [15, 60, 9.5, G], [45, 60, 9.5, B]],
  [[18, 17, 9.5, G], [42, 17, 9.5, G], [18, 42, 9.5, R], [42, 42, 9.5, R], [18, 63, 9.5, R], [42, 63, 9.5, R]],
  [[13, 14, 7.4, G], [30, 21, 7.4, G], [47, 28, 7.4, G], [19, 47, 8.3, R], [41, 47, 8.3, R], [19, 66, 8.3, R], [41, 66, 8.3, R]],
  [14, 31.5, 49, 66.5].flatMap(y => [[19, y, 8, B], [41, y, 8, B]]),
  [[16, G], [40, R], [64, B]].flatMap(([y, c]) => [13, 30, 47].map(x => [x, y, 8, c]))];
const stick = (x, y, h, c, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-3.6" y="${-h / 2}" width="7.2" height="${h}" rx="3.4" fill="${c}"/><rect x="-4.6" y="-1.6" width="9.2" height="3.2" rx="1.6" fill="${c}"/><path d="M0 ${-h / 2 + 3}V-3M0 3V${h / 2 - 3}" stroke="#fffaf0" stroke-width="1.5" stroke-linecap="round" opacity=".75"/></g>`;
const col = (xs, y, h, c) => xs.map((x, i) => stick(x, y, h, Array.isArray(c) ? c[i] : c)).join('');
const SOU = [null, null,
  stick(30, 23, 28, G) + stick(30, 57, 28, B), stick(30, 23, 28, G) + col([17, 43], 57, 28, B), col([17, 43], 23, 28, [G, B]) + col([17, 43], 57, 28, [B, G]),
  col([14, 46], 23, 28, [G, B]) + stick(30, 40, 28, R) + col([14, 46], 57, 28, [B, G]), col([13, 30, 47], 23, 28, G) + col([13, 30, 47], 57, 28, B),
  stick(30, 16, 19, R) + col([13, 30, 47], 39, 19, [G, B, G]) + col([13, 30, 47], 63, 19, [G, B, G]),
  col([11, 49], 23, 28, G) + stick(24, 24, 24, G, 28) + stick(36, 24, 24, G, -28) + col([11, 49], 57, 28, B) + stick(24, 56, 24, B, -28) + stick(36, 56, 24, B, 28),
  [17, 40, 63].map(y => col([13, 30, 47], y, 19, [G, R, B])).join('')];
const BIRD = `<path d="M22 56C10 60 8 70 9 73C18 74 27 68 31 60Z" fill="${B}"/><path d="M16 60C10 65 8 70 9 73" stroke="${R}" stroke-width="2.5" fill="none"/><path d="M18 42C16 26 28 14 40 17C49 19 51 29 47 36C49 50 40 62 29 61C21 60 18 52 18 42Z" fill="${G}"/><path d="M22 40C24 52 33 56 41 50C38 40 30 35 22 40Z" fill="${B}"/><path d="M26 44C30 49 34 50 38 48" stroke="#fffaf0" stroke-width="1.6" fill="none"/><path d="M47 24L56 28L47 31Z" fill="${R}"/><circle cx="41" cy="25" r="3.4" fill="#fffaf0"/><circle cx="41.6" cy="25" r="1.7" fill="${K}"/><path d="M34 17C32 10 36 7 38 8C38 11 39 14 40 17Z" fill="${R}"/><path d="M30 61V72M36 60V72M26 73H40" stroke="${R}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
function face(k, red) {
  const n = k % 9 + 1, recolor = s => red ? s.replaceAll(B, R).replaceAll(G, R) : s;
  let a;
  if (k < 9) a = `<text x="30" y="37" font-size="33" ${F} fill="${red ? R : K}">${'一二三四五六七八九'[k]}</text><text x="30" y="70" font-size="31" ${F} fill="${R}">萬</text>`;
  else if (k < 18) a = n === 1 ? `<circle cx="30" cy="40" r="23" fill="${G}"/><circle cx="30" cy="40" r="18.5" fill="#fffaf0"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(d => `<ellipse cx="30" cy="28" rx="4.2" ry="6.5" fill="${B}" transform="rotate(${d} 30 40)"/>`).join('')}<circle cx="30" cy="40" r="7.5" fill="${R}"/><circle cx="30" cy="40" r="3" fill="#fffaf0"/>` : recolor(PIN[n].map(p => ring(...p)).join(''));
  else if (k < 27) a = n === 1 ? BIRD : recolor(SOU[n]);
  else if (k === 31) a = `<rect x="11" y="13" width="38" height="54" rx="4" fill="none" stroke="${B}" stroke-width="3.4"/><rect x="17" y="19" width="26" height="42" rx="2" fill="none" stroke="${B}" stroke-width="1.5"/>`;
  else a = `<text x="30" y="57" font-size="47" ${F} fill="${k === 32 ? G : k === 33 ? R : K}">${'東南西北白發中'[k - 27]}</text>`;
  if (k < 27) a += `<text class="num" x="8" y="14" font-size="15" font-family="Zen Kaku Gothic New,sans-serif" font-weight="900" text-anchor="middle" fill="#8a2be2" stroke="#fffaf0" stroke-width="4" paint-order="stroke" style="fill:${K}">${n}</text>`;
  return a;
}
const sprite = () => { let s = ''; for (let k = 0; k < 34; k++) s += `<symbol id="t${k}" viewBox="0 0 60 80">${face(k)}</symbol>`; for (const k of [4, 13, 22]) s += `<symbol id="t${k}r" viewBox="0 0 60 80">${face(k, true)}</symbol>`; return `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${s}</svg>`; };

const eye = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1c2126"/><circle cx="${x + r * .35}" cy="${y - r * .35}" r="${r * .35}" fill="#fff"/>`;
// すずめ先生
const sparrow = `<path d="M16 100C12 66 26 44 50 44S88 66 84 100Z" fill="#a4592f"/><path d="M30 100C28 78 36 66 50 66S72 78 70 100Z" fill="#fff3df"/><circle cx="50" cy="40" r="31" fill="#a4592f"/><path d="M19 40C19 20 33 9 50 9S81 20 81 40C72 27 60 27 50 34C40 27 28 27 19 40Z" fill="#7c3b1c"/><path d="M50 34C41 27 26 30 22 44C24 60 37 68 50 68S76 60 78 44C74 30 59 27 50 34Z" fill="#fff3df"/><ellipse cx="28" cy="50" rx="6.5" ry="5.5" fill="#3a2620"/><ellipse cx="72" cy="50" rx="6.5" ry="5.5" fill="#3a2620"/>${eye(38, 42, 4.6)}${eye(62, 42, 4.6)}<path d="M43 48L50 45L57 48L50 57Z" fill="#f0a51e"/><path d="M43 48L50 50L57 48" stroke="#a65f05" stroke-width="1.6" fill="none"/><path d="M39 64L50 71L61 64L62 74L50 73L38 74Z" fill="#d93a26"/>`;
const tanuki = `<path d="M14 100C14 74 28 62 50 62S86 74 86 100Z" fill="#8a6748"/><circle cx="24" cy="22" r="12" fill="#6b4c33"/><circle cx="76" cy="22" r="12" fill="#6b4c33"/><circle cx="24" cy="23" r="6" fill="#e8c9a2"/><circle cx="76" cy="23" r="6" fill="#e8c9a2"/><ellipse cx="50" cy="46" rx="36" ry="32" fill="#a98260"/><path d="M50 40C42 30 20 34 19 48C20 60 38 60 46 52ZM50 40C58 30 80 34 81 48C80 60 62 60 54 52Z" fill="#4b3423"/><ellipse cx="50" cy="60" rx="15" ry="12" fill="#f3e0c4"/>${eye(36, 46, 4.6)}${eye(64, 46, 4.6)}<circle cx="36" cy="46" r="6.5" fill="none" stroke="#f3e0c4" stroke-width="1.5"/><circle cx="64" cy="46" r="6.5" fill="none" stroke="#f3e0c4" stroke-width="1.5"/><ellipse cx="50" cy="55" rx="5" ry="3.6" fill="#1c2126"/><path d="M43 62Q50 69 57 62" stroke="#1c2126" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M50 6C58 2 68 6 68 12C60 16 52 14 50 6Z" fill="#4b9a4e"/>`;
const crane = `<path d="M20 100C20 82 32 74 50 74S80 82 80 100Z" fill="#f7f4ee"/><path d="M42 84C38 70 38 60 42 50H60C62 62 62 72 58 84Z" fill="#23282d"/><circle cx="50" cy="38" r="26" fill="#f7f4ee"/><path d="M27 28C30 14 40 9 50 9S70 14 73 28C62 22 38 22 27 28Z" fill="#d93a26"/><path d="M26 44C30 58 40 64 50 64C40 56 36 50 34 42Z" fill="#23282d"/><path d="M74 44C70 58 60 64 50 64C60 56 64 50 66 42Z" fill="#23282d"/>${eye(40, 38, 3.8)}${eye(60, 38, 3.8)}<path d="M34 32L43 34M66 32L57 34" stroke="#23282d" stroke-width="2" stroke-linecap="round"/><path d="M45 44H55L50 66Z" fill="#c9a227"/><path d="M50 44V64" stroke="#8c6d10" stroke-width="1.2"/>`;
const fox = `<path d="M16 100C16 78 30 66 50 66S84 78 84 100Z" fill="#e08a2c"/><path d="M36 100C36 84 42 76 50 76S64 84 64 100Z" fill="#fff6e6"/><path d="M14 6L42 24L20 44Z" fill="#e08a2c"/><path d="M86 6L58 24L80 44Z" fill="#e08a2c"/><path d="M20 15L34 25L23 35Z" fill="#5a2e10"/><path d="M80 15L66 25L77 35Z" fill="#5a2e10"/><path d="M16 38C18 22 34 18 50 18S82 22 84 38C80 58 62 74 50 76C38 74 20 58 16 38Z" fill="#ee9b3b"/><path d="M18 46C30 44 42 50 50 62C58 50 70 44 82 46C76 62 60 74 50 76C40 74 24 62 18 46Z" fill="#fff6e6"/><path d="M29 43Q36 36 42 43M58 43Q64 36 71 43" stroke="#1c2126" stroke-width="3.2" fill="none" stroke-linecap="round"/><ellipse cx="50" cy="68" rx="5" ry="3.8" fill="#1c2126"/>`;
const av = s => `<svg viewBox="0 0 100 100" aria-hidden="true">${s}</svg>`;
// 店先の絵
const scene = () => {
  const T = (k, x, y, w, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${w / 60})"><rect x="-1" y="8" width="66" height="82" rx="8" fill="#062f34" opacity=".45"/><rect x="0" y="0" width="60" height="88" rx="8" fill="#e9a420"/><rect x="0" y="0" width="60" height="81" rx="8" fill="#e6dcc6"/><rect x="0" y="0" width="60" height="78" rx="8" fill="#fffaf0"/><svg width="60" height="78" viewBox="0 0 60 80"><use href="#t${k}"/></svg></g>`;
  const panel = (c, i) => `<path d="M${i * 80} 0H${i * 80 + 79}V${118 + (i % 2) * 5}Q${i * 80 + 40} ${128 + (i % 2) * 5} ${i * 80} ${118 + (i % 2) * 5}Z" fill="${i % 2 ? '#cf3421' : '#dd402b'}"/><path d="M${i * 80 + 62} 0H${i * 80 + 79}V${118 + (i % 2) * 5}L${i * 80 + 68} 122Z" fill="#b32a19" opacity=".55"/><text x="${i * 80 + 39}" y="88" font-size="56" text-anchor="middle" fill="#fffaf0" font-family="'Dela Gothic One','Hiragino Kaku Gothic StdN',sans-serif">${c}</text>`;
  return `<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMin meet" role="img" aria-label="すずめ雀荘。のれんの下で、すずめ先生が大きな麻雀牌の上に立っている">
  <defs><linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a4148"/><stop offset="1" stop-color="#137079"/></linearGradient><linearGradient id="lamp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd769"/><stop offset="1" stop-color="#f0ab1f"/></linearGradient></defs>
  <rect x="-400" width="1200" height="400" fill="url(#wall)"/><circle cx="200" cy="212" r="122" fill="#f2b632"/><circle cx="200" cy="212" r="104" fill="#ffd05a"/>
  ${[24, 376].map(x => `<path d="M${x} 110V158" stroke="#062f34" stroke-width="3"/><rect x="${x - 20}" y="156" width="40" height="56" rx="18" fill="url(#lamp)"/><path d="M${x - 19} 172H${x + 19}M${x - 20} 184H${x + 20}M${x - 19} 196H${x + 19}" stroke="#c9820c" stroke-width="1.5"/><rect x="${x - 12}" y="152" width="24" height="7" rx="2" fill="#1c2126"/><rect x="${x - 12}" y="209" width="24" height="7" rx="2" fill="#1c2126"/>`).join('')}
  <path d="M-400 340H800V400H-400Z" fill="#7a3416"/><path d="M-400 340H800V350H-400Z" fill="#a24a22"/>
  ${T(18, 28, 256, 68, -7)}${T(32, 298, 246, 68, 6)}${T(9, 92, 262, 64, 2)}${T(0, 238, 262, 64, -3)}${T(33, 158, 246, 84, 0)}
  <g transform="translate(142 142) scale(1.16)"><path d="M20 74C2 66 -4 48 4 38C10 52 18 58 27 60Z" fill="#7c3b1c"/><path d="M80 74C98 66 106 44 98 32C92 48 84 56 73 60Z" fill="#7c3b1c"/>${sparrow}</g>
  <path d="M144 252Q200 268 258 252L254 262Q200 274 148 262Z" fill="#fffaf0" opacity="0"/>
  <rect x="-400" y="0" width="1200" height="9" fill="#5b2611"/>${[...'すずめ雀荘'].map(panel).join('')}<rect x="-400" y="0" width="1200" height="9" fill="#5b2611"/></svg>`;
};
// 画面の見方（番号は guide.js の SCREEN と同じ）
const board = () => {
  const t = (k, x, y, w) => `<svg x="${x}" y="${y}" width="${w}" height="${w * 4 / 3}" viewBox="0 0 60 80"><rect width="60" height="80" rx="8" fill="#fffaf0"/><use href="#t${k}"/></svg>`;
  const no = (n, x, y) => `<circle cx="${x}" cy="${y}" r="12" fill="#f2b632" stroke="#1c2126" stroke-width="2"/><text x="${x}" y="${y + 5.5}" font-size="15" font-weight="900" text-anchor="middle" fill="#1c2126">${n}</text>`;
  const back = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#e9a420"/>`, ten = [...Array(10).keys()];
  const pond = [27, 9, 8, 33, 19].map((k, i) => t(k, 104 + i * 19, 205, 17)).join('');
  const face = (c, x, y) => `<svg x="${x}" y="${y}" width="36" height="36" viewBox="0 0 100 100">${c}</svg>`;
  return `<svg class="board-map" viewBox="0 0 320 452" role="img" aria-label="対局画面の図。番号の説明は下にあります">
  <rect width="320" height="452" rx="14" fill="#0a4148"/><rect x="12" y="10" width="296" height="274" rx="8" fill="#137079" stroke="#7a3416" stroke-width="5"/>
  ${ten.map(i => back(100 + i * 12, 18, 10.5, 15) + back(20, 85 + i * 12, 15, 10.5) + back(285, 85 + i * 12, 15, 10.5)).join('')}
  <rect x="112" y="100" width="96" height="92" rx="8" fill="#062f34"/><text x="160" y="124" font-size="17" font-weight="900" text-anchor="middle" fill="#fffaf0">東1局</text><text x="138" y="150" font-size="12" text-anchor="middle" fill="#a9d3d4">ドラ</text>${t(5, 156, 133, 18)}<text x="160" y="179" font-size="12" text-anchor="middle" fill="#a9d3d4">残り70枚</text>
  ${face(sparrow, 50, 206)}<text x="68" y="254" font-size="11" font-weight="700" text-anchor="middle" fill="#fffaf0">東 あなた</text><text x="68" y="268" font-size="12" font-weight="900" text-anchor="middle" fill="#fffaf0">25000</text>${face(tanuki, 234, 206)}${face(crane, 234, 42)}${face(fox, 50, 42)}${pond}
  <rect x="12" y="294" width="296" height="42" rx="8" fill="#fffaf0"/>${face(sparrow, 18, 297)}<text x="62" y="320" font-size="13" font-weight="700" fill="#1c2126">おすすめは 北 です。</text>
  <rect x="116" y="346" width="88" height="30" rx="8" fill="#f2b632"/><text x="160" y="366" font-size="14" font-weight="900" text-anchor="middle" fill="#1c2126">リーチ</text>
  ${[1, 2, 3, 13, 14, 15, 24, 24, 31, 30].map((k, i) => t(k, 14 + i * 29.3, 396, 27.5)).join('')}<path d="M284 385H298L291 394Z" fill="#ff6a50"/>
  ${no(1, 22, 392) + no(2, 206, 222) + no(3, 112, 104) + no(4, 192, 142) + no(5, 104, 252) + no(6, 300, 300) + no(7, 212, 352)}</svg>`;
};
root.ART = { sprite, scene, board, av, chars: [av(sparrow), av(tanuki), av(crane), av(fox)], sparrow: av(sparrow) };
})(this);
