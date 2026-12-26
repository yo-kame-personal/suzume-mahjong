"""PyPI の mahjong ライブラリと点数計算を突き合わせる。
実行: node tests/gen_hands.js | uv run --with mahjong python tests/crosscheck.py
"""

import json
import sys
from collections import Counter

from mahjong.constants import EAST, NORTH, SOUTH, WEST
from mahjong.hand_calculating.hand import HandCalculator
from mahjong.hand_calculating.hand_config import HandConfig, OptionalRules
from mahjong.meld import Meld

WINDS = [EAST, SOUTH, WEST, NORTH]
TYPES = {"chi": Meld.CHI, "pon": Meld.PON, "ankan": Meld.KAN, "minkan": Meld.KAN}
calc = HandCalculator()
rows = json.load(sys.stdin)
bad: list[tuple] = []
seen: Counter[str] = Counter()
for row in rows:
    w, e = row["w"], row["e"]
    rules = OptionalRules(
        has_open_tanyao=True, has_aka_dora=True, has_double_yakuman=False, kiriage=False
    )
    cfg = HandConfig(
        is_tsumo=w["tsumo"],
        is_riichi=bool(w["riichi"]),
        is_ippatsu=bool(w["ippatsu"]),
        is_haitei=w["last"] and w["tsumo"],
        is_houtei=w["last"] and not w["tsumo"],
        player_wind=WINDS[w["seat"]],
        round_wind=WINDS[w["round"]],
        options=rules,
    )
    melds = [Meld(TYPES[m["type"]], sorted(m["tiles"]), opened=m["type"] != "ankan") for m in w["melds"]]
    tiles = sorted(w["hand"] + [t for m in w["melds"] for t in m["tiles"]])
    res = calc.estimate_hand_value(
        tiles, w["win"], melds=melds, dora_indicators=[k * 4 for k in w["dora"]], config=cfg
    )
    if res.error:
        if e is not None:
            bad.append((w, e, res.error))
        continue
    if e is None:
        bad.append((w, e, str(res), [str(y) for y in res.yaku]))
        continue
    seen.update(e["yaku"])
    pay, cost = e["pay"], res.cost
    if w["tsumo"]:
        mine = (pay.get("all") or pay["fromDealer"], pay.get("all") or pay["fromChild"])
    else:
        mine = (pay["ron"], 0)
    if mine != (cost["main"], cost["additional"]) or (not e["yakuman"] and (e["han"], e["fu"]) != (res.han, res.fu)):
        bad.append((w, e, str(res), dict(cost), [str(y) for y in res.yaku]))
print(f"checked {len(rows)} hands, mismatches {len(bad)}")
print("yaku coverage:", dict(seen.most_common()))
for b in bad[:6]:
    print(b)
sys.exit(bool(bad))
