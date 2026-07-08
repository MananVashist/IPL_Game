"""
audit_purse.py  —  A1 audit (context.md Part 7.3.1)

For every franchise:
  1. Squad MEMBERSHIP must equal the team HTML roster (count + names).
     (HTML = who is on the squad; auction_price.txt = price.)
  2. Squad salary sum must not exceed the mode purse cap => remaining purse >= 0.

Read-only. Prints a report; exits 1 if any franchise fails either check.
"""
import os, re, sys
from bs4 import BeautifulSoup

_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_ROOT = os.path.dirname(_SCRIPT_DIR)
def _p(*parts): return os.path.join(_ROOT, *parts)

TEAMS = ["CSK","MI","RCB","KKR","GT","SRH","DC","PBKS","RR","LSG"]
PURSE_CAP = 130.0   # IPL 2027 real auction cap (2025:120 -> 2026:125 -> 2027:130)
DATA_JS = _p("src","Data.js")

# HTML spelling -> Data.js name, for same-player spelling drift (must match resync).
HTML_ALIAS = {"N. Tilak Varma": "Tilak Varma"}

def html_names(team):
    path = _p("public","teamhtmls",f"{team}.html")
    if not os.path.exists(path):
        return None
    with open(path,"r",encoding="utf-8") as f:
        soup = BeautifulSoup(f.read(),"html.parser")
    names = []
    seen = set()
    for a in soup.find_all("a", attrs={"data-player_name": True}):
        n = a.get("data-player_name","").strip()
        n = HTML_ALIAS.get(n, n)
        if n and n not in seen:
            seen.add(n); names.append(n)
    return names

def parse_squads():
    """team -> list of (id, name, salary, overseas), grouped by ACTUAL array
    placement in SQUADS_BASE_DATA (NOT id prefix — players may be relocated
    across teams by the HTML resync while keeping their original id)."""
    lines = open(DATA_JS,"r",encoding="utf-8").read().split("\n")
    start = next(i for i,l in enumerate(lines) if "export const SQUADS_BASE_DATA" in l)
    depth = 0
    pat = re.compile(r'P\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*([0-9.]+)\s*,\s*(true|false)')
    head = re.compile(r'^\s*([A-Z]{2,4})\s*:\s*\[')
    out = {t: [] for t in TEAMS}
    cur = None
    for i in range(start, len(lines)):
        depth += lines[i].count("{") - lines[i].count("}")
        hm = head.match(lines[i])
        if hm and hm.group(1) in TEAMS:
            cur = hm.group(1); continue
        pm = pat.search(lines[i])
        if pm and cur:
            pid, name, role, salary, overseas = pm.groups()
            out[cur].append((pid, name, float(salary), overseas == "true"))
        if i > start and depth == 0:
            break
    return out

def main():
    squads = parse_squads()
    fails = 0
    print(f"{'TEAM':5} {'HTML':>4} {'SQUAD':>5} {'SAL':>7} {'PURSE':>7}  STATUS")
    print("-"*60)
    detail = []
    for t in TEAMS:
        hn = html_names(t)
        sq = squads.get(t, [])
        sq_names = [s[1] for s in sq]
        sal = round(sum(s[2] for s in sq), 2)
        purse = round(PURSE_CAP - sal, 2)
        problems = []
        if hn is None:
            problems.append("HTML missing")
            hcount = 0
        else:
            hcount = len(hn)
            hset, sset = set(hn), set(sq_names)
            extra = sset - hset      # in squad, NOT in HTML  (illegal seed, e.g. Tom Banton)
            # squad legally trims HTML rosters >25 down to the max, so squad size
            # should equal min(HTML, 25); every squad player must still be in HTML.
            if len(sq) > 25:
                problems.append(f"OVER MAX 25: {len(sq)}")
            elif len(sq) != min(hcount, 25):
                problems.append(f"count {len(sq)} != min(HTML {hcount},25)")
            if extra:
                problems.append(f"NOT-in-HTML: {sorted(extra)}")
        if purse < 0:
            problems.append(f"NEGATIVE PURSE {purse}")
        status = "OK" if not problems else "FAIL"
        if problems: fails += 1
        print(f"{t:5} {hcount:>4} {len(sq):>5} {sal:>7} {purse:>7}  {status}")
        if problems:
            detail.append((t, problems))
    print("-"*60)
    for t, probs in detail:
        print(f"\n[{t}]")
        for p in probs:
            print(f"   - {p}")
    print(f"\n{fails} of {len(TEAMS)} franchises FAILED.")
    sys.exit(1 if fails else 0)

if __name__ == "__main__":
    main()
