"""
inject_2026_stats.py  —  A3 (context.md §1.5)

Parses public/misc/IPL_2026_Stats.html (3rd engineTable, two <tr> per player:
data2 stat line + note team line) and injects real ipl26Runs/ipl26Wkts/ipl26Mat
fields into every matched src/Data.js player. Unmatched players stay null — NO
fabrication (§1.6). Adds the 3 fields to the P() constructor.

Matching: current team (array placement) + surname, disambiguated by first
initial, with a global-unique surname fallback for players who changed teams
since 2026. Reports match rate + unmatched names.

Report-only unless --write (keeps Data.js.bak2). Idempotent (skips calls that
already carry the 3 stat args).
"""
import os, re, sys, shutil
from bs4 import BeautifulSoup

_SD = os.path.dirname(os.path.abspath(__file__)); _ROOT = os.path.dirname(_SD)
def _p(*a): return os.path.join(_ROOT, *a)
DATA_JS = _p("src","Data.js")
STATS   = _p("public","misc","IPL_2026_Stats.html")
TEAMS   = ["CSK","MI","RCB","KKR","GT","SRH","DC","PBKS","RR","LSG"]
TEAM_FULL2CODE = {
    "Chennai Super Kings":"CSK","Mumbai Indians":"MI","Royal Challengers Bengaluru":"RCB",
    "Royal Challengers Bangalore":"RCB","Kolkata Knight Riders":"KKR","Gujarat Titans":"GT",
    "Sunrisers Hyderabad":"SRH","Delhi Capitals":"DC","Punjab Kings":"PBKS",
    "Rajasthan Royals":"RR","Lucknow Super Giants":"LSG",
}
# Verified same-player aliases: Data.js name -> ESPN stats name. Each confirmed
# by team + identity against the parsed table (handles ESPN abbreviation/spelling
# and surname collisions the heuristics can't disambiguate). NO guesses here.
ESPN_ALIAS = {
    "Rohit Sharma":"RG Sharma", "Raghu Sharma":"RS Sharma", "Rinku Singh":"RK Singh",
    "Varun Chakaravarthy":"CV Varun", "Rasikh Dar":"Rasikh Salam",
    "Smaran Ravichandran":"R Smaran", "Vyshak Vijaykumar":"V Vyshak",
    "Shahbaz Ahamad":"Shahbaz Ahmed", "Surya Kumar Yadav":"SA Yadav",
    "Dasun Shanaka":"MD Shanaka", "Sai Sudharsan":"B Sai Sudharsan",
    "Nitish Kumar Reddy":"K Nitish Kumar Reddy", "Nitish Rana":"N Rana",
    "Tilak Varma":"NT Tilak Varma",
}
def last_name(n):  t=n.replace('.',' ').split(); return t[-1].lower() if t else ''
def first_init(n): t=n.replace('.',' ').split(); return t[0][0].lower() if t and t[0] else ''
def first_tok(n):  t=n.replace('.',' ').split(); return t[0].lower() if t else ''
def to_int(s):
    try: return int(s)
    except: return None

def parse_stats():
    soup = BeautifulSoup(open(STATS,encoding="utf-8").read(),"html.parser")
    rows = soup.find_all("table")[2].find_all("tr")
    recs = []  # {name, team_code, runs, wkts, mat}
    pending = None
    for r in rows:
        cls = r.get("class",[])
        cells = [td.get_text(strip=True) for td in r.find_all("td")]
        if "data2" in cls and len(cells) >= 7:
            pending = {"name":cells[0], "mat":to_int(cells[1]),
                       "runs":to_int(cells[2]), "wkts":to_int(cells[6])}
        elif "note" in cls and pending:
            team_full = r.get_text(strip=True).strip("()").strip()
            pending["team"] = TEAM_FULL2CODE.get(team_full)
            recs.append(pending); pending = None
    return recs

def match(name, team, recs):
    # Tier 0: verified explicit alias
    if name in ESPN_ALIAS:
        tgt = ESPN_ALIAS[name]
        m = [r for r in recs if r["name"]==tgt]
        if m: return m[0]
    ln, fi = last_name(name), first_init(name)
    tcand = [r for r in recs if r.get("team")==team]
    # Tier 1: exact full-name within team
    ex = [r for r in tcand if r["name"].lower()==name.lower()]
    if len(ex)==1: return ex[0]
    # Tier 2: team + surname + first-initial (both must agree). Surname-only is
    #   too loose — it wrongly grabbed same-surname players NOT in the stats
    #   (e.g. "Aman Khan" stealing Sarfaraz's "SN Khan"). ESPN extra-initial
    #   cases (B Sai Sudharsan, NT Tilak Varma) are handled by ESPN_ALIAS above.
    tc = [r for r in tcand if last_name(r["name"])==ln and first_init(r["name"])==fi]
    if len(tc)==1: return tc[0]
    return None

PCALL = re.compile(r'P\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*"([^"]+)"')
def topargs(l):
    s=l.index('P(')+2; P=1;B=0;S=0;i=s;args=1
    while P>0 and i<len(l):
        c=l[i]
        if c=='(':P+=1
        elif c==')':P-=1
        elif c=='{':B+=1
        elif c=='}':B-=1
        elif c=='[':S+=1
        elif c==']':S-=1
        elif c==',' and P==1 and B==0 and S==0:args+=1
        i+=1
    return args, i-1   # arg count, index of P's closing ')'

def main():
    write = "--write" in sys.argv
    recs = parse_stats()
    print(f"Parsed {len(recs)} stat rows (teams resolved: {sum(1 for r in recs if r.get('team'))}).")

    lines = open(DATA_JS,encoding="utf-8").read().split("\n")
    # locate SQUADS_BASE_DATA + FREE_AGENTS regions and current team per line
    region=False; cur=None
    head=re.compile(r'^\s*([A-Z]{2,4})\s*:\s*\[')
    matched=0; total=0; unmatched=[]; newlines=[]
    for ln_ in lines:
        # constructor: add 3 params
        if ln_.strip().startswith("function P(") and "ipl26Runs" not in ln_:
            ln_ = ln_.replace(",projectedSalary,metrics)", ",projectedSalary,metrics,ipl26Runs,ipl26Wkts,ipl26Mat)")
        if "export const SQUADS_BASE_DATA" in ln_: region="squad"
        elif "export const FREE_AGENTS" in ln_: region="fa"
        elif "export const DEFAULT_LINEUPS" in ln_ or "export const AUCTION_SETS" in ln_: region=False
        hm = head.match(ln_)
        if region=="squad" and hm and hm.group(1) in TEAMS: cur=hm.group(1)
        pm = PCALL.search(ln_)
        if region and pm and "P(" in ln_:
            name = pm.group(2)
            team = cur if region=="squad" else None
            total += 1
            na, close = topargs(ln_)
            if na >= 12:  # already has stats -> idempotent skip
                newlines.append(ln_); continue
            rec = match(name, team, recs) if (team or region=="fa") else None
            if rec and (rec["runs"] is not None or rec["wkts"] is not None or rec["mat"] is not None):
                matched += 1
                r = "null" if rec["runs"] is None else str(rec["runs"])
                w = "null" if rec["wkts"] is None else str(rec["wkts"])
                m = "null" if rec["mat"]  is None else str(rec["mat"])
                pre = ",null" if na==10 else ""     # supply missing metrics slot for synth calls
                ln_ = ln_[:close] + f"{pre},{r},{w},{m}" + ln_[close:]
            else:
                if team: unmatched.append(f"{team}:{name}")
        newlines.append(ln_)

    # add return fields to constructor block
    out=[]
    for l in newlines:
        out.append(l)
        if l.strip().startswith("metrics: metrics || null,"):
            indent = l[:len(l)-len(l.lstrip())]
            out.append(f"{indent}ipl26Runs: ipl26Runs ?? null, ipl26Wkts: ipl26Wkts ?? null, ipl26Mat: ipl26Mat ?? null,")

    print(f"\nSquad/FA P() calls: {total} | matched 2026 stats: {matched} | unmatched: {len(unmatched)}")
    print("Unmatched (stay null):")
    for u in unmatched: print("  ", u)

    if write:
        shutil.copy(DATA_JS, DATA_JS+".bak2")
        open(DATA_JS,"w",encoding="utf-8").write("\n".join(out))
        print(f"\nWROTE {DATA_JS} (backup Data.js.bak2)")
    else:
        print("\n(report only — pass --write to apply)")

if __name__=="__main__":
    main()
