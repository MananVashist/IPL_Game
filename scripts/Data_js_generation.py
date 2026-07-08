#!/usr/bin/env python3
"""
build_data_js.py  v2
Generates src/Data.js from scratch.

Sources:
  public/teamhtmls/*.html       → squad, overseas, role, headshot
  public/misc/auction_price.txt → salary, base, type (squad = 25 per team)
  public/misc/IPL_2026_Stats.html → ipl26 stats
  Claude API (optional)         → traits + baseline for selected players
  STAR_OVERRIDES (below)        → confirmed manual overrides

Key fixes in v2:
  - Squad membership from AUCTION (25 per team), not HTML (which has replacements)
  - HTML used only for: name spelling, overseas flag, headshot URL
  - 6 confirmed IPL 2027 trades applied (Pant/Kuldeep, Samson/Jadeja/Curran, Shami)
  - fileKey normalised (dots, trailing spaces removed)
  - projectedSalary field for undervalued players
  - HTML_TO_AUCTION_MAP and STATS_MANUAL for known mismatches
"""

import os, re, sys, json, time, argparse
from bs4 import BeautifulSoup

_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_ROOT = os.path.dirname(_SCRIPT_DIR) if os.path.basename(_SCRIPT_DIR).lower() == "scripts" else _SCRIPT_DIR
def _p(*parts): return os.path.join(_ROOT, *parts)

TEAM_FILES = {
    "CSK":  _p("public","teamhtmls","CSK.html"),
    "RCB":  _p("public","teamhtmls","RCB.html"),
    "MI":   _p("public","teamhtmls","MI.html"),
    "KKR":  _p("public","teamhtmls","KKR.html"),
    "GT":   _p("public","teamhtmls","GT.html"),
    "SRH":  _p("public","teamhtmls","SRH.html"),
    "DC":   _p("public","teamhtmls","DC.html"),
    "PBKS": _p("public","teamhtmls","PBKS.html"),
    "RR":   _p("public","teamhtmls","RR.html"),
    "LSG":  _p("public","teamhtmls","LSG.html"),
}
AUCTION_FILE = _p("public","misc","auction_price.txt")
STATS_FILE   = _p("public","misc","IPL_2026_Stats.html")
DATA_JS_OUT  = _p("src","Data.js")
CHECKPOINT   = _p("data","player_db.json")

TEAM_FULL = {
    "CSK":"Chennai Super Kings","MI":"Mumbai Indians",
    "RCB":"Royal Challengers Bengaluru","KKR":"Kolkata Knight Riders",
    "GT":"Gujarat Titans","SRH":"Sunrisers Hyderabad","DC":"Delhi Capitals",
    "PBKS":"Punjab Kings","RR":"Rajasthan Royals","LSG":"Lucknow Super Giants",
}
TEAM_ABBREV = {v:k for k,v in TEAM_FULL.items()}

# ─── CONFIRMED IPL 2027 TRADES ────────────────────────────────────────────────
# These override auction team assignments. Source: ESPNcricinfo June 2026.
TRADES_2027 = {
    # player_name: (from_team, to_team, new_salary)
    "RR Pant":         ("LSG", "DC",  15.00),  # auction abbrev -> DC via trade
    "Kuldeep Yadav":   ("DC",  "LSG", 13.50),
    "Sanju Samson":    ("RR",  "CSK", 18.00),
    "Ravindra Jadeja": ("CSK", "RR",  14.00),
    "Sam Curran":      ("CSK", "RR",   2.40),
    "Mohammad Shami":  ("SRH", "LSG", 10.00),  # pre-IPL 2026 trade, confirmed
}

# ─── HTML → AUCTION NAME MAP ──────────────────────────────────────────────────
# HTML exact name -> auction abbreviation (when last-name matching fails)
# Reverse map: auction abbreviation -> HTML exact name
# For cases where last-name + initial matching fails
AUCTION_TO_HTML = {
    "RG Sharma":        "Rohit Sharma",       # MI: RG vs R initial collision
    "RK Singh":         "Rinku Singh",         # KKR: RK not matching R
    "M Shahrukh Khan":  "Shahrukh Khan",       # GT: M prefix in auction
    "V Vyshak":         "Vyshak Vijaykumar",   # PBKS: reversed name order
    "Rasikh Salam":     "Rasikh Dar",          # RCB: different surname in auction vs HTML
    "SB Dubey":         "Shubham Dubey",       # RR: SB vs S initial
    "CV Varun":         "Varun Chakaravarthy", # KKR
    "NT Tilak Varma":   "N. Tilak Varma",      # MI
    "SA Yadav":         "Surya Kumar Yadav",   # MI: surname Yadav collision
    "K Nitish Kumar Reddy": "Nitish Kumar Reddy", # SRH: extra K prefix
    "HS Dubey":         "Harsh Dubey",         # SRH
    "AU Verma":         "Aniket Verma",        # SRH
    "PP Hinge":         "Praful Hinge",        # SRH
    "KB Fuletra":       "Krains Fuletra",      # SRH
    "RS Ambrish":       "R.S Ambrish",         # SRH
    "R Smaran":         "Smaran Ravichandran", # SRH
    "S Arora":          "Salil Arora",         # SRH
    "O Tarmale":        "Onkar Tarmale",       # SRH
    "E Malinga":        "Eshan Malinga",       # SRH
    "J Edwards":        "R.S Ambrish",         # SRH: Edwards not in HTML, skip
    "BA Carse":         None,                  # SRH: Carse not in HTML squad
    "SM Curran":        "Sam Curran",           # RR: traded from CSK
    "RR Pant":          "Rishabh Pant",         # DC: trade from LSG (RR = Rishabh Rajendra)
    "Rasikh Salam":     "Rasikh Dar",           # RCB: HTML uses Rasikh Dar
    "Shivam Mavi":      None,                  # SRH: not in current HTML
    "T Dahiya":         "Tejasvi Singh",       # KKR: completely different name
    "RS Sharma":        "Raghu Sharma",        # MI
    "MK Lomror":        "Mahipal Lomror",      # MI
    "Mohd Izhar":       "Mohammad Izhar",      # MI
    "Aman Hakim Khan":  "Aman Khan",           # CSK
    "DS Rathi":         "Digvesh Singh",       # LSG
    "Gurjapneet Singh": "Gurjapneet Singh",    # CSK: direct match
}

HTML_TO_AUCTION = {
    "Mohd. Arshad Khan":     "Arshad Khan",
    "Shahbaz Ahamad":        "Shahbaz Ahmed",
    "M. Siddharth":          "M Siddharth",
    "T. Natarajan":          "T Natarajan",
    "Lungisani Ngidi":       "L Ngidi",
    "Matthew William Short": "MW Short",
    "Dushmantha Chameera":   "PVD Chameera",
    "Lhuan-dre Pretorious":  "LG Pretorius",
    "Eshan Malinga":         "E Malinga",
    "Kamindu Mendis":        "PHKD Mendis",
    "R.S Ambrish":           "RS Ambrish",
    "Smaran Ravichandran":   "R Smaran",
    "Aman Rao Perala":       "Aman Rao",
    "Yudhvir Singh Charak":  "Yudhvir Singh",
    "Vipraj Nigam":          "V Nigam",
    "Digvesh Singh":         "DS Rathi",
    "Tejasvi Singh":         "T Dahiya",
    "Krains Fuletra":        "KB Fuletra",
    "Onkar Tarmale":         "O Tarmale",
    "Varun Chakaravarthy":   "CV Varun",
    "Gurjapneet Singh":      "Gurjapneet Singh",
    "Aman Khan":             "Aman Hakim Khan",
    "Gerald Coetzee":        None,   # mid-season replacement, no auction entry
    "Dilshan Madushanka":    None,   # mid-season replacement
    "Keshav Maharaj":        None,   # mid-season replacement MI
    "Ruchit Ahir":           None,
    "Krish Bhagat":          None,
    "Mahipal Lomror":        "MK Lomror",
    "Mohammad Izhar":        "Mohd Izhar",
}

# ─── STATS MANUAL OVERRIDES ───────────────────────────────────────────────────
# (player_name, team) -> stats_table_key or "SKIP"
STATS_MANUAL = {
    ("Ashutosh Sharma",   "DC"):  "AR Sharma",
    ("Jitesh Sharma",     "RCB"): "JM Sharma",
    ("Ashok Sharma",      "GT"):  "Ashok Sharma",
    ("Ramandeep Singh",   "KKR"): "SKIP",   # stats collision with Arshdeep
    ("Rinku Singh",       "KKR"): "SKIP",   # stats collision
    ("Tejasvi Singh",     "KKR"): "SKIP",   # stats collision
    ("Shubham Dubey",     "RR"):  "SKIP",   # batter matched bowler stats
    ("Varun Chakaravarthy","KKR"):"SKIP",   # salary=0 issue, skip stats too
    ("Swapnil Singh",     "RCB"): "SKIP",   # Singh collision
    ("Sanju Samson",      "CSK"): "SKIP",   # now at CSK, stats were at RR
    ("Rishabh Pant",      "DC"):  "SKIP",   # now at DC, stats were at LSG
    ("Kuldeep Yadav",     "LSG"): "SKIP",   # now at LSG, stats were at DC
    ("Ravindra Jadeja",   "RR"):  "SKIP",   # now at RR, stats were at CSK
}

# ─── STAR OVERRIDES ──────────────────────────────────────────────────────────
# Confirmed manual traits. Empty for now — populated after batch review with Manan.
STAR_OVERRIDES = {
    # Tier 1: Algorithm got wrong (confirmed fixes)
    "Vaibhav Sooryavanshi": {"baseline":82, "traits":["PP_EXPLOSIVE_5","PINCH_HITTER_4","CAMEO_SPECIALIST_3"]},
    "Yashasvi Jaiswal":     {"baseline":89, "traits":["PP_EXPLOSIVE_5","RUN_MACHINE_4","SPIN_BASH_4"]},
    "Virat Kohli":          {"baseline":94, "traits":["RUN_MACHINE_5","PP_EXPLOSIVE_5","ANCHOR_4","PACE_BASH_3"]},
    "Rohit Sharma":         {"baseline":89, "traits":["PP_EXPLOSIVE_5","RUN_MACHINE_4","SPIN_BASH_3"]},
    "Surya Kumar Yadav":    {"baseline":93, "traits":["DEATH_FINISHER_5","PINCH_HITTER_4","SHORT_BALL_DOMINANT_4","SPIN_BASH_3"]},
    "KL Rahul":             {"baseline":87, "traits":["ANCHOR_4","RUN_MACHINE_3","SHORT_BALL_VULNERABLE_3"]},
    "Angkrish Raghuvanshi": {"baseline":80, "traits":["PP_EXPLOSIVE_4","CAMEO_SPECIALIST_3"]},
    "Sai Sudharsan":        {"baseline":87, "traits":["RUN_MACHINE_5","ANCHOR_4","SPIN_BASH_3"]},
    "Anshul Kamboj":        {"baseline":82, "traits":["SWING_PRODIGY_3","STRIKE_BOWLER_4","SHORT_BALL_SPECIALIST_3"]},
    "Suyash Sharma":        {"baseline":80, "traits":["MYSTERY_WEAPON_4","SLOW_CUTTER_SPECIALIST_3"]},
    "Shivam Dube":          {"baseline":80, "traits":["PACE_BASH_4","DEATH_FINISHER_4"]},
    "Ramandeep Singh":      {"baseline":74, "traits":["PINCH_HITTER_3","CAMEO_SPECIALIST_3"]},
    # Shubham Dubey — batter, not bowler
    "Shubham Dubey":        {"baseline":74, "traits":["ANCHOR_3","STRIKE_ROTATOR_3"]},
    # Kuldip Yadav (CSK) — bat-capable
    "Kuldip Yadav":         {"baseline":72, "traits":["LINE_AND_LENGTH_3","STRIKE_ROTATOR_2"]},
    # Tier 2: Will add after API review for remaining 15
}

# ─── PROJECTED SALARIES 2027 ─────────────────────────────────────────────────
# Players whose 2026 salary doesn't reflect their current market value
# Used by auction engine as starting point for next auction
PROJECTED_SALARY_2027 = {
    "Vaibhav Sooryavanshi": 22.0,   # 776r, SR 180+
    "Angkrish Raghuvanshi": 16.0,   # consistent PP destroyer
    "Sai Sudharsan":        18.0,   # 722r in 17 games
    "Anshul Kamboj":        12.0,   # 21w in 14 games
    "Suyash Sharma":        10.0,   # 14w, mystery spinner
    "Cooper Connolly":      10.0,   # 491r in 14 games
    "Praful Hinge":          6.0,   # 14w in 7 games, breakout
    "Shubham Dubey":         8.0,   # consistent RR contributor
}

# ─── DEFAULT LINEUPS (exact HTML spellings) ───────────────────────────────────
DEFAULT_LINEUPS_NAMES = {
    "CSK":  ["Ruturaj Gaikwad","Sanju Samson","Dewald Brevis","Shivam Dube","MS Dhoni",
             "Prashant Veer","Anshul Kamboj","Noor Ahmad","Matt Henry","Rahul Chahar","Akeal Hosein"],
    "RCB":  ["Virat Kohli","Phil Salt","Rajat Patidar","Devdutt Padikkal","Tim David",
             "Jacob Bethell","Krunal Pandya","Bhuvneshwar Kumar","Josh Hazlewood","Rasikh Dar","Yash Dayal"],
    "MI":   ["Rohit Sharma","Ryan Rickelton","Surya Kumar Yadav","N. Tilak Varma","Hardik Pandya",
             "Naman Dhir","Will Jacks","Allah Ghazanfar","Deepak Chahar","Trent Boult","Jasprit Bumrah"],
    "KKR":  ["Quinton de Kock","Sunil Narine","Angkrish Raghuvanshi","Rinku Singh","Rachin Ravindra",
             "Ramandeep Singh","Anukul Roy","Varun Chakaravarthy","Vaibhav Arora","Kartik Tyagi","Cameron Green"],
    "GT":   ["Shubman Gill","Jos Buttler","Sai Sudharsan","Shahrukh Khan","Rashid Khan",
             "Washington Sundar","Rahul Tewatia","Mohammed Siraj","Prasidh Krishna","Kagiso Rabada","Mohd. Arshad Khan"],
    "SRH":  ["Travis Head","Abhishek Sharma","Ishan Kishan","Heinrich Klaasen","Nitish Kumar Reddy",
             "Pat Cummins","Harshal Patel","Liam Livingstone","Kamindu Mendis","Zeeshan Ansari","Jaydev Unadkat"],
    "DC":   ["Rishabh Pant","KL Rahul","Abishek Porel","Tristan Stubbs","Axar Patel",
             "Sameer Rizvi","Ashutosh Sharma","Mukesh Kumar","Kuldeep Yadav","T. Natarajan","Mitchell Starc"],
    "PBKS": ["Prabhsimran Singh","Priyansh Arya","Shreyas Iyer","Shashank Singh","Marcus Stoinis",
             "Nehal Wadhera","Marco Jansen","Arshdeep Singh","Yuzvendra Chahal","Yash Thakur","Vyshak Vijaykumar"],
    "RR":   ["Yashasvi Jaiswal","Vaibhav Sooryavanshi","Dhruv Jurel","Riyan Parag","Shimron Hetmyer",
             "Ravindra Jadeja","Sam Curran","Jofra Archer","Ravi Bishnoi","Tushar Deshpande","Kwena Maphaka"],
    "LSG":  ["Nicholas Pooran","Aiden Markram","Josh Inglis","Abdul Samad","Ayush Badoni",
             "Mitchell Marsh","Shahbaz Ahamad","Mayank Yadav","Avesh Khan","Mohammad Shami","Mohsin Khan"],
}

# ─── FROZEN JS CONSTANTS ──────────────────────────────────────────────────────
STATIC_HEADER = '''// src/Data.js — AUTO-GENERATED by scripts/build_data_js.py
// DO NOT EDIT MANUALLY. Run: python scripts/build_data_js.py --api-key YOUR_KEY

export const TEAM_META = {
  CSK:  { name:"Chennai Super Kings",         color:"#F9CD05", secondary:"#005FA2", logo:"https://documents.iplt20.com/ipl/CSK/logos/Logooutline/CSKoutline.png" },
  MI:   { name:"Mumbai Indians",              color:"#004BA0", secondary:"#D1AB3E", logo:"https://documents.iplt20.com/ipl/MI/logos/Logooutline/MIoutline.png" },
  RCB:  { name:"Royal Challengers Bengaluru", color:"#EC1C24", secondary:"#000000", logo:"https://documents.iplt20.com/ipl/RCB/logos/Logooutline/RCBoutline.png" },
  KKR:  { name:"Kolkata Knight Riders",       color:"#3A225D", secondary:"#B3A123", logo:"https://documents.iplt20.com/ipl/KKR/logos/Logooutline/KKRoutline.png" },
  GT:   { name:"Gujarat Titans",              color:"#1C1C5E", secondary:"#B3A123", logo:"https://documents.iplt20.com/ipl/GT/logos/Logooutline/GToutline.png" },
  SRH:  { name:"Sunrisers Hyderabad",         color:"#F7A721", secondary:"#000000", logo:"https://documents.iplt20.com/ipl/SRH/logos/Logooutline/SRHoutline.png" },
  DC:   { name:"Delhi Capitals",              color:"#17479E", secondary:"#EF1C25", logo:"https://documents.iplt20.com/ipl/DC/logos/Logooutline/DCoutline.png" },
  PBKS: { name:"Punjab Kings",                color:"#ED1B24", secondary:"#FFFFFF", logo:"https://documents.iplt20.com/ipl/PBKS/logos/Logooutline/PBKSoutline.png" },
  RR:   { name:"Rajasthan Royals",            color:"#EA1A85", secondary:"#254AA5", logo:"https://documents.iplt20.com/ipl/RR/logos/Logooutline/RRoutline.png" },
  LSG:  { name:"Lucknow Super Giants",        color:"#A4CFEE", secondary:"#FFCC00", logo:"https://documents.iplt20.com/ipl/LSG/logos/Logooutline/LSGoutline.png" },
};

export const VENUES = {
  CHINNASWAMY:  { name:"M. Chinnaswamy Stadium",      city:"Bengaluru",  paceMod:0.9,  spinMod:1.1,  parScore:185 },
  WANKHEDE:     { name:"Wankhede Stadium",             city:"Mumbai",     paceMod:1.0,  spinMod:0.9,  parScore:180 },
  CHIDAMBARAM:  { name:"MA Chidambaram Stadium",       city:"Chennai",    paceMod:0.85, spinMod:1.3,  parScore:165 },
  EDEN_GARDENS: { name:"Eden Gardens",                 city:"Kolkata",    paceMod:1.0,  spinMod:1.0,  parScore:175 },
  UPPAL:        { name:"Rajiv Gandhi Stadium",          city:"Hyderabad",  paceMod:1.0,  spinMod:0.9,  parScore:180 },
  MOTERA:       { name:"Narendra Modi Stadium",         city:"Ahmedabad",  paceMod:1.0,  spinMod:1.0,  parScore:175 },
  ARUN_JAITLEY: { name:"Arun Jaitley Stadium",          city:"Delhi",      paceMod:1.1,  spinMod:0.9,  parScore:178 },
  MOHALI:       { name:"PCA Stadium",                   city:"Chandigarh", paceMod:1.1,  spinMod:0.9,  parScore:182 },
  SAWAI:        { name:"Sawai Mansingh Stadium",         city:"Jaipur",     paceMod:0.95, spinMod:1.1,  parScore:170 },
  EKANA:        { name:"BRSABV Ekana Cricket Stadium",  city:"Lucknow",    paceMod:1.0,  spinMod:1.0,  parScore:172 },
};

export const AUCTION_SETS = [
  { id:"M1",  name:"Marquee — Elite (₹15Cr+)" },
  { id:"M2",  name:"Marquee — Premium (₹10-15Cr)" },
  { id:"CB1", name:"Capped Batters" },
  { id:"CP1", name:"Capped Pacers" },
  { id:"CS1", name:"Capped Spinners" },
  { id:"CA1", name:"Capped All-Rounders" },
  { id:"CW1", name:"Capped Wicket-Keepers" },
  { id:"UB1", name:"Uncapped Batters" },
  { id:"UP1", name:"Uncapped Pacers" },
  { id:"US1", name:"Uncapped Spinners" },
  { id:"UA1", name:"Uncapped All-Rounders" },
  { id:"UW1", name:"Uncapped Wicket-Keepers" },
];

export function getSquadWeaknesses(squad) {
  if (!squad || !squad.length) return [];
  const active = squad.filter(p => !p.dropped);
  const issues = [];
  const wk      = active.filter(p => p.role === "WK").length;
  const bowlers  = active.filter(p => p.role === "BOWL" || p.role === "AR").length;
  const batters  = active.filter(p => p.role === "BAT" || p.role === "AR" || p.role === "WK").length;
  const overseas = active.filter(p => p.overseas).length;
  const hasPace  = active.some(p => p.traits && p.traits.some(t =>
    t.startsWith("SWING") || t.startsWith("SHORT_BALL_SPEC") || t.startsWith("YORKER")));
  const hasSpin  = active.some(p => p.traits && p.traits.some(t =>
    t.startsWith("MYSTERY") || t.startsWith("CONTAINER") || t.startsWith("SLOW_CUTTER")));
  if (wk < 1)        issues.push("Wicket-keeper");
  if (bowlers < 5)   issues.push("Bowling options (need 5+)");
  if (batters < 6)   issues.push("Batting depth (need 6+)");
  if (!hasPace)      issues.push("Pace bowling");
  if (!hasSpin)      issues.push("Spin option");
  if (overseas > 8)  issues.push("Overseas cap exceeded");
  return issues;
}

'''

# ─── HELPERS ─────────────────────────────────────────────────────────────────
def normalise_filekey(name):
    """Convert HTML player name to safe image filename key."""
    k = name.strip()
    k = k.lower()
    k = re.sub(r'\.\s', '-', k)   # "N. Tilak" -> "n-tilak"
    k = k.replace('.', '')         # "mohd." -> "mohd", "t." -> "t"
    k = k.replace(' ', '-')
    k = k.replace("'", '')
    return k

def last_name(n): return n.strip().split()[-1].lower()
def first_init(n): p=n.strip().split(); return p[0][0].lower() if p else ""

def derive_set_cat(role, salary, overseas, base_str):
    try:
        b = float(base_str)
        uncapped = b < 1.0 and not overseas
    except:
        uncapped = False
    if salary >= 15.0: return "M1"
    if salary >= 10.0: return "M2"
    tbl = {"BAT":("CB1","UB1"),"BOWL":("CP1","UP1"),"AR":("CA1","UA1"),"WK":("CW1","UW1")}
    c,u = tbl.get(role, ("CB1","UB1"))
    return u if uncapped else c

def algo_baseline(name, role, salary, stats):
    if   salary >= 20: base = 91
    elif salary >= 15: base = 88
    elif salary >= 10: base = 84
    elif salary >=  5: base = 79
    elif salary >=  2: base = 74
    elif salary >=  1: base = 70
    else:              base = 66
    if not stats: return max(60, min(99, base))
    runs = stats.get("runs") or 0
    wkts = stats.get("wkts") or 0
    mat  = stats.get("matches") or 1
    delta = 0
    if role in ("BAT","WK") and runs:
        fs = runs * (1 + runs/150)
        if fs > 3000: delta=6
        elif fs > 1500: delta=3
        elif fs > 500: delta=1
        elif fs < 100 and mat > 5: delta=-2
    elif role in ("BOWL","AR") and wkts:
        if wkts >= 20: delta=6
        elif wkts >= 12: delta=3
        elif wkts >= 6: delta=1
        elif wkts == 0 and mat > 5: delta=-2
    if salary <= 5 and (runs > 400 or wkts > 15) and mat >= 8:
        delta = min(12, delta * 2)
    return max(60, min(99, base + delta))

def algo_traits(role, stats, salary):
    if not stats:
        return {"BAT":["ANCHOR_2"],"BOWL":["LINE_AND_LENGTH_2"],
                "AR":["LINE_AND_LENGTH_2"],"WK":["STRIKE_ROTATOR_2"]}.get(role,["ANCHOR_2"])
    runs = stats.get("runs") or 0
    wkts = stats.get("wkts") or 0
    mat  = max(1, stats.get("matches") or 1)
    traits = []
    if role in ("BAT","WK","AR"):
        rpm = runs/mat
        if rpm > 40: traits.append("RUN_MACHINE_3")
        elif rpm > 25: traits.append("RUN_MACHINE_2")
        if rpm > 30: traits.append("ANCHOR_2")
    if role in ("BOWL","AR"):
        wpm = wkts/mat
        if wpm > 2.0: traits.append("STRIKE_BOWLER_3")
        elif wpm > 1.2: traits.append("STRIKE_BOWLER_2")
        else: traits.append("LINE_AND_LENGTH_2")
    if not traits:
        return {"BAT":["ANCHOR_1"],"BOWL":["CONTAINER_1"],"AR":["STRIKE_ROTATOR_1"],"WK":["ANCHOR_1"]}.get(role,["ANCHOR_1"])
    return traits

VALID_TRAITS = {
    "RUN_MACHINE","ANCHOR","PP_EXPLOSIVE","SPIN_BASH","PACE_BASH",
    "DEATH_FINISHER","SHORT_BALL_VULNERABLE","SHORT_BALL_DOMINANT",
    "PINCH_HITTER","STRIKE_ROTATOR","CAMEO_SPECIALIST",
    "SWING_PRODIGY","SHORT_BALL_SPECIALIST","YORKER_MACHINIST",
    "SLOW_CUTTER_SPECIALIST","MYSTERY_WEAPON","LINE_AND_LENGTH",
    "STRIKE_BOWLER","CONTAINER","EXPENSIVE_DEATH","PART_TIME_SNIPER",
}

def validate_traits(raw):
    out = []
    for t in (raw or []):
        if not isinstance(t, str): continue
        parts = t.rsplit("_",1)
        if len(parts)==2 and parts[0] in VALID_TRAITS:
            try:
                if 1 <= int(parts[1]) <= 5: out.append(t)
            except: pass
    return out

# ─── PARSERS ─────────────────────────────────────────────────────────────────
def parse_htmls():
    """Returns dict: html_name -> {team, overseas, role, headshot, fileKey}"""
    result = {}
    for team, path in TEAM_FILES.items():
        if not os.path.exists(path):
            print(f"  WARNING: {path} missing")
            continue
        with open(path,"r",encoding="utf-8") as f:
            soup = BeautifulSoup(f.read(),"html.parser")
        for a in soup.find_all("a", attrs={"data-player_name": True}):
            name = a.get("data-player_name","").strip()
            if not name or name in result: continue
            img   = a.find("img", {"data-src": re.compile("IPLHeadshot")})
            srcs  = [i.get("src","") for i in a.find_all("img")]
            role  = "BAT"
            if   any("wicket-keeper" in s for s in srcs): role = "WK"
            elif any("bowler"        in s for s in srcs): role = "BOWL"
            elif any("all-rounder"   in s for s in srcs): role = "AR"
            result[name] = {
                "team":     team,
                "overseas": any("foreign" in s for s in srcs),
                "role":     role,
                "headshot": img.get("data-src","").strip() if img else "",
                "fileKey":  normalise_filekey(name),
            }
    return result

def parse_auction():
    """Returns dict: abbrev -> {team, atype, base, sold}"""
    data = {}
    if not os.path.exists(AUCTION_FILE): return data
    with open(AUCTION_FILE,"r",encoding="utf-8") as f:
        for line in f:
            parts = [p.strip() for p in line.strip().split("\t")]
            if len(parts) >= 5:
                data[parts[0]] = {"team":parts[1],"atype":parts[2],"base":parts[3],"sold":parts[4]}
    return data

def parse_stats():
    result = {}
    if not os.path.exists(STATS_FILE): return result
    with open(STATS_FILE,"r",encoding="utf-8") as f:
        soup = BeautifulSoup(f.read(),"html.parser")
    tables = soup.find_all("table")
    if len(tables) < 3: return result
    cur_team = None
    for row in tables[2].find_all("tr"):
        cls = row.get("class",[])
        if "note" in cls:
            cur_team = row.get_text(strip=True).strip("()")
            continue
        if "data2" not in cls: continue
        cells = [td.get_text(strip=True) for td in row.find_all("td")]
        if len(cells) < 7: continue
        try: runs = int(cells[2])
        except: runs = None
        try: wkts = int(cells[6])
        except: wkts = None
        try: mat  = int(cells[1])
        except: mat = None
        result[cells[0]] = {"team":cur_team,"runs":runs,"wkts":wkts,"matches":mat}
    return result

def find_in_auction(html_name, team, auction):
    """Match HTML player name to auction entry."""
    # Trade override — find by new team
    if html_name in TRADES_2027:
        _, to_team, sal = TRADES_2027[html_name]
        if to_team == team:
            # Find by old team
            _, old_team, _ = _, TRADES_2027[html_name][0], _
            pass  # handled below
    # Manual map
    if html_name in HTML_TO_AUCTION:
        key = HTML_TO_AUCTION[html_name]
        if key is None: return None  # mid-season replacement
        if key in auction: return auction[key]
    # Direct match
    if html_name in auction and (auction[html_name]["team"]==team):
        return auction[html_name]
    # Last name + team
    ln, fi = last_name(html_name), first_init(html_name)
    team_cands = {k:v for k,v in auction.items() if v.get("team")==team}
    lm = [k for k in team_cands if last_name(k)==ln]
    if len(lm)==1: return auction[lm[0]]
    if len(lm)>1:
        fm = [k for k in lm if k.strip().split()[0][0].lower()==fi]
        if len(fm)==1: return auction[fm[0]]
        # Try second initial
        for idx in range(1, min(3, len(html_name.split())-1)):
            fi2 = html_name.split()[idx][0].lower()
            fm2 = [k for k in lm if len(k.split())>idx and k.split()[idx][0].lower()==fi2]
            if len(fm2)==1: return auction[fm2[0]]
    return None

def find_in_stats(html_name, team, stats):
    """Match HTML name to stats entry."""
    if (html_name, team) in STATS_MANUAL:
        key = STATS_MANUAL[(html_name, team)]
        if key == "SKIP": return None
        return stats.get(key)
    team_cands = {k:v for k,v in stats.items() if TEAM_ABBREV.get(v.get("team",""),v.get("team",""))==team}
    ln, fi = last_name(html_name), first_init(html_name)
    lm = [k for k in team_cands if last_name(k)==ln]
    if len(lm)==1: return stats[lm[0]]
    if len(lm)>1:
        fm = [k for k in lm if k.strip().split()[0][0].lower()==fi]
        if len(fm)==1: return stats[fm[0]]
    return None

# ─── CLAUDE API ───────────────────────────────────────────────────────────────
SYSTEM_PROMPT = """You are an expert cricket analyst for an IPL management simulation game.
Assign a Career Baseline Rating (65-99) and 1-3 tactical traits from this exact taxonomy:

BATTING: RUN_MACHINE, ANCHOR, PP_EXPLOSIVE, SPIN_BASH, PACE_BASH, DEATH_FINISHER,
SHORT_BALL_VULNERABLE, SHORT_BALL_DOMINANT, PINCH_HITTER, STRIKE_ROTATOR, CAMEO_SPECIALIST

BOWLING: SWING_PRODIGY, SHORT_BALL_SPECIALIST, YORKER_MACHINIST, SLOW_CUTTER_SPECIALIST,
MYSTERY_WEAPON, LINE_AND_LENGTH, STRIKE_BOWLER, CONTAINER, EXPENSIVE_DEATH, PART_TIME_SNIPER

Each trait gets level suffix 1-5 (e.g. DEATH_FINISHER_4). Level 5 = world class. Level 1 = developing.
Consider the player's 2026 stats: runs, wickets, matches provided.

Return ONLY a JSON object:
{"Player Name": {"baseline": 82, "traits": ["TRAIT_LEVEL"]}, ...}
No markdown, no explanation."""

def call_claude_batch(batch, api_key, dry_run=False):
    if dry_run:
        return {p["name"]: None for p in batch}
    import anthropic
    client = anthropic.Anthropic(api_key=api_key)
    lines = [
        f"- {p['name']} ({p['team']}, {p['role']}, ₹{p.get('salary',0):.1f}Cr, "
        f"2026: {p.get('runs') or '-'}r {p.get('wkts') or '-'}w {p.get('mat') or '-'}m, "
        f"current traits: {p.get('traits','[]')})"
        for p in batch
    ]
    prompt = "Review and improve trait/rating assignments for these players:\n" + "\n".join(lines)
    retries = 3
    while retries > 0:
        try:
            msg = client.messages.create(
                model="claude-haiku-4-5-20251001",
                max_tokens=2000,
                system=SYSTEM_PROMPT,
                messages=[{"role":"user","content":prompt}]
            )
            text = re.sub(r"```json|```","",msg.content[0].text.strip()).strip()
            return json.loads(text)
        except json.JSONDecodeError:
            retries -= 1; time.sleep(3)
        except Exception as e:
            err = str(e)
            wait = 60 if "rate" in err.lower() else (30 if "529" in err else 5)
            print(f"  API error: {e}. Waiting {wait}s...")
            time.sleep(wait); retries -= 1
    return {p["name"]: None for p in batch}

# ─── MAIN ────────────────────────────────────────────────────────────────────
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--api-key",          default="")
    parser.add_argument("--dry-run",          action="store_true")
    parser.add_argument("--clear-checkpoint", action="store_true")
    parser.add_argument("--api-only",         help="Comma-separated player names to re-run through API only")
    args = parser.parse_args()

    if not args.dry_run and not args.api_key:
        print("ERROR: --api-key required (or use --dry-run)")
        sys.exit(1)

    print("Reading sources...")
    html_data    = parse_htmls()
    auction_data = parse_auction()
    stats_data   = parse_stats()
    print(f"  HTML players: {len(html_data)} | Auction: {len(auction_data)} | Stats: {len(stats_data)}")

    # Load checkpoint
    os.makedirs(_p("data"), exist_ok=True)
    checkpoint = {}
    if args.clear_checkpoint and os.path.exists(CHECKPOINT):
        os.remove(CHECKPOINT)
        print("  Checkpoint cleared.")
    if os.path.exists(CHECKPOINT) and not args.clear_checkpoint:
        with open(CHECKPOINT) as f: checkpoint = json.load(f)
        print(f"  Checkpoint: {len(checkpoint)} cached")
        print("  Tip: --clear-checkpoint to start fresh with API")

    # ── BUILD SQUAD ROSTER FROM AUCTION (25 per team) ─────────────────────────
    # Auction is the definitive squad list. HTML adds: overseas flag, headshot, role.
    squad_players = []  # list of player dicts
    id_counters   = {t:0 for t in TEAM_FILES}

    # First pass: build from auction (the definitive 25-per-team list)
    for abbrev, aud in auction_data.items():
        team = aud.get("team","")
        if not team or aud.get("sold") == "Unsold": continue

        # Apply trades — match on last name + first initial to avoid collisions
        player_name_guess = abbrev
        for trade_name, (from_t, to_t, new_sal) in TRADES_2027.items():
            if (from_t == team
                    and last_name(abbrev) == last_name(trade_name)
                    and first_init(abbrev) == first_init(trade_name)):
                team = to_t
                break

        # Try to find HTML entry for this auction player
        html_entry = None
        html_name  = abbrev  # fallback

        # AUCTION_TO_HTML takes priority — check it first for known mappings
        if abbrev in AUCTION_TO_HTML:
            mapped = AUCTION_TO_HTML[abbrev]
            if mapped is None:
                pass  # confirmed mid-season replacement, no HTML entry
            elif mapped in html_data:
                html_name = mapped; html_entry = html_data[mapped]
            else:
                html_name = mapped  # friendly name only (e.g. Sam Curran)

        # Fallback: search HTML by last name + first initial
        if not html_entry and abbrev not in AUCTION_TO_HTML:
            team_html = {k:v for k,v in html_data.items() if v["team"]==team}
            ln, fi = last_name(abbrev), first_init(abbrev)
            lm = [k for k in team_html if last_name(k)==ln]
            if len(lm)==1:
                html_name = lm[0]; html_entry = team_html[lm[0]]
            elif len(lm)>1:
                fm = [k for k in lm if k.strip().split()[0][0].lower()==fi]
                if len(fm)==1:
                    html_name = fm[0]; html_entry = team_html[fm[0]]

        # Last resort: reverse HTML_TO_AUCTION map
        if not html_entry and abbrev not in AUCTION_TO_HTML:
            for hname, aname in HTML_TO_AUCTION.items():
                if aname == abbrev and html_data.get(hname,{}).get("team")==team:
                    html_name = hname; html_entry = html_data[hname]
                    break

        # Get salary
        salary = 0.0
        # Apply trade salary if this is a traded player
        for trade_name, (from_t, to_t, new_sal) in TRADES_2027.items():
            if last_name(html_name) == last_name(trade_name):
                salary = new_sal; break
        if not salary:
            try:
                sold = aud.get("sold","")
                if sold and sold != "Unsold": salary = float(sold)
            except: pass

        base_str = aud.get("base","0.30")
        atype    = aud.get("atype","BAT")
        role     = html_entry["role"] if html_entry else {"BAT":"BAT","BOWL":"BOWL","AR":"AR","WK":"WK"}.get(atype,"BAT")
        overseas = html_entry["overseas"] if html_entry else False
        headshot = html_entry["headshot"] if html_entry else ""
        fileKey  = html_entry["fileKey"]  if html_entry else normalise_filekey(html_name)

        # Stats
        sd = find_in_stats(html_name, team, stats_data)
        ipl26_runs = sd["runs"]    if sd else None
        ipl26_wkts = sd["wkts"]   if sd else None
        ipl26_mat  = sd["matches"] if sd else None

        set_cat  = derive_set_cat(role, salary, overseas, base_str if base_str!="-" else "2.0")
        proj_sal = PROJECTED_SALARY_2027.get(html_name)
        pid      = f"{team.lower()}_{id_counters[team]+1:02d}"
        id_counters[team] += 1

        squad_players.append({
            "id": pid, "name": html_name, "auction_abbrev": abbrev,
            "team": team, "role": role, "overseas": overseas,
            "salary": salary, "basePrice": base_str if base_str!="-" else "2.0",
            "setCat": set_cat, "headshot": headshot, "fileKey": fileKey,
            "ipl26Runs": ipl26_runs, "ipl26Wkts": ipl26_wkts, "ipl26Mat": ipl26_mat,
            "projectedSalary": proj_sal,
        })

    # Squad count check
    by_team = {}
    for p in squad_players:
        by_team.setdefault(p["team"],[]).append(p)
    for team, ps in sorted(by_team.items()):
        print(f"  {team}: {len(ps)} players")

    # ── FREE AGENTS (unsold) ───────────────────────────────────────────────────
    fa_players = []
    fa_counter = 1
    for abbrev, aud in auction_data.items():
        if aud.get("sold") != "Unsold": continue
        role = {"BAT":"BAT","BOWL":"BOWL","AR":"AR","WK":"WK"}.get(aud.get("atype","BAT"),"BAT")
        base = aud.get("base","0.30")
        try: base_f = float(base)
        except: base_f = 0.30
        fa_players.append({
            "id": f"fa_{fa_counter:02d}", "name": abbrev, "team": None,
            "role": role, "overseas": False, "salary": 0.0, "basePrice": base,
            "setCat": "UB1", "headshot": "", "fileKey": normalise_filekey(abbrev),
            "ipl26Runs": None, "ipl26Wkts": None, "ipl26Mat": None, "projectedSalary": None,
        })
        fa_counter += 1

    all_players = squad_players + fa_players
    print(f"\nTotal: {len(squad_players)} squad + {len(fa_players)} free agents = {len(all_players)}")

    # ── CLAUDE API PROCESSING ─────────────────────────────────────────────────
    api_only_names = set(args.api_only.split(",")) if args.api_only else set()
    if api_only_names:
        needs_api = [p for p in all_players if p["name"] in api_only_names]
    elif args.dry_run:
        needs_api = []   # dry-run: use checkpoint + algo defaults only
    else:
        needs_api = [
            p for p in all_players
            if p["name"] not in checkpoint
            and p["name"] not in STAR_OVERRIDES
        ]

    print(f"Claude API: {len(needs_api)} players ({len(STAR_OVERRIDES)} star overrides, {len(checkpoint)} cached)")

    # Enrich with current traits for API context
    for p in needs_api:
        s = {"runs":p.get("ipl26Runs"),"wkts":p.get("ipl26Wkts"),"matches":p.get("ipl26Mat")}
        p["traits"] = algo_traits(p["role"], s if any(v for v in s.values()) else None, p["salary"])
        p["runs"] = p.get("ipl26Runs"); p["wkts"] = p.get("ipl26Wkts"); p["mat"] = p.get("ipl26Mat")

    batches = [needs_api[i:i+15] for i in range(0,len(needs_api),15)]
    for i, batch in enumerate(batches,1):
        print(f"  Batch {i}/{len(batches)}: {[p['name'] for p in batch[:3]]}...")
        results = call_claude_batch(batch, args.api_key, args.dry_run)
        for p in batch:
            r = results.get(p["name"]) if results else None
            if r and isinstance(r,dict):
                baseline = r.get("baseline",70)
                traits   = validate_traits(r.get("traits",[]))
                if not traits:
                    s = {"runs":p.get("ipl26Runs"),"wkts":p.get("ipl26Wkts"),"matches":p.get("ipl26Mat")}
                    traits = algo_traits(p["role"], s, p["salary"])
            else:
                s = {"runs":p.get("ipl26Runs"),"wkts":p.get("ipl26Wkts"),"matches":p.get("ipl26Mat")}
                baseline = algo_baseline(p["name"],p["role"],p["salary"],s)
                traits   = algo_traits(p["role"], s, p["salary"])
            checkpoint[p["name"]] = {"baseline":baseline,"traits":traits}

        if not args.dry_run:
            with open(CHECKPOINT,"w") as f: json.dump(checkpoint,f,indent=2)
            time.sleep(1)

    # ── BUILD DEFAULT_LINEUPS using generated IDs ─────────────────────────────
    name_to_id = {p["name"]:p["id"] for p in squad_players}
    lineups_by_id = {}
    for team, names in DEFAULT_LINEUPS_NAMES.items():
        ids = []
        for n in names:
            pid = name_to_id.get(n)
            if pid: ids.append(pid)
            else: print(f"  WARNING: lineup player '{n}' ({team}) not found in squad")
        lineups_by_id[team] = ids

    # ── WRITE DATA.JS ─────────────────────────────────────────────────────────
    print(f"\nWriting {DATA_JS_OUT}...")
    os.makedirs(os.path.dirname(DATA_JS_OUT), exist_ok=True)

    def get_player_profile(p):
        name = p["name"]
        if name in STAR_OVERRIDES:
            return STAR_OVERRIDES[name]["baseline"], STAR_OVERRIDES[name]["traits"]
        if name in checkpoint:
            return checkpoint[name]["baseline"], checkpoint[name]["traits"]
        s = {"runs":p.get("ipl26Runs"),"wkts":p.get("ipl26Wkts"),"matches":p.get("ipl26Mat")}
        return (algo_baseline(name,p["role"],p["salary"],s),
                algo_traits(p["role"], s, p["salary"]))

    def fmt_player(p, indent="  "):
        rating, traits = get_player_profile(p)
        base = p.get("basePrice","0.30")
        try: base_f = float(base) if base!="-" else p["salary"]
        except: base_f = 0.30
        proj = p.get("projectedSalary")
        traits_js = "[" + ",".join(f'"{t}"' for t in traits) + "]"
        extras = []
        if p.get("ipl26Runs") is not None: extras.append(f"r26:{p['ipl26Runs']}")
        if p.get("ipl26Wkts") is not None: extras.append(f"w26:{p['ipl26Wkts']}")
        if p.get("ipl26Mat")  is not None: extras.append(f"m26:{p['ipl26Mat']}")
        if p.get("headshot"):               extras.append(f"hs:{p['headshot'][-40:]}")
        if proj:                            extras.append(f"proj27:₹{proj}Cr")
        comment = f" /* {' | '.join(extras)} */" if extras else ""
        ov = "true" if p["overseas"] else "false"
        return (f'{indent}P("{p["id"]}","{p["name"]}","{p["role"]}",'
                f'{p["salary"]:.2f},{ov},"{p["setCat"]}",{rating},'
                f'{traits_js},{base_f:.2f},{proj or 0:.2f}){comment},')

    with open(DATA_JS_OUT,"w",encoding="utf-8") as f:
        f.write(STATIC_HEADER)
        # P() constructor — includes projectedSalary field
        f.write("// P(id, name, role, salary, overseas, setCat, rating, traits, basePrice, projectedSalary)\n")
        f.write("function P(id,name,role,salary,overseas,setCat,rating,traits,basePrice,projectedSalary){\n")
        f.write("  return{id,name,role,salary,overseas,setCat,rating,traits,basePrice,")
        f.write("projectedSalary:projectedSalary||salary,fatigue:0,niggle:false,injured:false};\n}\n\n")
        # DEFAULT_LINEUPS
        f.write("export const DEFAULT_LINEUPS = ")
        f.write(json.dumps(lineups_by_id,indent=2)); f.write(";\n\n")
        # SQUADS_BASE_DATA
        f.write("export const SQUADS_BASE_DATA = {\n")
        for team in TEAM_FILES:
            team_ps = [p for p in squad_players if p["team"]==team]
            f.write(f"  {team}: [\n")
            for p in team_ps: f.write(fmt_player(p,"    ")+"\n")
            f.write("  ],\n")
        f.write("};\n\n")
        # FREE_AGENTS
        f.write("export const FREE_AGENTS = [\n")
        for p in fa_players: f.write(fmt_player(p,"  ")+"\n")
        f.write("];\n")

    print(f"Done. {DATA_JS_OUT} written.")
    print(f"  Squad: {len(squad_players)} | Free agents: {len(fa_players)}")
    print(f"  Star overrides: {len([p for p in squad_players if p['name'] in STAR_OVERRIDES])}")

if __name__ == "__main__":
    main()