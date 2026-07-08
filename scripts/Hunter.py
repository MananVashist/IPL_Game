import os, re

# A simple, surgical scanner
def hunt_missing_players():
    # 1. Load Data.js players that are missing images
    missing_players = ["kk-ahmed", "nt-ellis", "j-overton", "a-mhatre"] # Add your full list here
    
    # 2. Open all 4 HTML files
    stats_files = ["IPL_Batting_2025.html", "IPL_Batting_2026.html", "IPL_Bowling_2025.html", "IPL_Bowling_2026.html"]
    
    print("SEARCHING FOR LINKS...")
    for sf in stats_files:
        with open(f"public/misc/{sf}", "r", encoding="utf-8", errors="ignore") as f:
            content = f.read()
            for player in missing_players:
                # Search for the last name in the HTML
                last_name = player.split('-')[-1]
                # Look for lines containing the name
                matches = re.findall(f'.{{0,100}}{last_name}.{{0,100}}', content, re.IGNORECASE)
                for m in matches:
                    if len(m) > 10:
                        print(f"FOUND MATCH FOR {player}: {m}")

hunt_missing_players()  