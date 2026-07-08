#!/usr/bin/env python3
"""
download_player_images.py (V20 - S3 Full-Name CDN)

CDN: https://ipl-stats-sports-mechanic.s3.ap-south-1.amazonaws.com/ipl/playerimages/{Full Name}.png

Changes from V18:
- Primary CDN is now the S3 bucket using full player name (URL-encoded)
- Team HTMLs parsed to build name→full_name map (data-player_name gives full names)
- FULL_NAME_MAP for abbreviated entries like "NT Ellis" → "Nathan Ellis"
- Falls back to IPLHeadshot CDN if S3 fails
"""
import os, re, sys, urllib.request, urllib.parse
from bs4 import BeautifulSoup
import ssl

ssl._create_default_https_context = ssl._create_unverified_context

APPLY = "--apply" in sys.argv

_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_ROOT = os.path.dirname(_SCRIPT_DIR) if os.path.basename(_SCRIPT_DIR).lower() == "scripts" else _SCRIPT_DIR
def _p(*parts): return os.path.join(_ROOT, *parts)

PLAYERS_DIR   = _p("public", "players")
DATA_JS_PATH  = _p("src", "Data.js")
TEAMHTML_DIR  = _p("public", "teamhtmls")
MISC_DIR      = _p("public", "misc")
REPORT_PATH   = _p("sync_report.txt")

S3_BASE       = "https://ipl-stats-sports-mechanic.s3.ap-south-1.amazonaws.com/ipl/playerimages/"
HS_BASE       = "https://documents.iplt20.com/ipl/IPLHeadshot2026/"
HS_BASE_2025  = "https://documents.iplt20.com/ipl/IPLHeadshot2025/"

# ── LOGGING ──────────────────────────────────────────────────────────────────
report_lines = []
def log(msg, to_console=True):
    if to_console: print(msg)
    report_lines.append(msg)

def save_report():
    try:
        with open(REPORT_PATH, "w", encoding="utf-8") as f:
            f.write("\n".join(report_lines))
    except: pass

# ── NAME NORMALISATION ────────────────────────────────────────────────────────
NAME_OVERRIDES = {
    "n. tilak varma":       "n-tilak-varma",
    "tilak varma":          "n-tilak-varma",
    "vaibhav sooryavanshi": "vaibhav-suryawanshi",
    "vaibhav suryavanshi":  "vaibhav-suryawanshi",
}

def normalise_filekey(name):
    k = name.strip().lower()
    if k in NAME_OVERRIDES: return NAME_OVERRIDES[k]
    k = re.sub(r'\.\s*', '-', k)
    k = k.replace('.', '').replace(' ', '-').replace("'", '')
    k = re.sub(r'[^a-z0-9-]', '', k)
    return re.sub(r'-+', '-', k).strip('-')

# ── FULL NAME MAP: abbreviated Data.js names → full names for S3 URL ─────────
# Format: "filekey": "Full Name As It Appears On IPL Site"
FULL_NAME_MAP = {
    # Initials-only entries that need expansion
    "nt-ellis":           "Nathan Ellis",
    "kk-ahmed":           "Khaleel Ahmed",
    "j-overton":          "Jamie Overton",
    "a-mhatre":           "Ayush Mhatre",
    "rs-ghosh":           "Rishav Ghosh",
    "n-thushara":         "Nuwan Thushara",
    "mj-santner":         "Mitchell Santner",
    "av-ankolekar":       "Atharva Ankolekar",
    "m-pathirana":        "Matheesha Pathirana",
    "ba-carse":           "Brydon Carse",
    "bm-duckett":         "Ben Duckett",
    "pwh-de-silva":       "Pathum Nissanka",
    "pwa-mulder":         "Wiaan Mulder",
    "g-coetzee":          "Gerald Coetzee",
    "a-manohar":          "Abhinav Manohar",
    "jm-bairstow":        "Jonny Bairstow",
    "jl-smith":           "Jamie Smith",
    "j-fraser-mcgurk":    "Jake Fraser-McGurk",
    "aap-atkinson":       "Gus Atkinson",
    "sh-johnson":         "Spencer Johnson",
    "a-taide":            "Ashutosh Taide",
    "dp-conway":          "Devon Conway",
    "m-theekshana":       "Maheesh Theekshana",
    "ks-bharat":          "KS Bharat",
    "yv-dhull":           "Yash Dhull",
    "a-tejrana":          "Akash Tejrana",
    "dj-hooda":           "Deepak Hooda",
    "rs-hangargekar":     "Rajvardhan Hangargekar",
    "tk-kotian":          "Tanush Kotian",
    "mk-lomror":          "Mahipal Lomror",
    "kl-nagarkoti":       "Kamlesh Nagarkoti",
    "v-shankar":          "Vijay Shankar",
    "r-ahir":             "Rahul Ahir",
    "v-bedi":             "Veer Bedi",
    "r-limbani":          "Ravi Bishnoi",  # check - may be different player
    "a-madhwal":          "Akash Madhwal",
    "kv-sharma":          "Karn Sharma",
    "k-kartikeya":        "Kumar Kartikeya Singh",
    "sa-abbott":          "Sean Abbott",
    "mg-bracewell":       "Michael Bracewell",
    "dj-mitchell":        "Daryl Mitchell",
    "md-shanaka":         "Dasun Shanaka",
    "c-sakariya":         "Chetan Sakariya",
    "m-vohra":            "Manan Vohra",
    "km-asif":            "KM Asif",
    "m-ashwin":           "R Ashwin",      # M Ashwin is Murali Ashwin
    "kc-cariappa":        "KC Cariappa",
    "dw-lawrence":        "Dan Lawrence",
    "w-sutherland":       "Will Sutherland",
    "rj-gleeson":         "Richard Gleeson",
    "as-joseph":          "Alzarri Joseph",
    "rp-meredith":        "Riley Meredith",
    "ja-richardson":      "Josh Richardson",
    "mj-dagar":           "Mayank Dagar",
    "t-thyagarajan":      "T Natarajan",   # check
    "cv-milind":          "CV Milind",
    "ss-chikara":         "Shivam Sharma",
    "t-banton":           "Tom Banton",
    "y-prithvi-raj":      "Y Prithvi Raj",
    "shivam-mavi":        "Shivam Mavi",
    "harnoor-singh":      "Harnoor Singh Brar",
    "sam-curran":         "Sam Curran",
    "ravi-singh":         "Ravi Singh",
    "a-tejrana":          "Akash Tejrana",
    "anmolpreet-singh":   "Anmolpreet Singh",
    "yv-dhull":           "Yash Dhull",
    "rahmanullah-gurbaz": "Rahmanullah Gurbaz",
    "fazalhaq-farooqi":   "Fazalhaq Farooqi",
    "sanvir-singh":       "Sanvir Singh",
    "wahidullah-zadran":  "Wahidullah Zadran",
    "sediqullah-atal":    "Sediqullah Atal",
    "waqar-salamkheil":   "Waqar Salamkheil",
    "salman-nizar":       "Salman Nizar",
    "tejas-baroka":       "Tejas Baroka",
    "mohit-rathee":       "Mohit Rathee",
    "taskin-ahmed":       "Taskin Ahmed",
    "mujeeb-ur-rahman":   "Mujeeb Ur Rahman",
    "mustafizur-rahman":  "Mustafizur Rahman",
    "akash-deep":         "Akash Deep",
    "harshit-rana":       "Harshit Rana",
    "tushar-raheja":      "Tushar Raheja",
    "shivam-shukla":      "Shivam Shukla",
    "aarya-desai":        "Aarya Desai",
    "eden-apple-tom":     "Eden Apple Tom",
    "r-s-ambrish":        "RS Ambrish",
    "kv-sharma":          "Karn Sharma",
    "shivam-shukla":      "Shivam Shukla",
    "mohit-rathee":       "Mohit Rathee",
    "mg-bracewell":       "Michael Bracewell",
}

# Fallback BCCI headshot IDs for players where S3 also fails
HEADSHOT_ID_MAP = {
    "kk-ahmed": "2964", "nt-ellis": "17118", "j-overton": "22109", "a-mhatre": "22377",
    "rs-ghosh": "20593", "n-thushara": "20700", "mj-santner": "1903", "av-ankolekar": "23108",
    "m-pathirana": "20627", "akash-deep": "14800", "harshit-rana": "20626",
    "mustafizur-rahman": "1594", "t-banton": "3770", "y-prithvi-raj": "3146",
    "shivam-mavi": "3133", "ba-carse": "20630", "bm-duckett": "20633",
    "harnoor-singh": "20579", "sam-curran": "2939", "ravi-singh": "20580",
    "pwh-de-silva": "20569", "pwa-mulder": "20625", "g-coetzee": "20595",
    "a-manohar": "20571", "jm-bairstow": "506", "jl-smith": "20629",
    "j-fraser-mcgurk": "20601", "mujeeb-ur-rahman": "4363", "aap-atkinson": "20631",
    "sh-johnson": "20608", "a-taide": "20582", "dp-conway": "20572",
    "aarya-desai": "20583", "m-theekshana": "20570", "anmolpreet-singh": "2980",
    "ks-bharat": "2734", "yv-dhull": "20575", "a-tejrana": "20624",
    "dj-hooda": "1556", "rahmanullah-gurbaz": "20574", "fazalhaq-farooqi": "20610",
    "rs-hangargekar": "20588", "tk-kotian": "20612", "mk-lomror": "2917",
    "kl-nagarkoti": "3131", "v-shankar": "1083", "sanvir-singh": "20592",
    "r-ahir": "20615", "v-bedi": "20616", "tushar-raheja": "20584",
    "r-limbani": "20618", "a-madhwal": "18042", "kv-sharma": "2816",
    "shivam-shukla": "20620", "k-kartikeya": "20573", "wahidullah-zadran": "20614",
    "sediqullah-atal": "20621", "sa-abbott": "20596", "mg-bracewell": "20602",
    "dj-mitchell": "20617", "md-shanaka": "20605", "c-sakariya": "20577",
    "waqar-salamkheil": "20613", "salman-nizar": "20599", "m-vohra": "1124",
    "km-asif": "3141", "m-ashwin": "2988", "tejas-baroka": "3775",
    "kc-cariappa": "2779", "mohit-rathee": "20609", "dw-lawrence": "20632",
    "w-sutherland": "20634", "taskin-ahmed": "20635", "rj-gleeson": "20636",
    "as-joseph": "3098", "rp-meredith": "4055", "ja-richardson": "4045",
    "mj-dagar": "2968", "t-thyagarajan": "20606", "cv-milind": "2863",
    "ss-chikara": "20607", "r-s-ambrish": "22376",
}

# ── TEAM HTML MASTER MAP (full name → filekey) ────────────────────────────────
# Built at runtime from teamhtmls/*.html — data-player_name gives the canonical full name
MASTER_FULL_NAMES = {}  # filekey → full name as on IPL site

def build_master_map():
    log("[Scraper] Parsing Team HTMLs for canonical player names...")
    if not os.path.isdir(TEAMHTML_DIR):
        log(f"  [WARN] {TEAMHTML_DIR} not found"); return
    total = 0
    for fname in sorted(os.listdir(TEAMHTML_DIR)):
        if not fname.lower().endswith('.html'): continue
        with open(os.path.join(TEAMHTML_DIR, fname), 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()
        li_blocks = re.findall(r'<li[^>]*>.*?</li>', content, re.DOTALL)
        count = 0
        for li in li_blocks:
            if 'IPLHeadshot' not in li: continue
            name_match = re.search(r'data-player_name="([^"]+)"', li)
            if not name_match: continue
            full_name = name_match.group(1).strip()
            fkey = normalise_filekey(full_name)
            if fkey not in MASTER_FULL_NAMES:
                MASTER_FULL_NAMES[fkey] = full_name
                count += 1; total += 1
        if count: log(f"  -> {fname}: {count} players")
    log(f"  -> Master map: {total} players total\n")

def get_full_name(player_name, filekey):
    """Get the canonical full name to use in the S3 URL."""
    # 1. Team HTML is most authoritative (exact IPL site spelling)
    if filekey in MASTER_FULL_NAMES:
        return MASTER_FULL_NAMES[filekey]
    # 2. Manual FULL_NAME_MAP for abbreviated names
    if filekey in FULL_NAME_MAP:
        return FULL_NAME_MAP[filekey]
    # 3. Use the Data.js name as-is (works for single-name and full-name entries)
    return player_name

def build_candidate_urls(player_name, filekey):
    """Build ordered list of URLs to try for this player."""
    urls = []
    full = get_full_name(player_name, filekey)

    # Primary: S3 full-name CDN
    urls.append(S3_BASE + urllib.parse.quote(full) + ".png")

    # Per-player alternative spellings to try on S3
    S3_ALTERNATIVES = {
        "mg-bracewell":    ["Michael Bracewell", "Glenn Bracewell"],
        "aap-atkinson":    ["Gus Atkinson", "Benjamin Atkinson"],
        "sh-johnson":      ["Spencer Johnson", "Shaun Johnson"],
        "jl-smith":        ["Jamie Smith", "James Smith"],
        "a-taide":         ["Ashutosh Taide", "Atharva Taide"],
        "sediqullah-atal": ["Sediqullah Atal", "Sediqqullah Atal"],
        "harnoor-singh":   ["Harnoor Singh Brar", "Harnoor Singh", "Harnoor Brar"],
        "rs-ghosh":        ["Rishab Ghosh", "Rishav Ghosh"],
        "m-ashwin":        ["Murali Ashwin", "R Ashwin"],
        "ks-bharat":       ["Srikar Bharat", "KS Bharat", "K S Bharat"],
        "kc-cariappa":     ["Karn Cariappa", "KC Cariappa", "Krishnamurthy Cariappa"],
    }
    for alt in S3_ALTERNATIVES.get(filekey, []):
        u = S3_BASE + urllib.parse.quote(alt) + ".png"
        if u not in urls:
            urls.append(u)

    # Generic variations (strip leading initial, remove dots)
    no_init = re.sub(r'^[A-Z]\.\s*', '', full).strip()
    if no_init != full: urls.append(S3_BASE + urllib.parse.quote(no_init) + ".png")
    no_dots = full.replace('.', '').replace('  ', ' ').strip()
    if no_dots != full: urls.append(S3_BASE + urllib.parse.quote(no_dots) + ".png")

    # Fallback: IPLHeadshot CDN (numeric ID)
    if filekey in HEADSHOT_ID_MAP:
        bid = HEADSHOT_ID_MAP[filekey]
        urls.append(HS_BASE + bid + ".png")
        urls.append(HS_BASE_2025 + bid + ".png")

    return urls

# ── MAIN EXECUTION ────────────────────────────────────────────────────────────
def main():
    os.makedirs(PLAYERS_DIR, exist_ok=True)
    build_master_map()

    # Parse Data.js for all players
    game_players = []
    if not os.path.exists(DATA_JS_PATH):
        log(f"[ERROR] Data.js not found at {DATA_JS_PATH}"); sys.exit(1)
    with open(DATA_JS_PATH, 'r', encoding='utf-8') as f:
        content = f.read()
    for pid, pname in re.findall(r'P\(\s*["\']([^"\']+)["\']\s*,\s*["\']([^"\']+)["\']', content):
        game_players.append({"name": pname, "fkey": normalise_filekey(pname)})
    log(f"[Data.js] {len(game_players)} players loaded.\n")

    # Find missing
    to_download = []
    log("── IMAGE SYNC ──────────────────────────────────────────────────")
    for p in game_players:
        local_path = os.path.join(PLAYERS_DIR, f"{p['fkey']}.png")
        if os.path.exists(local_path): continue
        full = get_full_name(p["name"], p["fkey"])
        urls = build_candidate_urls(p["name"], p["fkey"])
        to_download.append((p["name"], p["fkey"], full, urls))
        log(f"  [QUEUE] {p['name']:<28s} -> S3: '{full}'")

    if not to_download:
        log("\n[SUCCESS] All player images downloaded!"); save_report(); return

    log(f"\n[Queue] {len(to_download)} images to download.")
    if not APPLY:
        log("  -> Dry run. Run with '--apply' to download."); save_report(); return

    log("\n── DOWNLOADING ─────────────────────────────────────────────────")
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        "Referer": "https://www.iplt20.com/",
        "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
    }

    ok = fail = 0
    for i, (name, key, full, urls) in enumerate(to_download, 1):
        out_path = os.path.join(PLAYERS_DIR, f"{key}.png")
        success = False
        tried = []
        for url in urls:
            try:
                req = urllib.request.Request(url, headers=headers)
                with urllib.request.urlopen(req, timeout=10) as r:
                    data = r.read()
                if len(data) > 2000:  # real image, not a 403 stub
                    with open(out_path, "wb") as f: f.write(data)
                    log(f"  [{i}/{len(to_download)}] [SAVED]  {key}.png  ({url.split('/')[-1]})")
                    ok += 1; success = True; break
                else:
                    tried.append(f"stub({len(data)}b)")
            except Exception as e:
                tried.append(str(e)[:40])
                continue
        if not success:
            log(f"  [{i}/{len(to_download)}] [FAILED] {name}  tried: {', '.join(tried[:2])}")
            fail += 1

    log(f"\n── DONE: {ok} saved, {fail} failed ────────────────────────────")
    save_report()

if __name__ == "__main__":
    main()