#!/usr/bin/env python3
"""
download_player_images.py
Downloads missing player headshots from the official IPL CDN.
Reads headshot URLs from team HTML files.

Run from project root:
  python scripts/download_player_images.py           # preview
  python scripts/download_player_images.py --apply   # download
"""

import os, re, sys, time, urllib.request
from bs4 import BeautifulSoup

APPLY = "--apply" in sys.argv

_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_ROOT = os.path.dirname(_SCRIPT_DIR) if os.path.basename(_SCRIPT_DIR).lower() == "scripts" else _SCRIPT_DIR
def _p(*parts): return os.path.join(_ROOT, *parts)

PLAYERS_DIR = _p("public", "players")
TEAM_FILES  = {
    t: _p("public", "teamhtmls", f"{t}.html")
    for t in ["CSK","RCB","MI","KKR","GT","SRH","DC","PBKS","RR","LSG"]
}

def normalise_filekey(name):
    k = name.strip().lower()
    k = re.sub(r'\.\s', '-', k)
    k = k.replace('.', '')
    k = k.replace(' ', '-')
    k = k.replace("'", '')
    return k

# ── Build name -> headshot URL from team HTMLs ─────────────────────────────
headshots = {}  # fileKey -> (player_name, url)
for team, path in TEAM_FILES.items():
    if not os.path.exists(path):
        print(f"  WARNING: {path} not found")
        continue
    with open(path, "r", encoding="utf-8") as f:
        soup = BeautifulSoup(f.read(), "html.parser")
    for a in soup.find_all("a", attrs={"data-player_name": True}):
        name = a.get("data-player_name", "").strip()
        if not name: continue
        img = a.find("img", {"data-src": re.compile("IPLHeadshot")})
        if not img: continue
        url = img.get("data-src", "").strip()
        if not url: continue
        key = normalise_filekey(name)
        headshots[key] = (name, url)

print(f"Headshot URLs found: {len(headshots)}")

# ── Check which are missing locally ───────────────────────────────────────
os.makedirs(PLAYERS_DIR, exist_ok=True)
existing = {f.lower() for f in os.listdir(PLAYERS_DIR) if f.endswith(".png")}

to_download = []
already_have = 0
for key, (name, url) in sorted(headshots.items()):
    filename = f"{key}.png"
    if filename.lower() in existing:
        already_have += 1
    else:
        to_download.append((name, key, url))

print(f"Already have:    {already_have}")
print(f"Need to download: {len(to_download)}")
print()

for name, key, url in to_download:
    print(f"  {name:35s} -> {key}.png")
    print(f"    {url}")

if not to_download:
    print("Nothing to download.")
    sys.exit(0)

if not APPLY:
    print(f"\nDry run — run with --apply to download {len(to_download)} images.")
    sys.exit(0)

# ── Download ───────────────────────────────────────────────────────────────
print(f"\nDownloading {len(to_download)} images...")
headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "Referer": "https://www.iplt20.com/",
}
ok = 0
failed = []
for i, (name, key, url) in enumerate(to_download, 1):
    out_path = os.path.join(PLAYERS_DIR, f"{key}.png")
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=15) as r:
            data = r.read()
        if len(data) < 1000:
            print(f"  [{i:3d}] SKIP (too small, likely placeholder): {name}")
            failed.append(name)
            continue
        with open(out_path, "wb") as f:
            f.write(data)
        print(f"  [{i:3d}] OK ({len(data)//1024}KB): {name}")
        ok += 1
        time.sleep(0.3)  # be polite to CDN
    except Exception as e:
        print(f"  [{i:3d}] FAILED: {name} — {e}")
        failed.append(name)

print(f"\nDownloaded: {ok}/{len(to_download)}")
if failed:
    print(f"Failed ({len(failed)}):")
    for n in failed:
        print(f"  {n}")