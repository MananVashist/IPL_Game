"""
resync_from_auction.py  —  #3 fix (auction_price.txt is the source of truth)

Rebuilds SQUADS_BASE_DATA in src/Data.js so that:
  - MEMBERSHIP = each team's roster taken from auction_price.txt (the 'team'
    column). This REPLACES the old teamHTML-based membership, which was stale
    (e.g. it seeded Dasun Shanaka into RR while the real auction sold RR
    Sam Curran and left Shanaka unsold).
  - PRICE (salary) = auction_price.txt LastPrice column.
  - Researched profile (rating, traits, metrics, trailing comment) for every
    matched player is preserved VERBATIM from the current Data.js — only the
    salary token is spliced. Auction players with no Data.js profile are
    synthesised (rating 68, empty traits, metrics:null); overseas flag taken
    from SYNTH_OVERSEAS.

Default = report only. Pass --write to overwrite src/Data.js (a .bak is kept).
Run scripts/audit_purse.py afterwards to confirm 0 negative purses.
"""
import os, re, sys, shutil

_SD = os.path.dirname(os.path.abspath(__file__))
_ROOT = os.path.dirname(_SD)
def _p(*a): return os.path.join(_ROOT, *a)

TEAMS = ["CSK","MI","RCB","KKR","GT","SRH","DC","PBKS","RR","LSG"]
DATA_JS = _p("src","Data.js")
AUCTION = _p("public","misc","auction_price.txt")
PURSE_CAP = 130.0
MAX_SQUAD = 25

# Override: auction abbreviation -> current Data.js name, for cases the
# surname-unique auto-matcher gets wrong or can't resolve (namesake ambiguity,
# spelling drift, or non-surname keys). None = force synth (genuinely new).
AUCTION_TO_DATAJS = {
    # ── ambiguous surnames (multiple candidates) resolved by full identity ──
    "RD Chahar":"Rahul Chahar", "VR Iyer":"Venkatesh Iyer", "SN Khan":"Sarfaraz Khan",
    "JM Sharma":"Jitesh Sharma", "B Kumar":"Bhuvneshwar Kumar", "KH Pandya":"Krunal Pandya",
    "SA Yadav":"Surya Kumar Yadav", "HH Pandya":"Hardik Pandya", "RG Sharma":"Rohit Sharma",
    "DL Chahar":"Deepak Chahar", "SN Thakur":"Shardul Thakur", "HV Patel":"Harshal Patel",
    "HS Dubey":"Harsh Dubey", "UM Patel":"Urvil Patel", "AR Patel":"Axar Patel",
    "AR Sharma":"Ashutosh Sharma", "M Tiwari":"Madhav Tiwari", "RK Singh":"Rinku Singh",
    "VG Arora":"Vaibhav Arora", "SB Dubey":"Shubham Dubey", "Yudhvir Singh":"Yudhvir Singh Charak",
    "M Shahrukh Khan":"Shahrukh Khan", "Arshad Khan":"Mohd. Arshad Khan",
    "Gurnoor Brar":"Gurnoor Singh Brar", "I Sharma":"Ishant Sharma", "J Yadav":"Jayant Yadav",
    "MP Yadav":"Mayank Yadav", "SS Iyer":"Shreyas Iyer", "YS Chahal":"Yuzvendra Chahal",
    "Harnoor Singh":"Harnoor Pannu", "N Tiwari":"Naman Tiwari", "P Dubey":"Pravin Dubey",
    "S Arora":"Salil Arora", "Aman Hakim Khan":"Aman Khan",
    # ── spelling / non-surname-key drift (auto-matcher misses these) ──
    "Shahbaz Ahmed":"Shahbaz Ahamad", "R Smaran":"Smaran Ravichandran",
    "LG Pretorius":"Lhuan-dre Pretorious", "Aman Rao":"Aman Rao Perala",
    "T Dahiya":"Tejasvi Singh", "DS Rathi":"Digvesh Singh",
    "CV Varun":"Varun Chakaravarthy", "Rasikh Salam":"Rasikh Dar",
    "V Vyshak":"Vyshak Vijaykumar",
    # ── force synth: genuinely new, or guard against a wrong unique-surname hit ──
    "KK Ahmed":None,       # Khaleel Ahmed (not Rehan Ahmed)
    "Harshit Rana":None,   # (not Nitish Rana)
    "RS Sharma":None, "MD Choudhary":None, "Ravi Singh":None,
}

# Genuinely-new auction players (no Data.js profile) who are OVERSEAS.
SYNTH_OVERSEAS = {
    "M Pathirana","BM Duckett","MJ Santner","BA Carse","NT Ellis","J Overton",
    "N Thushara","Mustafizur Rahman","T Banton","SM Curran","PWH de Silva",
}

def last_name(n):
    t = n.replace('.',' ').split(); return t[-1].lower() if t else ''
def core_words(n):
    """Name words with leading initial-only tokens stripped.
    'M Prasidh Krishna' -> ['prasidh','krishna']; 'NT Tilak Varma' -> ['tilak','varma']."""
    toks = n.replace('.',' ').split()
    while len(toks) > 1 and (len(toks[0]) <= 2 and toks[0].isupper()):
        toks = toks[1:]
    return [t.lower() for t in toks]

# ── auction roster (authoritative membership + price) ─────────────────────────
def parse_auction():
    """Returns {team: [ {name, role, last(float)} ... ]} in file order."""
    per_team = {t: [] for t in TEAMS}
    with open(AUCTION, encoding="utf-8") as f:
        for line in f:
            parts = line.rstrip("\n").split("\t")
            if len(parts) < 5: continue
            name, team, role, base, last = [x.strip() for x in parts[:5]]
            if team not in per_team: continue
            try: price = float(last)
            except: continue          # 'Unsold' / '-' -> not owned
            per_team[team].append({"name": name, "role": role, "last": price})
    return per_team

# ── parse current Data.js SQUADS_BASE_DATA (one P() per line) ─────────────────
PLINE = re.compile(r'P\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*([0-9.]+)\s*,')
def parse_datajs():
    lines = open(DATA_JS, encoding="utf-8").read().split("\n")
    start = next(i for i,l in enumerate(lines) if "export const SQUADS_BASE_DATA" in l)
    depth = 0; end = start
    for i in range(start, len(lines)):
        depth += lines[i].count("{") - lines[i].count("}")
        if i > start and depth == 0: end = i; break
    entries = {}   # name -> {raw, id, role, overseas}
    for i in range(start, end+1):
        m = PLINE.search(lines[i])
        if not m: continue
        raw = lines[i].strip()
        ov = bool(re.search(r'"[^"]+"\s*,\s*[0-9.]+\s*,\s*true', raw))
        entries[m.group(2)] = {"raw": raw, "id": m.group(1), "role": m.group(3), "overseas": ov}
    return lines, start, end, entries

def build_matcher(entries):
    ekeys = list(entries.keys())
    by_last = {}
    for k in ekeys: by_last.setdefault(last_name(k), []).append(k)
    def match(aname):
        if aname in AUCTION_TO_DATAJS:
            mapped = AUCTION_TO_DATAJS[aname]
            return (mapped, "map") if (mapped and mapped in entries) else (None, "map:synth")
        if aname in entries: return aname, "exact"
        cw = core_words(aname)
        ln = cw[-1] if cw else ''
        cand = by_last.get(ln, [])
        # prefer full core-phrase match (all auction core words appear in entry)
        strong = [k for k in cand if all(w in core_words(k) or w in k.lower() for w in cw)]
        if len(strong) == 1: return strong[0], "core"
        if len(cand) == 1: return cand[0], "last"
        return None, ("ambig" if cand else "none")
    return match

def splice_salary(raw, new_sal):
    m = PLINE.search(raw); s, e = m.start(4), m.end(4)
    return raw[:s] + f"{new_sal:.2f}" + raw[e:]

def synth_entry(team, nseq, name, role, sal, overseas):
    ov = "true" if overseas else "false"
    setc = {"BAT":"CB1","BOWL":"CP1","AR":"CA1","WK":"CW1"}[role] if overseas \
        else {"BAT":"UB1","BOWL":"UP1","AR":"UA1","WK":"UW1"}[role]
    return (f'P("{team.lower()}_x{nseq:02d}","{name}","{role}",'
            f'{sal:.2f},{ov},"{setc}",68,[],{max(sal,0.30):.2f},0.00) '
            f'/* resync:auction-new */,')

def main():
    write = "--write" in sys.argv
    per_team = parse_auction()
    lines, start, end, entries = parse_datajs()
    match = build_matcher(entries)
    used = set(); report = []; fails = 0
    new_block = ["export const SQUADS_BASE_DATA = {"]
    all_synth = []
    for team in TEAMS:
        roster = per_team[team]
        rows = []; nseq = 89; synth = []
        for pl in roster:
            src, how = match(pl["name"])
            if src and src in entries and src not in used:
                used.add(src)
                rows.append((pl["last"], "    " + splice_salary(entries[src]["raw"], pl["last"])))
            else:
                nseq += 1
                ov = pl["name"] in SYNTH_OVERSEAS
                rows.append((pl["last"], "    " + synth_entry(team, nseq, pl["name"], pl["role"], pl["last"], ov)))
                synth.append(pl["name"]); all_synth.append((team, pl["name"], pl["last"]))
        sal_sum = sum(r[0] for r in rows)
        new_block.append(f"  {team}: [")
        new_block.extend(r[1] for r in rows)
        new_block.append("  ],")
        purse = round(PURSE_CAP - sal_sum, 2)
        if purse < 0: fails += 1
        report.append((team, len(rows), round(sal_sum,2), purse, len(synth), synth))
    new_block.append("};")

    dropped = sorted(set(entries) - used)
    print(f"CAP=Rs{PURSE_CAP:.0f}Cr  {'TEAM':5}{'SQUAD':>6}{'SAL':>8}{'PURSE':>8}{'SYNTH':>6}")
    print("-"*40)
    for t, rc, sal, purse, ns, synth in report:
        flag = "" if (rc == 25 and purse >= 0) else "  <-- CHECK"
        print(f"  {t:5}{rc:>6}{sal:>8}{purse:>8}{ns:>6}{flag}")
    print("-"*40)
    print(f"\nSynthesised (auction player, no Data.js profile): {len(all_synth)}")
    for t, n, pr in all_synth: print(f"  {t:4} {n:24} Rs{pr}")
    print(f"\nDropped from Data.js (not owned in auction_price.txt): {len(dropped)}")
    print("  " + ", ".join(dropped))
    print(f"\n{fails} franchise(s) NEGATIVE purse.")

    if write:
        if fails:
            print("REFUSING to write: negative purses remain."); sys.exit(1)
        bad = [t for t,rc,_,_,_,_ in report if rc != 25]
        if bad:
            print(f"REFUSING to write: teams not at 25: {bad}"); sys.exit(1)
        shutil.copy(DATA_JS, DATA_JS + ".bak")
        open(DATA_JS, "w", encoding="utf-8").write("\n".join(lines[:start] + new_block + lines[end+1:]))
        print(f"\nWROTE {DATA_JS} (backup at Data.js.bak)")
    else:
        print("\n(report only — pass --write to apply)")

if __name__ == "__main__":
    main()
