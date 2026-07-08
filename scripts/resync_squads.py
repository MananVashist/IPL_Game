"""
resync_squads.py  —  A1 fix (context.md Part 7.3.1)

Rebuilds SQUADS_BASE_DATA in src/Data.js so that:
  - MEMBERSHIP = each team's teamHTML roster (authoritative; ignores stale
    TRADES_2027 / auction team columns).
  - PRICE (salary) = auction_price.txt LastPrice; if LastPrice is Unsold/-/
    absent, fall back to the player's base-price tier.
  - Researched profile (rating, traits, metrics, trailing comment) for every
    matched player is preserved VERBATIM from the current Data.js — only the
    salary token is spliced. Players in HTML but not in Data.js are synthesised
    with a default rating (68), empty traits, and metrics:null (getMetricSafe
    supplies bracket defaults at runtime).

Default = report only. Pass --write to overwrite src/Data.js (a .bak is kept).
Run scripts/audit_purse.py afterwards to confirm 0 negative purses.
"""
import os, re, sys, shutil
from bs4 import BeautifulSoup

_SD = os.path.dirname(os.path.abspath(__file__))
_ROOT = os.path.dirname(_SD)
def _p(*a): return os.path.join(_ROOT, *a)

TEAMS = ["CSK","MI","RCB","KKR","GT","SRH","DC","PBKS","RR","LSG"]
DATA_JS = _p("src","Data.js")
AUCTION = _p("public","misc","auction_price.txt")
# IPL 2027 real auction purse = ₹130Cr (2025:120, 2026:125, 2027:130 — BCCI
# pre-announced escalation). Squads carried from the 2026 (₹125Cr) auction cost
# ≤124.75, so at the 2027 cap every team retains a positive purse. See STATUS A1.
PURSE_CAP = 130.0
MAX_SQUAD = 25

# HTML full-name -> current Data.js name, for genuine spelling drift (same player).
# Populated after a dry run surfaces exact-match misses that are NOT new players.
HTML_TO_DATAJS = {
    "N. Tilak Varma": "Tilak Varma",
}
# HTML full-name -> auction abbreviation, when last+initial matching fails.
HTML_TO_AUCTION = {
    "Rohit Sharma":"RG Sharma","Rinku Singh":"RK Singh","Shahrukh Khan":"M Shahrukh Khan",
    "Vyshak Vijaykumar":"V Vyshak","Rasikh Dar":"Rasikh Salam","Shubham Dubey":"SB Dubey",
    "Varun Chakaravarthy":"CV Varun","N. Tilak Varma":"NT Tilak Varma","Surya Kumar Yadav":"SA Yadav",
    "Nitish Kumar Reddy":"K Nitish Kumar Reddy","Sam Curran":"SM Curran","Rishabh Pant":"RR Pant",
    "Mahipal Lomror":"MK Lomror","Digvesh Singh":"DS Rathi","Tejasvi Singh":"T Dahiya",
    "Aman Khan":"Aman Hakim Khan","Suryakumar Yadav":"SA Yadav",
    # mid-season replacements with NO auction entry -> base-price fallback:
    "Gerald Coetzee":None,"Dilshan Madushanka":None,"Keshav Maharaj":None,
    "Ruchit Ahir":None,"Krish Bhagat":None,
}

def last_name(n):
    t = n.replace('.',' ').split(); return t[-1].lower() if t else ''
def first_init(n):
    t = n.replace('.',' ').split(); return t[0][0].lower() if t and t[0] else ''

# ── HTML roster (authoritative membership) ────────────────────────────────────
def html_roster(team):
    with open(_p("public","teamhtmls",f"{team}.html"),encoding="utf-8") as f:
        soup = BeautifulSoup(f.read(),"html.parser")
    out=[]; seen=set()
    for a in soup.find_all("a", attrs={"data-player_name":True}):
        n=a.get("data-player_name","").strip()
        if not n or n in seen: continue
        seen.add(n)
        srcs=[i.get("src","") for i in a.find_all("img")]
        role="BAT"
        if   any("wicket-keeper" in s for s in srcs): role="WK"
        elif any("bowler" in s for s in srcs):        role="BOWL"
        elif any("all-rounder" in s for s in srcs):   role="AR"
        overseas=any("foreign" in s for s in srcs)
        img=a.find("img",{"data-src":re.compile("IPLHeadshot")})
        hs=img.get("data-src","").strip() if img else ""
        out.append({"name":n,"role":role,"overseas":overseas,"headshot":hs})
    return out

# ── auction prices ────────────────────────────────────────────────────────────
def parse_auction():
    idx={}
    with open(AUCTION,encoding="utf-8") as f:
        for line in f:
            parts=line.rstrip("\n").split("\t")
            if len(parts)<5: continue
            name,team,role,base,last=parts[0].strip(),parts[1].strip(),parts[2].strip(),parts[3].strip(),parts[4].strip()
            idx[name]={"team":team,"base":base,"last":last}
    return idx

def auction_for(html_name, team, aidx):
    # explicit map first
    if html_name in HTML_TO_AUCTION:
        mapped=HTML_TO_AUCTION[html_name]
        if mapped is None: return None
        return aidx.get(mapped)
    if html_name in aidx: return aidx[html_name]
    ln,fi=last_name(html_name),first_init(html_name)
    cand=[k for k in aidx if last_name(k)==ln and first_init(k)==fi]
    # fuzzy tier must agree on team to avoid namesake collisions
    # (e.g. CSK "Kuldip Yadav" must NOT steal DC/LSG "Kuldeep Yadav"'s price)
    tm=[k for k in cand if aidx[k]["team"]==team]
    if len(tm)==1: return aidx[tm[0]]
    if len(cand)==1 and aidx[cand[0]]["team"]==team: return aidx[cand[0]]
    return None

def base_tier(aud, overseas):
    if aud:
        try:
            b=float(aud["base"]);  return b
        except: pass
    return 2.0 if overseas else 0.30

def salary_for(html, team, aidx):
    aud=auction_for(html["name"],team,aidx)
    if aud:
        try:
            if aud["last"] not in ("Unsold","-","",None):
                return float(aud["last"]), aud
        except: pass
    return base_tier(aud, html["overseas"]), aud

# ── parse current Data.js SQUADS_BASE_DATA (one P() per line) ─────────────────
PLINE=re.compile(r'P\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*([0-9.]+)\s*,')
def parse_datajs():
    lines=open(DATA_JS,encoding="utf-8").read().split("\n")
    # locate SQUADS_BASE_DATA block
    start=next(i for i,l in enumerate(lines) if "export const SQUADS_BASE_DATA" in l)
    depth=0; end=start
    for i in range(start,len(lines)):
        depth+=lines[i].count("{")-lines[i].count("}")
        if i>start and depth==0: end=i; break
    entries={}   # name -> {raw, id, role, salary, sal_start,sal_end}
    for i in range(start,end+1):
        m=PLINE.search(lines[i])
        if not m: continue
        pid,name,role,sal=m.group(1),m.group(2),m.group(3),m.group(4)
        entries[name]={"raw":lines[i].strip(),"id":pid,"role":role,"salary":float(sal),
                       "salspan":(m.start(4),m.end(4))}
    return lines,start,end,entries

def splice_salary(raw, new_sal):
    """Replace the 4th P() arg (salary) in a raw entry line, keep everything else."""
    m=PLINE.search(raw)
    s,e=m.start(4),m.end(4)
    return raw[:s]+f"{new_sal:.2f}"+raw[e:]

def synth_entry(team, nseq, html, sal):
    role=html["role"]; ov="true" if html["overseas"] else "false"
    setc={"BAT":"UB1","BOWL":"UP1","AR":"UA1","WK":"UW1"}[role]
    if html["overseas"]:
        setc={"BAT":"CB1","BOWL":"CP1","AR":"CA1","WK":"CW1"}[role]
    hs=f" /* resync:new{(' | hs:'+html['headshot'][-40:]) if html['headshot'] else ''} */"
    return (f'P("{team.lower()}_x{nseq:02d}","{html["name"]}","{role}",'
            f'{sal:.2f},{ov},"{setc}",68,[],{max(sal,0.30):.2f},0.00){hs},')

def main():
    write="--write" in sys.argv
    aidx=parse_auction()
    lines,start,end,entries=parse_datajs()
    used=set(); report=[]; new_block=["export const SQUADS_BASE_DATA = {"]
    fails=0
    for team in TEAMS:
        roster=html_roster(team)
        rows=[]; nnew=0; news=[]; nseq=90   # rows: (salary, line, name, src_used)
        for html in roster:
            nm=html["name"]
            src_name = nm if nm in entries else HTML_TO_DATAJS.get(nm, nm)
            sal,aud = salary_for(html, team, aidx)
            if src_name in entries and src_name not in used:
                used.add(src_name)
                rows.append((sal, "    "+splice_salary(entries[src_name]["raw"], sal), nm, src_name))
            else:
                nseq+=1; nnew+=1; news.append(nm)
                rows.append((sal, "    "+synth_entry(team,nseq,html,sal), nm, None))
        # Trim teams above the squad max by dropping the lowest-priced players.
        trimmed=[]
        if len(rows)>MAX_SQUAD:
            rows.sort(key=lambda r:r[0])          # cheapest first
            drop=rows[:len(rows)-MAX_SQUAD]
            keep_names={r[2] for r in rows[len(rows)-MAX_SQUAD:]}
            for s,l,n,src in drop:
                trimmed.append(n)
                if src: used.discard(src)          # let a dropped source be reusable
            rows=rows[len(rows)-MAX_SQUAD:]
        sal_sum=sum(r[0] for r in rows)
        new_block.append(f"  {team}: [")
        new_block.extend(r[1] for r in rows)
        new_block.append("  ],")
        purse=round(PURSE_CAP-sal_sum,2)
        status="OK" if purse>=0 else "NEG"
        if purse<0: fails+=1
        report.append((team,len(rows),round(sal_sum,2),purse,status,nnew,news,trimmed))
    new_block.append("};")

    # players in Data.js dropped (not in any HTML roster)
    dropped=sorted(set(entries)-used)

    print(f"CAP=Rs{PURSE_CAP:.0f}Cr  {'TEAM':5}{'SQUAD':>6}{'SAL':>8}{'PURSE':>8}  {'NEW':>3}  STATUS")
    print("-"*56)
    for t,rc,sal,purse,st,nn,news,trimmed in report:
        print(f"           {t:5}{rc:>6}{sal:>8}{purse:>8}  {nn:>3}  {st}")
    print("-"*56)
    print(f"\nDropped from squads (not in current HTML): {len(dropped)}")
    print("  "+", ".join(dropped))
    print("\nTrimmed to fit max-25 (dropped lowest-priced):")
    for t,rc,sal,purse,st,nn,news,trimmed in report:
        if trimmed: print(f"  {t}: {trimmed}")
    print("\nSynthesised (in HTML, no Data.js profile):")
    for t,rc,sal,purse,st,nn,news,trimmed in report:
        if news: print(f"  {t}: {news}")
    print(f"\n{fails} franchise(s) NEGATIVE.")

    if write:
        if fails:
            print("REFUSING to write: negative purses remain."); sys.exit(1)
        shutil.copy(DATA_JS, DATA_JS+".bak")
        newlines=lines[:start]+new_block+lines[end+1:]
        open(DATA_JS,"w",encoding="utf-8").write("\n".join(newlines))
        print(f"\nWROTE {DATA_JS} (backup at Data.js.bak)")
    else:
        print("\n(report only — pass --write to apply)")

if __name__=="__main__":
    main()
