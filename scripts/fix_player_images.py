#!/usr/bin/env python3
"""
fix_player_images.py
Run from project root: python scripts/fix_player_images.py

Lists all files in public/players/, compares against expected filenames
from the HTML squads, and renames mismatches.

Usage:
  python scripts/fix_player_images.py           # preview only (dry run)
  python scripts/fix_player_images.py --apply   # actually rename files
"""

import os, re, sys
from bs4 import BeautifulSoup

APPLY = "--apply" in sys.argv

_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_ROOT = os.path.dirname(_SCRIPT_DIR) if os.path.basename(_SCRIPT_DIR).lower() == "scripts" else _SCRIPT_DIR
def _p(*parts): return os.path.join(_ROOT, *parts)

PLAYERS_DIR = _p("public","players")
TEAM_FILES  = {
    t: _p("public","teamhtmls",f"{t}.html")
    for t in ["CSK","RCB","MI","KKR","GT","SRH","DC","PBKS","RR","LSG"]
}

def normalise_filekey(name):
    """Same function as in build_data_js.py — must stay in sync."""
    k = name.strip().lower()
    k = re.sub(r'\.\s', '-', k)
    k = k.replace('.', '')
    k = k.replace(' ', '-')
    k = k.replace("'", '')
    return k

# ── BUILD EXPECTED FILENAMES FROM HTML ────────────────────────────────────────
expected = {}  # expected_filename -> html_name
for team, path in TEAM_FILES.items():
    if not os.path.exists(path): continue
    with open(path,"r",encoding="utf-8") as f:
        soup = BeautifulSoup(f.read(),"html.parser")
    for a in soup.find_all("a", attrs={"data-player_name": True}):
        name = a.get("data-player_name","").strip()
        if not name: continue
        key = normalise_filekey(name) + ".png"
        expected[key] = name

print(f"Expected image files: {len(expected)}")

# ── LIST ACTUAL FILES ─────────────────────────────────────────────────────────
if not os.path.exists(PLAYERS_DIR):
    print(f"ERROR: {PLAYERS_DIR} not found")
    sys.exit(1)

actual_files = {f.lower(): f for f in os.listdir(PLAYERS_DIR) if f.endswith(".png")}
print(f"Actual image files:   {len(actual_files)}")

# ── FIND MATCHES AND MISMATCHES ───────────────────────────────────────────────
matched   = []
unmatched = []

for exp_name, html_name in sorted(expected.items()):
    if exp_name in actual_files:
        matched.append((html_name, exp_name))
    else:
        unmatched.append((html_name, exp_name))

print(f"\nMatched:   {len(matched)}")
print(f"Unmatched: {len(unmatched)}")

# ── TRY TO FIND CLOSE MATCHES FOR UNMATCHED ───────────────────────────────────
# CONFIRMED safe renames — verified against actual player_images.txt
# All confirmed same player, different spelling only
KNOWN_RENAMES = {
    "suryakumar-yadav.png":    "surya-kumar-yadav.png",       # SKY — spacing
    "tilak-varma.png":         "n-tilak-varma.png",            # N. Tilak — prefix
    "lungi-ngidi.png":         "lungisani-ngidi.png",          # Lungisani — full name
    "lungi-ngidi--dc-.png":    "lungisani-ngidi.png",          # variant filename
    "mohammed-shami.png":      "mohammad-shami.png",           # HTML spelling
    "arshad-khan.png":         "mohd-arshad-khan.png",         # HTML full name
    "shahbaz-ahmed.png":       "shahbaz-ahamad.png",           # HTML spelling
    "varun-chakravarthy.png":  "varun-chakaravarthy.png",      # HTML spelling
    "vijaykumar-vyshak.png":   "vyshak-vijaykumar.png",        # HTML name order
    "r-sai-kishore.png":       "sai-kishore.png",              # drop r- prefix
    "matthew-short.png":       "matthew-william-short.png",    # full name
}

# Files that must NOT be renamed (fuzzy matched to wrong player)
# Keeping these here as documentation to prevent future mistakes
BLOCKED_RENAMES = {
    "yuzvendra-chahal.png",    # NOT Emanjot Chahal
    "akash-maharaj-singh.png", # NOT Keshav Maharaj
    "josh-hazlewood.png",      # NOT Luke Wood
    "anuj-rawat.png",          # NOT Mayank Rawat
    "madhav-tiwari.png",       # NOT Naman Tiwari
    "vaibhav-arora.png",       # NOT Salil Arora
}

renames = []   # (old_path, new_path, reason)
for html_name, exp_name in unmatched:
    old_match = None

    # ONLY use KNOWN_RENAMES — no fuzzy matching (fuzzy causes wrong player photos)
    for actual, expected_name in KNOWN_RENAMES.items():
        if expected_name == exp_name and actual in actual_files:
            old_match = actual_files[actual]
            break

    # Also try exact name without hyphens (same player, slightly different spacing)
    if not old_match:
        exp_bare = exp_name.replace("-","").replace(".png","")
        for act_lower, act_actual in actual_files.items():
            act_bare = act_lower.replace("-","").replace(".png","")
            if act_bare == exp_bare:
                old_match = act_actual
                break

    if old_match:
        # Safety check — never rename a blocked file
        old_basename = os.path.basename(old_match).lower()
        if old_basename in BLOCKED_RENAMES:
            print(f"  BLOCKED:  {old_match} (would corrupt {html_name}'s image)")
            continue
        old_path = os.path.join(PLAYERS_DIR, old_match)
        new_path = os.path.join(PLAYERS_DIR, exp_name)
        if old_path.lower() != new_path.lower():
            renames.append((old_path, new_path, html_name))
        # else: already correctly named
    else:
        print(f"  NO IMAGE: {html_name:30s} (expected: {exp_name})")

print(f"\nRenames needed: {len(renames)}")
for old, new, name in renames:
    print(f"  {os.path.basename(old):40s} -> {os.path.basename(new)} ({name})")

# ── APPLY RENAMES ─────────────────────────────────────────────────────────────
if APPLY:
    print("\nApplying renames...")
    for old, new, name in renames:
        if os.path.exists(old) and not os.path.exists(new):
            os.rename(old, new)
            print(f"  Renamed: {os.path.basename(old)} -> {os.path.basename(new)}")
        elif os.path.exists(new):
            print(f"  Already exists: {os.path.basename(new)}")
        else:
            print(f"  MISSING: {old}")
    print("Done.")
else:
    print("\nDry run — no files changed. Run with --apply to rename.")