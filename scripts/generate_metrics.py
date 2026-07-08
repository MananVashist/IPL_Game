"""
generate_metrics.py (FIXED)
---------------------------
Fix: existing player_db.json uses {baseline, traits} schema from old pipeline.
New metrics entries use {metrics, auction_badges, has_individual_profile} schema.
Cache check now looks for 'metrics' key specifically, not just name existence.
"""
import json, os

XI_PATH    = os.path.join("data", "xi_players.json")
BENCH_PATH = os.path.join("data", "bench_players.json")
DB_PATH    = os.path.join("data", "player_db.json")

def get_default(rating):
    if rating >= 91: return 8
    if rating >= 87: return 7
    if rating >= 80: return 6
    if rating >= 70: return 5
    return 4

def make_default_metrics(rating):
    d = get_default(rating)
    return {
        "pace_vs":  {"swing":d,"bouncer":d,"line_and_length":d,"yorker":d,"slower_ball":d},
        "spin_vs":  {"turn":d,"bounce":d,"googly_doosra":d,"drift":d,"topspin":d},
        "bowling":  {"swing":d,"bouncer":d,"yorker":d,"line_and_length":d,"slower_ball":d,
                     "turn":d,"bounce_bowl":d,"googly_doosra_bowl":d,"drift_bowl":d,"topspin_bowl":d},
        "control":d, "aggression":d, "consistency":d
    }

METRIC_LABELS = {
    "pace_vs.swing":              ("Handles swing",         "Vulnerable to swing"),
    "pace_vs.bouncer":            ("Strong vs short ball",  "Weak vs short ball"),
    "pace_vs.line_and_length":    ("Solid defence",         "Tied down easily"),
    "pace_vs.yorker":             ("Digs out yorkers",      "Vulnerable to yorkers"),
    "pace_vs.slower_ball":        ("Reads slower balls",    "Deceived by cutters"),
    "spin_vs.turn":               ("Reads turn well",       "Troubled by turn"),
    "spin_vs.bounce":             ("Handles spin bounce",   "Hurried by spin bounce"),
    "spin_vs.googly_doosra":      ("Reads googly/doosra",   "Deceived by googly"),
    "spin_vs.drift":              ("Handles drift",         "Troubled by drift"),
    "spin_vs.topspin":            ("Plays topspin well",    "Rushed by topspin"),
    "bowling.swing":              ("Sharp swing",           "Minimal swing"),
    "bowling.bouncer":            ("Dangerous bouncer",     "Weak short ball"),
    "bowling.yorker":             ("Lethal yorker",         "Inconsistent yorker"),
    "bowling.line_and_length":    ("Nagging accuracy",      "Sprays it around"),
    "bowling.slower_ball":        ("Deceptive cutter",      "Readable slower ball"),
    "bowling.turn":               ("Sharp turn",            "Minimal turn"),
    "bowling.googly_doosra_bowl": ("Deceptive variation",   "Readable variation"),
    "bowling.drift_bowl":         ("Good drift",            "Minimal drift"),
    "bowling.topspin_bowl":       ("Sharp topspin",         "Flat delivery"),
    "control":                    ("High control",          "Wayward control"),
    "consistency":                ("Very consistent",       "Inconsistent"),
    "aggression":                 ("Explosive attacker",    "Passive approach"),
}

PLAYER_OVERRIDES = {
    "MS Dhoni":              {"strengths":[("pace_vs.yorker",9),("pace_vs.slower_ball",9),("pace_vs.line_and_length",8)],"weaknesses":[("pace_vs.bouncer",4),("spin_vs.topspin",5),("spin_vs.googly_doosra",5)],"aggression":7,"consistency":8},
    "Ruturaj Gaikwad":       {"strengths":[("pace_vs.line_and_length",9),("spin_vs.turn",8),("pace_vs.swing",8)],"weaknesses":[("pace_vs.bouncer",4),("spin_vs.googly_doosra",5),("pace_vs.slower_ball",5)],"aggression":6,"consistency":8},
    "Sanju Samson":          {"strengths":[("pace_vs.bouncer",9),("spin_vs.turn",8),("pace_vs.slower_ball",8)],"weaknesses":[("pace_vs.swing",5),("consistency",3),("pace_vs.line_and_length",5)],"aggression":8,"consistency":3},
    "Shivam Dube":           {"strengths":[("pace_vs.bouncer",9),("spin_vs.turn",8),("pace_vs.slower_ball",8)],"weaknesses":[("pace_vs.swing",4),("pace_vs.line_and_length",4),("spin_vs.googly_doosra",5)],"aggression":9,"consistency":6},
    "Ravindra Jadeja":       {"strengths":[("bowling.turn",9),("bowling.line_and_length",9),("pace_vs.line_and_length",8)],"weaknesses":[("bowling.googly_doosra_bowl",5),("bowling.bouncer",3),("pace_vs.bouncer",4)],"control":9,"aggression":6,"consistency":9},
    "M Pathirana":           {"strengths":[("bowling.yorker",10),("bowling.slower_ball",8),("bowling.bouncer",8)],"weaknesses":[("bowling.line_and_length",5),("bowling.swing",4),("bowling.drift_bowl",4)],"control":7,"consistency":7},
    "Devon Conway":          {"strengths":[("pace_vs.swing",9),("pace_vs.line_and_length",9),("spin_vs.turn",7)],"weaknesses":[("pace_vs.bouncer",5),("spin_vs.googly_doosra",4),("aggression",5)],"aggression":5,"consistency":9},
    "Sam Curran":            {"strengths":[("bowling.swing",9),("bowling.slower_ball",8),("bowling.yorker",7)],"weaknesses":[("bowling.bouncer",5),("bowling.turn",2),("pace_vs.bouncer",4)],"control":8,"aggression":7,"consistency":7},
    "Rohit Sharma":          {"strengths":[("pace_vs.bouncer",10),("pace_vs.slower_ball",8),("spin_vs.turn",5)],"weaknesses":[("pace_vs.swing",4),("pace_vs.line_and_length",4),("spin_vs.googly_doosra",4)],"aggression":8,"consistency":6},
    "Jasprit Bumrah":        {"strengths":[("bowling.yorker",10),("bowling.line_and_length",10),("bowling.bouncer",9)],"weaknesses":[("bowling.swing",7),("bowling.turn",1),("pace_vs.bouncer",5)],"control":10,"consistency":9},
    "Surya Kumar Yadav":     {"strengths":[("pace_vs.bouncer",10),("pace_vs.slower_ball",9),("spin_vs.turn",8)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("consistency",6)],"aggression":10,"consistency":6},
    "Hardik Pandya":         {"strengths":[("bowling.bouncer",9),("bowling.yorker",8),("pace_vs.bouncer",9)],"weaknesses":[("bowling.swing",5),("pace_vs.swing",5),("consistency",6)],"control":7,"aggression":9,"consistency":6},
    "Tilak Varma":           {"strengths":[("spin_vs.turn",9),("pace_vs.line_and_length",8),("spin_vs.googly_doosra",8)],"weaknesses":[("pace_vs.bouncer",5),("pace_vs.swing",5),("consistency",6)],"aggression":7,"consistency":7},
    "Trent Boult":           {"strengths":[("bowling.swing",10),("bowling.line_and_length",9),("bowling.yorker",8)],"weaknesses":[("bowling.bouncer",5),("bowling.slower_ball",6),("bowling.turn",1)],"control":9,"consistency":8},
    "Naman Dhir":            {"strengths":[("pace_vs.slower_ball",9),("pace_vs.yorker",8),("pace_vs.bouncer",7)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",4),("consistency",5)],"aggression":9,"consistency":5},
    "Virat Kohli":           {"strengths":[("pace_vs.line_and_length",10),("spin_vs.turn",9),("pace_vs.swing",8)],"weaknesses":[("pace_vs.bouncer",5),("spin_vs.googly_doosra",5),("pace_vs.slower_ball",6)],"aggression":7,"consistency":9},
    "Phil Salt":             {"strengths":[("pace_vs.bouncer",9),("pace_vs.line_and_length",7),("pace_vs.slower_ball",8)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",4),("spin_vs.turn",5)],"aggression":10,"consistency":6},
    "Rajat Patidar":         {"strengths":[("pace_vs.line_and_length",8),("spin_vs.turn",7),("pace_vs.bouncer",7)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("consistency",6)],"aggression":7,"consistency":6},
    "Bhuvneshwar Kumar":     {"strengths":[("bowling.swing",9),("bowling.line_and_length",9),("bowling.yorker",8)],"weaknesses":[("bowling.bouncer",5),("bowling.turn",1),("bowling.slower_ball",6)],"control":9,"consistency":8},
    "Josh Hazlewood":        {"strengths":[("bowling.line_and_length",10),("bowling.swing",8),("bowling.bouncer",7)],"weaknesses":[("bowling.yorker",6),("bowling.slower_ball",6),("bowling.turn",1)],"control":10,"consistency":9},
    "Mohammed Siraj":        {"strengths":[("bowling.swing",9),("bowling.bouncer",8),("bowling.line_and_length",8)],"weaknesses":[("bowling.yorker",6),("bowling.slower_ball",6),("control",6)],"control":7,"consistency":7},
    "Yuzvendra Chahal":      {"strengths":[("bowling.googly_doosra_bowl",10),("bowling.drift_bowl",9),("bowling.turn",8)],"weaknesses":[("bowling.bouncer",1),("bowling.yorker",1),("bowling.line_and_length",6)],"control":8,"consistency":8},
    "Sunil Narine":          {"strengths":[("bowling.googly_doosra_bowl",9),("bowling.turn",8),("pace_vs.line_and_length",8)],"weaknesses":[("bowling.bouncer",1),("spin_vs.googly_doosra",5),("bowling.drift_bowl",6)],"control":9,"aggression":8,"consistency":8},
    "Varun Chakaravarthy":   {"strengths":[("bowling.googly_doosra_bowl",10),("bowling.turn",8),("bowling.drift_bowl",8)],"weaknesses":[("bowling.line_and_length",6),("bowling.bouncer",1),("control",7)],"control":7,"consistency":8},
    "Harshit Rana":          {"strengths":[("bowling.bouncer",9),("bowling.line_and_length",8),("bowling.swing",7)],"weaknesses":[("bowling.yorker",6),("bowling.slower_ball",6),("control",7)],"control":7,"consistency":7},
    "Cameron Green":         {"strengths":[("pace_vs.bouncer",9),("bowling.bouncer",8),("bowling.line_and_length",7)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("bowling.swing",5)],"aggression":8,"consistency":7},
    "Rashid Khan":           {"strengths":[("bowling.googly_doosra_bowl",10),("bowling.topspin_bowl",9),("bowling.turn",9)],"weaknesses":[("bowling.bouncer",1),("bowling.swing",1),("bowling.line_and_length",7)],"control":9,"consistency":9},
    "Kagiso Rabada":         {"strengths":[("bowling.bouncer",10),("bowling.swing",9),("bowling.yorker",8)],"weaknesses":[("bowling.slower_ball",6),("bowling.turn",1),("bowling.drift_bowl",1)],"control":8,"consistency":8},
    "Mohammad Shami":        {"strengths":[("bowling.swing",10),("bowling.line_and_length",9),("bowling.bouncer",8)],"weaknesses":[("bowling.yorker",7),("bowling.slower_ball",6),("bowling.turn",1)],"control":9,"consistency":8},
    "Shubman Gill":          {"strengths":[("pace_vs.line_and_length",9),("pace_vs.swing",8),("spin_vs.turn",8)],"weaknesses":[("pace_vs.bouncer",5),("spin_vs.googly_doosra",5),("consistency",7)],"aggression":6,"consistency":8},
    "Jos Buttler":           {"strengths":[("pace_vs.bouncer",9),("pace_vs.swing",7),("spin_vs.turn",7)],"weaknesses":[("spin_vs.googly_doosra",5),("pace_vs.slower_ball",6),("consistency",6)],"aggression":9,"consistency":6},
    "Heinrich Klaasen":      {"strengths":[("pace_vs.bouncer",10),("pace_vs.slower_ball",9),("pace_vs.yorker",8)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("consistency",6)],"aggression":10,"consistency":6},
    "Travis Head":           {"strengths":[("pace_vs.bouncer",9),("pace_vs.swing",8),("spin_vs.turn",8)],"weaknesses":[("spin_vs.googly_doosra",5),("pace_vs.slower_ball",6),("consistency",7)],"aggression":9,"consistency":7},
    "Pat Cummins":           {"strengths":[("bowling.bouncer",10),("bowling.line_and_length",9),("bowling.swing",8)],"weaknesses":[("bowling.yorker",7),("bowling.slower_ball",7),("bowling.turn",1)],"control":9,"consistency":9},
    "Ishan Kishan":          {"strengths":[("spin_vs.turn",7),("spin_vs.googly_doosra",6),("pace_vs.bouncer",6)],"weaknesses":[("pace_vs.yorker",3),("pace_vs.line_and_length",4),("pace_vs.swing",5)],"aggression":8,"consistency":5},
    "Abhishek Sharma":       {"strengths":[("pace_vs.bouncer",8),("spin_vs.turn",7),("pace_vs.slower_ball",8)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",4),("pace_vs.line_and_length",5)],"aggression":9,"consistency":6},
    "Rishabh Pant":          {"strengths":[("spin_vs.turn",9),("pace_vs.bouncer",8),("spin_vs.googly_doosra",7)],"weaknesses":[("pace_vs.swing",5),("pace_vs.line_and_length",5),("consistency",5)],"aggression":9,"consistency":5},
    "KL Rahul":              {"strengths":[("pace_vs.swing",9),("pace_vs.line_and_length",9),("spin_vs.turn",8)],"weaknesses":[("pace_vs.bouncer",5),("aggression",5),("consistency",7)],"aggression":5,"consistency":7},
    "Axar Patel":            {"strengths":[("bowling.turn",8),("bowling.line_and_length",9),("bowling.drift_bowl",8)],"weaknesses":[("bowling.googly_doosra_bowl",5),("bowling.bouncer",1),("bowling.topspin_bowl",6)],"control":9,"consistency":9},
    "Mitchell Starc":        {"strengths":[("bowling.swing",10),("bowling.yorker",9),("bowling.bouncer",8)],"weaknesses":[("bowling.line_and_length",7),("bowling.slower_ball",7),("control",7)],"control":8,"consistency":7},
    "T. Natarajan":          {"strengths":[("bowling.yorker",9),("bowling.slower_ball",7),("bowling.swing",6)],"weaknesses":[("bowling.line_and_length",5),("bowling.bouncer",5),("control",4)],"control":4,"consistency":6},
    "David Miller":          {"strengths":[("pace_vs.bouncer",9),("pace_vs.yorker",8),("pace_vs.slower_ball",8)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("consistency",6)],"aggression":9,"consistency":6},
    "Kuldeep Yadav":         {"strengths":[("bowling.googly_doosra_bowl",10),("bowling.drift_bowl",9),("bowling.turn",8)],"weaknesses":[("bowling.line_and_length",6),("bowling.bouncer",1),("control",7)],"control":8,"consistency":7},
    "Shreyas Iyer":          {"strengths":[("spin_vs.turn",9),("pace_vs.line_and_length",8),("spin_vs.googly_doosra",7)],"weaknesses":[("pace_vs.bouncer",3),("pace_vs.swing",5),("consistency",7)],"aggression":7,"consistency":7},
    "Arshdeep Singh":        {"strengths":[("bowling.swing",9),("bowling.yorker",9),("bowling.slower_ball",8)],"weaknesses":[("bowling.bouncer",6),("bowling.line_and_length",7),("bowling.turn",1)],"control":8,"consistency":8},
    "Yashasvi Jaiswal":      {"strengths":[("pace_vs.bouncer",9),("pace_vs.swing",8),("spin_vs.turn",8)],"weaknesses":[("pace_vs.line_and_length",6),("spin_vs.googly_doosra",5),("consistency",7)],"aggression":9,"consistency":7},
    "Jofra Archer":          {"strengths":[("bowling.bouncer",10),("bowling.yorker",9),("bowling.swing",8)],"weaknesses":[("bowling.slower_ball",6),("bowling.turn",1),("bowling.drift_bowl",1)],"control":8,"consistency":7},
    "Ravi Bishnoi":          {"strengths":[("bowling.googly_doosra_bowl",9),("bowling.topspin_bowl",8),("bowling.turn",8)],"weaknesses":[("bowling.drift_bowl",6),("bowling.line_and_length",6),("control",7)],"control":7,"consistency":8},
    "Shimron Hetmyer":       {"strengths":[("pace_vs.bouncer",10),("pace_vs.slower_ball",9),("pace_vs.yorker",8)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",5),("consistency",5)],"aggression":10,"consistency":5},
    "Vaibhav Sooryavanshi":  {"strengths":[("pace_vs.bouncer",9),("pace_vs.slower_ball",8),("spin_vs.turn",7)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",4),("consistency",5)],"aggression":10,"consistency":5},
    "Nicholas Pooran":       {"strengths":[("pace_vs.bouncer",10),("pace_vs.slower_ball",9),("spin_vs.turn",8)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",5),("consistency",5)],"aggression":10,"consistency":5},
    "Anrich Nortje":         {"strengths":[("bowling.bouncer",10),("bowling.yorker",8),("bowling.line_and_length",8)],"weaknesses":[("bowling.swing",6),("bowling.slower_ball",6),("bowling.turn",1)],"control":8,"consistency":8},
    "Mayank Yadav":          {"strengths":[("bowling.bouncer",9),("bowling.yorker",8),("bowling.line_and_length",8)],"weaknesses":[("bowling.swing",6),("bowling.slower_ball",5),("control",7)],"control":7,"consistency":6},
    "Rachin Ravindra":       {"strengths":[("pace_vs.swing",8),("pace_vs.line_and_length",8),("spin_vs.turn",7)],"weaknesses":[("pace_vs.bouncer",5),("spin_vs.googly_doosra",4),("pace_vs.yorker",5)],"aggression":6,"consistency":7},
    "Dhruv Jurel":           {"strengths":[("pace_vs.line_and_length",7),("spin_vs.turn",7),("pace_vs.swing",6)],"weaknesses":[("pace_vs.bouncer",5),("spin_vs.googly_doosra",5),("aggression",5)],"aggression":5,"consistency":7},
    "Deepak Chahar":         {"strengths":[("bowling.swing",9),("bowling.line_and_length",8),("bowling.slower_ball",7)],"weaknesses":[("bowling.bouncer",5),("bowling.yorker",6),("bowling.turn",1)],"control":8,"consistency":7},

    # ── Remaining 56 XI players ───────────────────────────────────────────────

    # Batters
    "Sai Sudharsan":         {"strengths":[("pace_vs.line_and_length",9),("pace_vs.swing",8),("spin_vs.turn",8)],"weaknesses":[("pace_vs.bouncer",5),("spin_vs.googly_doosra",5),("pace_vs.slower_ball",5)],"aggression":6,"consistency":8},
    "Quinton de Kock":       {"strengths":[("pace_vs.swing",8),("pace_vs.bouncer",8),("spin_vs.turn",7)],"weaknesses":[("spin_vs.googly_doosra",4),("pace_vs.slower_ball",5),("consistency",6)],"aggression":8,"consistency":6},
    "Angkrish Raghuvanshi":  {"strengths":[("pace_vs.bouncer",8),("pace_vs.slower_ball",7),("spin_vs.turn",7)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",4),("consistency",5)],"aggression":9,"consistency":5},
    "Devdutt Padikkal":      {"strengths":[("pace_vs.swing",7),("pace_vs.line_and_length",8),("spin_vs.turn",7)],"weaknesses":[("pace_vs.bouncer",5),("spin_vs.googly_doosra",5),("aggression",5)],"aggression":5,"consistency":7},
    "Glenn Phillips":        {"strengths":[("pace_vs.bouncer",9),("spin_vs.turn",7),("pace_vs.slower_ball",8)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",4),("consistency",5)],"aggression":9,"consistency":5},
    "Rahul Tripathi":        {"strengths":[("pace_vs.bouncer",8),("pace_vs.slower_ball",7),("spin_vs.turn",6)],"weaknesses":[("pace_vs.swing",5),("pace_vs.line_and_length",5),("consistency",5)],"aggression":8,"consistency":5},
    "Rinku Singh":           {"strengths":[("pace_vs.yorker",9),("pace_vs.slower_ball",8),("pace_vs.bouncer",7)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("pace_vs.line_and_length",4)],"aggression":9,"consistency":6},
    "Rovman Powell":         {"strengths":[("pace_vs.bouncer",10),("pace_vs.slower_ball",8),("pace_vs.yorker",7)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",4),("consistency",4)],"aggression":10,"consistency":4},
    "Nehal Wadhera":         {"strengths":[("pace_vs.bouncer",8),("pace_vs.slower_ball",7),("spin_vs.turn",6)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",5),("consistency",5)],"aggression":8,"consistency":5},
    "Shashank Singh":        {"strengths":[("pace_vs.bouncer",8),("pace_vs.yorker",7),("pace_vs.slower_ball",7)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("consistency",5)],"aggression":8,"consistency":5},
    "Sherfane Rutherford":   {"strengths":[("pace_vs.bouncer",9),("pace_vs.slower_ball",8),("pace_vs.yorker",7)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",4),("consistency",4)],"aggression":10,"consistency":4},
    "Nitish Rana":           {"strengths":[("spin_vs.turn",8),("pace_vs.bouncer",7),("pace_vs.line_and_length",7)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("consistency",6)],"aggression":7,"consistency":6},
    "Tristan Stubbs":        {"strengths":[("pace_vs.bouncer",8),("pace_vs.slower_ball",8),("pace_vs.yorker",7)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",5),("consistency",5)],"aggression":9,"consistency":5},
    "Josh Inglis":           {"strengths":[("pace_vs.swing",7),("pace_vs.bouncer",7),("spin_vs.turn",6)],"weaknesses":[("spin_vs.googly_doosra",4),("pace_vs.slower_ball",5),("consistency",5)],"aggression":8,"consistency":5},

    # All-rounders
    "Venkatesh Iyer":        {"strengths":[("pace_vs.bouncer",9),("bowling.swing",7),("pace_vs.line_and_length",7)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",4),("bowling.yorker",5)],"aggression":9,"control":6,"consistency":6},
    "Tim David":             {"strengths":[("pace_vs.yorker",9),("pace_vs.slower_ball",9),("pace_vs.bouncer",8)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("consistency",5)],"aggression":10,"consistency":5},
    "Liam Livingstone":      {"strengths":[("pace_vs.bouncer",9),("spin_vs.turn",8),("bowling.turn",7)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",4),("bowling.line_and_length",5)],"aggression":10,"control":6,"consistency":5},
    "Jason Holder":          {"strengths":[("bowling.bouncer",8),("bowling.swing",8),("bowling.line_and_length",8)],"weaknesses":[("bowling.yorker",6),("bowling.slower_ball",6),("pace_vs.swing",5)],"control":8,"aggression":7,"consistency":7},
    "Marcus Stoinis":        {"strengths":[("pace_vs.bouncer",9),("bowling.bouncer",7),("pace_vs.slower_ball",8)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("bowling.swing",5)],"aggression":9,"control":6,"consistency":6},
    "Marco Jansen":          {"strengths":[("bowling.swing",9),("bowling.bouncer",8),("bowling.yorker",7)],"weaknesses":[("bowling.slower_ball",6),("bowling.turn",1),("pace_vs.bouncer",5)],"control":8,"aggression":6,"consistency":7},
    "Mitchell Marsh":        {"strengths":[("pace_vs.bouncer",8),("pace_vs.line_and_length",7),("bowling.swing",6)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("bowling.yorker",5)],"aggression":8,"control":6,"consistency":6},
    "Harshal Patel":         {"strengths":[("bowling.slower_ball",9),("bowling.yorker",8),("bowling.line_and_length",7)],"weaknesses":[("bowling.bouncer",4),("bowling.swing",5),("bowling.turn",1)],"control":8,"aggression":5,"consistency":7},
    "Nitish Kumar Reddy":    {"strengths":[("pace_vs.bouncer",7),("bowling.bouncer",7),("pace_vs.slower_ball",7)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("bowling.swing",5)],"aggression":7,"control":6,"consistency":6},
    "Kamindu Mendis":        {"strengths":[("spin_vs.turn",8),("spin_vs.googly_doosra",7),("bowling.turn",7)],"weaknesses":[("pace_vs.swing",5),("pace_vs.bouncer",5),("bowling.line_and_length",5)],"aggression":6,"control":6,"consistency":7},
    "Krunal Pandya":         {"strengths":[("bowling.turn",7),("bowling.line_and_length",8),("spin_vs.turn",7)],"weaknesses":[("bowling.googly_doosra_bowl",5),("pace_vs.swing",5),("bowling.bouncer",1)],"control":8,"aggression":6,"consistency":7},
    "Washington Sundar":     {"strengths":[("bowling.turn",7),("bowling.line_and_length",8),("pace_vs.line_and_length",7)],"weaknesses":[("bowling.googly_doosra_bowl",5),("bowling.bouncer",1),("pace_vs.bouncer",5)],"control":8,"aggression":5,"consistency":8},
    "Will Jacks":            {"strengths":[("spin_vs.turn",8),("pace_vs.bouncer",7),("bowling.turn",6)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("bowling.line_and_length",5)],"aggression":8,"control":5,"consistency":6},
    "Cooper Connolly":       {"strengths":[("pace_vs.bouncer",7),("bowling.swing",6),("pace_vs.line_and_length",7)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("bowling.yorker",5)],"aggression":7,"control":6,"consistency":6},
    "Azmatullah Omarzai":    {"strengths":[("pace_vs.bouncer",8),("bowling.line_and_length",7),("pace_vs.slower_ball",7)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("bowling.swing",5)],"aggression":8,"control":6,"consistency":6},
    "Ben Dwarshuis":         {"strengths":[("bowling.swing",8),("bowling.slower_ball",7),("bowling.line_and_length",7)],"weaknesses":[("bowling.bouncer",5),("bowling.yorker",6),("bowling.turn",1)],"control":7,"aggression":5,"consistency":6},
    "Shardul Thakur":        {"strengths":[("bowling.swing",7),("bowling.bouncer",7),("pace_vs.bouncer",7)],"weaknesses":[("bowling.line_and_length",5),("bowling.yorker",5),("consistency",5)],"control":6,"aggression":7,"consistency":5},
    "PWH de Silva":          {"strengths":[("bowling.turn",7),("spin_vs.turn",7),("bowling.googly_doosra_bowl",7)],"weaknesses":[("bowling.line_and_length",5),("pace_vs.swing",5),("bowling.bouncer",1)],"control":7,"aggression":5,"consistency":7},
    "Abdul Samad":           {"strengths":[("pace_vs.bouncer",8),("pace_vs.slower_ball",7),("pace_vs.yorker",7)],"weaknesses":[("pace_vs.swing",4),("spin_vs.googly_doosra",5),("consistency",5)],"aggression":9,"control":5,"consistency":5},
    "Matthew William Short": {"strengths":[("spin_vs.turn",7),("pace_vs.bouncer",7),("bowling.turn",6)],"weaknesses":[("pace_vs.swing",5),("spin_vs.googly_doosra",5),("bowling.line_and_length",5)],"aggression":8,"control":5,"consistency":6},

    # Pace bowlers
    "Sandeep Sharma":        {"strengths":[("bowling.swing",9),("bowling.line_and_length",9),("bowling.slower_ball",8)],"weaknesses":[("bowling.bouncer",4),("bowling.yorker",6),("bowling.turn",1)],"control":9,"consistency":8},
    "Anshul Kamboj":         {"strengths":[("bowling.swing",8),("bowling.bouncer",8),("bowling.line_and_length",8)],"weaknesses":[("bowling.yorker",6),("bowling.slower_ball",6),("bowling.turn",1)],"control":7,"consistency":7},
    "Auqib Nabi":            {"strengths":[("bowling.bouncer",8),("bowling.line_and_length",7),("bowling.swing",7)],"weaknesses":[("bowling.yorker",5),("bowling.slower_ball",5),("bowling.turn",1)],"control":7,"consistency":7},
    "Avesh Khan":            {"strengths":[("bowling.bouncer",8),("bowling.yorker",7),("bowling.line_and_length",7)],"weaknesses":[("bowling.swing",5),("bowling.slower_ball",6),("control",6)],"control":6,"consistency":6},
    "Kyle Jamieson":         {"strengths":[("bowling.bouncer",9),("bowling.swing",8),("bowling.line_and_length",8)],"weaknesses":[("bowling.yorker",6),("bowling.slower_ball",6),("bowling.turn",1)],"control":8,"consistency":7},
    "Lockie Ferguson":       {"strengths":[("bowling.bouncer",10),("bowling.yorker",8),("bowling.line_and_length",7)],"weaknesses":[("bowling.swing",5),("bowling.slower_ball",6),("bowling.turn",1)],"control":7,"consistency":7},
    "Prasidh Krishna":       {"strengths":[("bowling.bouncer",9),("bowling.swing",8),("bowling.line_and_length",8)],"weaknesses":[("bowling.yorker",6),("bowling.slower_ball",6),("bowling.turn",1)],"control":7,"consistency":7},
    "Matt Henry":            {"strengths":[("bowling.swing",9),("bowling.bouncer",7),("bowling.line_and_length",8)],"weaknesses":[("bowling.yorker",6),("bowling.slower_ball",6),("bowling.turn",1)],"control":8,"consistency":7},
    "Adam Milne":            {"strengths":[("bowling.bouncer",9),("bowling.yorker",7),("bowling.line_and_length",7)],"weaknesses":[("bowling.swing",5),("bowling.slower_ball",5),("control",6)],"control":6,"consistency":6},
    "Jaydev Unadkat":        {"strengths":[("bowling.swing",8),("bowling.slower_ball",7),("bowling.line_and_length",7)],"weaknesses":[("bowling.bouncer",5),("bowling.yorker",6),("bowling.turn",1)],"control":7,"consistency":7},
    "Mohsin Khan":           {"strengths":[("bowling.swing",9),("bowling.line_and_length",8),("bowling.slower_ball",7)],"weaknesses":[("bowling.bouncer",5),("bowling.yorker",6),("bowling.turn",1)],"control":8,"consistency":7},
    "Mukesh Kumar":          {"strengths":[("bowling.swing",8),("bowling.line_and_length",8),("bowling.bouncer",7)],"weaknesses":[("bowling.yorker",6),("bowling.slower_ball",6),("bowling.turn",1)],"control":7,"consistency":7},
    "Mustafizur Rahman":     {"strengths":[("bowling.slower_ball",10),("bowling.swing",8),("bowling.line_and_length",7)],"weaknesses":[("bowling.bouncer",5),("bowling.yorker",6),("control",6)],"control":6,"consistency":7},
    "NT Ellis":              {"strengths":[("bowling.slower_ball",8),("bowling.yorker",7),("bowling.bouncer",7)],"weaknesses":[("bowling.swing",5),("bowling.line_and_length",5),("control",6)],"control":6,"consistency":6},
    "Ishant Sharma":         {"strengths":[("bowling.bouncer",9),("bowling.swing",8),("bowling.line_and_length",7)],"weaknesses":[("bowling.yorker",6),("bowling.slower_ball",5),("bowling.turn",1)],"control":7,"consistency":7},
    "KK Ahmed":              {"strengths":[("bowling.swing",7),("bowling.line_and_length",7),("bowling.bouncer",6)],"weaknesses":[("bowling.yorker",5),("bowling.slower_ball",5),("control",5)],"control":5,"consistency":6},
    "Praful Hinge":          {"strengths":[("bowling.bouncer",7),("bowling.line_and_length",7),("bowling.swing",6)],"weaknesses":[("bowling.yorker",5),("bowling.slower_ball",5),("control",5)],"control":5,"consistency":5},
    "Tushar Deshpande":      {"strengths":[("bowling.yorker",8),("bowling.bouncer",7),("bowling.line_and_length",7)],"weaknesses":[("bowling.swing",5),("bowling.slower_ball",6),("control",6)],"control":6,"consistency":6},
    "Yash Dayal":            {"strengths":[("bowling.yorker",8),("bowling.swing",7),("bowling.line_and_length",7)],"weaknesses":[("bowling.bouncer",5),("bowling.slower_ball",6),("bowling.turn",1)],"control":7,"consistency":7},

    # Spin bowlers
    "Rahul Chahar":          {"strengths":[("bowling.googly_doosra_bowl",8),("bowling.turn",7),("bowling.topspin_bowl",7)],"weaknesses":[("bowling.line_and_length",6),("bowling.bouncer",1),("control",6)],"control":6,"consistency":7},
    "Noor Ahmad":            {"strengths":[("bowling.googly_doosra_bowl",8),("bowling.turn",7),("bowling.drift_bowl",7)],"weaknesses":[("bowling.line_and_length",6),("bowling.bouncer",1),("control",6)],"control":6,"consistency":7},
    "Suyash Sharma":         {"strengths":[("bowling.googly_doosra_bowl",8),("bowling.turn",7),("bowling.topspin_bowl",7)],"weaknesses":[("bowling.line_and_length",6),("bowling.bouncer",1),("control",6)],"control":6,"consistency":6},
}

ARCHETYPES = {
    "BAT":  {"aggression":6,"consistency":6},
    "WK":   {"aggression":6,"consistency":6},
    "AR":   {"aggression":6,"consistency":6,"control":6},
    "BOWL": {"control":7,"consistency":7,"aggression":4},
}

def apply_override(metrics, key, value):
    parts = key.split(".")
    if len(parts) == 1:
        metrics[parts[0]] = value
    elif len(parts) == 2:
        s, f = parts
        if s in metrics and isinstance(metrics[s], dict):
            metrics[s][f] = value

def derive_badges(metrics, rating, role):
    default = get_default(rating)
    scored = []
    if role in ("BAT","WK","AR"):
        for k,v in metrics["pace_vs"].items():
            key = f"pace_vs.{k}"
            if key in METRIC_LABELS: scored.append((v-default, key, v, *METRIC_LABELS[key]))
        for k,v in metrics["spin_vs"].items():
            key = f"spin_vs.{k}"
            if key in METRIC_LABELS: scored.append((v-default, key, v, *METRIC_LABELS[key]))
    if role in ("BOWL","AR"):
        for k,v in metrics["bowling"].items():
            key = f"bowling.{k}"
            if key in METRIC_LABELS: scored.append((v-default, key, v, *METRIC_LABELS[key]))
    for k in ("control","consistency","aggression"):
        if k in metrics and k in METRIC_LABELS:
            scored.append((metrics[k]-default, k, metrics[k], *METRIC_LABELS[k]))
    scored.sort(key=lambda x: x[0], reverse=True)
    strengths  = [{"label":s[3],"value":s[2]} for s in scored if s[0]>0][:2]
    weaknesses = [{"label":s[4],"value":s[2]} for s in scored if s[0]<0][-2:]
    return {"strengths":strengths,"weaknesses":weaknesses}

def generate_for_player(player, has_override):
    rating, role, name = player["rating"], player["role"], player["name"]
    metrics = make_default_metrics(rating)
    arch = ARCHETYPES.get(role, ARCHETYPES["BAT"])
    for k,v in arch.items():
        metrics[k] = v
    if has_override:
        ov = PLAYER_OVERRIDES[name]
        for (key,val) in ov.get("strengths",[]): apply_override(metrics, key, val)
        for (key,val) in ov.get("weaknesses",[]): apply_override(metrics, key, val)
        for k in ("control","aggression","consistency"):
            if k in ov: metrics[k] = ov[k]
    return {
        "metrics": metrics,
        "auction_badges": derive_badges(metrics, rating, role),
        "has_individual_profile": has_override,
    }

with open(XI_PATH,    encoding="utf-8") as f: xi_players    = json.load(f)
with open(BENCH_PATH, encoding="utf-8") as f: bench_players = json.load(f)

if os.path.exists(DB_PATH):
    with open(DB_PATH, encoding="utf-8") as f: player_db = json.load(f)
    print(f"Loaded existing player_db with {len(player_db)} entries")
else:
    player_db = {}

xi_with = xi_without = bench_gen = 0

for p in xi_players:
    name = p["name"]
    # FIXED: only skip if entry already has 'metrics' key (new schema)
    if name in player_db and "metrics" in player_db[name]:
        continue
    has_ov = name in PLAYER_OVERRIDES
    if has_ov: xi_with += 1
    else: xi_without += 1
    player_db[name] = generate_for_player(p, has_ov)

for p in bench_players:
    name = p["name"]
    if name in player_db and "metrics" in player_db[name]:
        continue
    player_db[name] = generate_for_player(p, False)
    bench_gen += 1

with open(DB_PATH, "w", encoding="utf-8") as f:
    json.dump(player_db, f, indent=2, ensure_ascii=False)

print(f"\n✓ player_db.json — {len(player_db)} total entries")
print(f"  XI with individual profiles : {xi_with}")
print(f"  XI using defaults only      : {xi_without}")
print(f"  Bench (archetype defaults)  : {bench_gen}")
print(f"\nNext step: run update_data_js.py")
# This block intentionally left blank — overrides added via str_replace below