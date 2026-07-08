"""
extract_xi.py (FIXED)
Reads src/Data.js and extracts top 11 players by rating from each team.
Fix: uses bracket-depth counting to find SQUADS_BASE_DATA blocks,
     searches from after SQUADS_BASE_DATA to skip DEFAULT_LINEUPS,
     and handles quoted strings inside traits[] correctly.
"""
import json, re, os

DATA_JS_PATH = os.path.join("src", "Data.js")
OUTPUT_DIR   = "data"
XI_OUT       = os.path.join(OUTPUT_DIR, "xi_players.json")
BENCH_OUT    = os.path.join(OUTPUT_DIR, "bench_players.json")
os.makedirs(OUTPUT_DIR, exist_ok=True)

with open(DATA_JS_PATH, "r", encoding="utf-8") as f:
    raw = f.read()

def extract_team_block(raw, team, start_from=0):
    marker = f'  {team}: ['
    start  = raw.find(marker, start_from)
    if start == -1:
        return None
    bracket_start = raw.find('[', start)
    depth = 0
    for i in range(bracket_start, len(raw)):
        if raw[i] == '[':   depth += 1
        elif raw[i] == ']':
            depth -= 1
            if depth == 0:
                return raw[bracket_start+1:i]
    return None

PLAYER_RE = re.compile(
    r'P\(\s*'
    r'"([^"]+)"\s*,\s*'
    r'"([^"]+)"\s*,\s*'
    r'"([^"]+)"\s*,\s*'
    r'([\d.]+)\s*,\s*'
    r'(true|false)\s*,\s*'
    r'"([^"]+)"\s*,\s*'
    r'(\d+)\s*,\s*'
    r'(\[(?:"[^"]*"(?:\s*,\s*"[^"]*")*\s*|)\])\s*,\s*'
    r'([\d.]+)\s*,\s*'
    r'([\d.]+)'
    r'(?:\s*,\s*"([^"]*)")?'
    r'(?:\s*/\*[^*]*\*/)?'
    r'\s*\)',
    re.MULTILINE
)

TEAMS = ["CSK","MI","RCB","KKR","GT","SRH","DC","PBKS","RR","LSG"]
squads_start = raw.find('export const SQUADS_BASE_DATA')
all_xi, all_bench = [], []

for team in TEAMS:
    block = extract_team_block(raw, team, squads_start)
    if not block:
        print(f"WARNING: No block for {team}"); continue
    players = []
    for pm in PLAYER_RE.finditer(block):
        traits_raw = pm.group(8).strip()[1:-1]
        traits = [t.strip().strip('"') for t in traits_raw.split(',') if t.strip().strip('"')]
        players.append({
            "id": pm.group(1), "name": pm.group(2), "role": pm.group(3),
            "salary": float(pm.group(4)), "overseas": pm.group(5)=="true",
            "setCat": pm.group(6), "rating": int(pm.group(7)), "traits": traits,
            "basePrice": float(pm.group(9)), "projectedSalary": float(pm.group(10)),
            "imageUrl": pm.group(11) or "", "team": team,
        })
    if not players:
        print(f"WARNING: No players for {team}"); continue
    players.sort(key=lambda p: p["rating"], reverse=True)
    xi, bench = players[:11], players[11:]
    print(f"{team}: {len(players)} total → XI:{len(xi)} Bench:{len(bench)}")
    for p in xi:
        print(f"  {p['rating']:>3}  {p['name']:<30} {p['role']}")
    all_xi.extend(xi); all_bench.extend(bench)

with open(XI_OUT,   "w", encoding="utf-8") as f: json.dump(all_xi,    f, indent=2, ensure_ascii=False)
with open(BENCH_OUT,"w", encoding="utf-8") as f: json.dump(all_bench, f, indent=2, ensure_ascii=False)
print(f"\n✓ XI: {len(all_xi)} → {XI_OUT}")
print(f"✓ Bench: {len(all_bench)} → {BENCH_OUT}")