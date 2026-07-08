"""
update_data_js.py
-----------------
Reads data/player_db.json and injects metrics into each P() constructor
in src/Data.js by adding a 12th argument: the metrics object.

The P() constructor in Data.js must accept an optional 12th param.
This script adds it without touching any other part of Data.js.

Run from project root: python scripts/update_data_js.py
"""

import json
import re
import os
import shutil
from datetime import datetime

# ── Config ────────────────────────────────────────────────────────────────────
DATA_JS_PATH = os.path.join("src", "Data.js")
DB_PATH      = os.path.join("data", "player_db.json")
BACKUP_DIR   = "data"

# ── Load player_db ────────────────────────────────────────────────────────────
with open(DB_PATH, encoding="utf-8") as f:
    player_db = json.load(f)

print(f"Loaded {len(player_db)} player profiles")

# ── Read Data.js ──────────────────────────────────────────────────────────────
with open(DATA_JS_PATH, "r", encoding="utf-8") as f:
    content = f.read()

# ── Backup Data.js before modifying ──────────────────────────────────────────
ts     = datetime.now().strftime("%Y%m%d_%H%M%S")
backup = os.path.join(BACKUP_DIR, f"Data_backup_{ts}.js")
shutil.copy2(DATA_JS_PATH, backup)
print(f"Backed up Data.js → {backup}")

# ── Find and update each P() call ────────────────────────────────────────────
# Match P() with 10 or 11 arguments (11th is optional imageUrl)
# We replace with same args + metrics as 12th

PLAYER_RE = re.compile(
    r'P\(\s*'
    r'"([^"]+)"\s*,\s*'            # 1: id — string like "csk_01"
    r'"([^"]+)"\s*,\s*'            # 2: name
    r'"([^"]+)"\s*,\s*'            # 3: role
    r'([\d.]+)\s*,\s*'             # 4: salary
    r'(true|false)\s*,\s*'         # 5: overseas
    r'"([^"]+)"\s*,\s*'            # 6: setCat
    r'(\d+)\s*,\s*'                # 7: rating
    r'(\[(?:"[^"]*"(?:\s*,\s*"[^"]*")*\s*|)\])\s*,\s*'  # 8: traits[]
    r'([\d.]+)\s*,\s*'             # 9: basePrice
    r'([\d.]+)'                    # 10: projectedSalary
    r'(?:\s*,\s*"([^"]*)")?'       # 11: imageUrl (optional)
    r'(?:\s*,\s*\{[^}]*(?:\{[^}]*\}[^}]*)?\})?'  # 12: existing metrics (replaced)
    r'\s*\)'
    r'(\s*/\*[^*]*\*/)?',          # 13: trailing comment (preserved)
    re.MULTILINE | re.DOTALL
)

updated   = 0
skipped   = 0
not_found = []

def make_metrics_js(entry):
    """Serialise the metrics dict as compact JS object."""
    m = entry.get("metrics", {})
    badges = entry.get("auction_badges", {"strengths": [], "weaknesses": []})

    pv = m.get("pace_vs", {})
    sv = m.get("spin_vs", {})
    bw = m.get("bowling", {})

    return (
        "{"
        f"pace_vs:{{swing:{pv.get('swing',6)},bouncer:{pv.get('bouncer',6)},"
        f"line_and_length:{pv.get('line_and_length',6)},yorker:{pv.get('yorker',6)},"
        f"slower_ball:{pv.get('slower_ball',6)}}},"
        f"spin_vs:{{turn:{sv.get('turn',6)},bounce:{sv.get('bounce',6)},"
        f"googly_doosra:{sv.get('googly_doosra',6)},drift:{sv.get('drift',6)},"
        f"topspin:{sv.get('topspin',6)}}},"
        f"bowling:{{swing:{bw.get('swing',6)},bouncer:{bw.get('bouncer',6)},"
        f"yorker:{bw.get('yorker',6)},line_and_length:{bw.get('line_and_length',6)},"
        f"slower_ball:{bw.get('slower_ball',6)},turn:{bw.get('turn',6)},"
        f"bounce_bowl:{bw.get('bounce_bowl',6)},googly_doosra_bowl:{bw.get('googly_doosra_bowl',6)},"
        f"drift_bowl:{bw.get('drift_bowl',6)},topspin_bowl:{bw.get('topspin_bowl',6)}}},"
        f"control:{m.get('control',6)},aggression:{m.get('aggression',6)},"
        f"consistency:{m.get('consistency',6)},"
        f"auction_badges:{json.dumps(badges)}"
        "}"
    )

def replace_match(m):
    global updated, skipped
    name      = m.group(2)
    image_url = m.group(11) or ""
    image_arg = f', "{image_url}"' if image_url else ""
    comment   = m.group(12) or ""   # preserve /* ... */ comment

    if name not in player_db:
        not_found.append(name)
        skipped += 1
        return m.group(0)  # leave unchanged

    metrics_js = make_metrics_js(player_db[name])
    updated += 1

    return (
        f'P("{m.group(1)}", "{name}", "{m.group(3)}", {m.group(4)}, '
        f'{m.group(5)}, "{m.group(6)}", {m.group(7)}, {m.group(8)}, '
        f'{m.group(9)}, {m.group(10)}{image_arg}, {metrics_js}){comment}'
    )

new_content = PLAYER_RE.sub(replace_match, content)

# ── Write updated Data.js ─────────────────────────────────────────────────────
with open(DATA_JS_PATH, "w", encoding="utf-8") as f:
    f.write(new_content)

print(f"\n✓ Data.js updated")
print(f"  Players updated : {updated}")
print(f"  Players skipped : {skipped}")
if not_found:
    print(f"  Not in player_db: {not_found[:20]}")
print(f"\nNext step: update P() constructor in Data.js to accept metrics as 12th param")
print("Add to P() function: const [id,name,role,salary,overseas,setCat,rating,traits,basePrice,projectedSalary,imageUrl,metrics] = arguments")