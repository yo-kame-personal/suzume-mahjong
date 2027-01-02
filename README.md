# すずめ雀荘

役と点数を覚えながら遊べる、4人打ちリーチ麻雀。HTML / CSS / JavaScript だけで動く（ビルド不要）。

- はじめてガイド: 図で見るきほん、牌の名前、画面の見方、困った時、ことば辞典（56語）
- 練習の1局: 先生のとおりに打つと、リーチしてあがるところまで体験できる（約3分）
- 対局中のヘルプ: いま何をする場面か、手の組み分け、あがりまでに足りないもの
- 対局: CPU 3人と、1局・東風戦・半荘。待った、つづきから、コーチの助言つき
- 点数クイズ: だれかがあがるたびに点数を4択で答え、計算過程と、惜しくもつかなかった役の理由を確認する
- レッスン10回 / 点数道場5種 / 役図鑑42役 / 点数早見表

**遊ぶ: https://yo-kame-personal.github.io/suzume-mahjong/**

スマホ（縦・横）とPCに対応。スマホでは「ホーム画面に追加」でアプリのように使え、一度開けば圏外でも遊べる。
記録はブラウザの localStorage に残る（端末ごと）。

## 構成

| ファイル | 役割 |
|---|---|
| `js/engine.js` | 向聴数・待ち・役・符・点数の計算 |
| `js/near.js` | 惜しくもつかなかった役と、その理由 |
| `js/game.js` | 局の進行（generator）、CPUの判断、コーチの分析 |
| `js/data.js` | 役図鑑・レッスン・はじめての解説の文章 |
| `js/guide.js` | はじめてガイド・練習の1局・ことば辞典の文章 |
| `js/art.js` | 牌とキャラクターのSVG |
| `js/app.js` | 画面と操作 |
| `sw.js` / `manifest.webmanifest` | 圏外対応とホーム画面への追加。ファイルを増やしたら `sw.js` の `FILES` にも足す |

判断の記録から局を再現する仕組みなので、`playHand` の進行順を変えると途中保存が合わなくなる。
練習の1局は配牌を決めうち（`GUIDE_SEED`）にしているので、進行順や `decide` の判断を変えたら `tests/guide.js` で確かめ、必要なら配牌を選び直す。

## 確認

```sh
node tests/data.js        # 役図鑑の例が本当にその役か
node tests/guide.js       # 練習の1局があがりまで進むか、手の組み分け、ことば辞典
node tests/gen_hands.js | node tests/near.js   # 惜しい役の理由が正しいか
node tests/run.js 60      # CPU同士の対局（牌・点棒の整合、局の再現）
node tests/gen_hands.js | uv run --with mahjong python tests/crosscheck.py   # 既存ライブラリと点数を照合
uv run --with playwright python tests/smoke.py /tmp/shots                    # ブラウザ通し確認
```
