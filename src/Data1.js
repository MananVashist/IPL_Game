// src/Data.js

// ─── 1. OFFICIAL FRANCHISE META & LOGOS ───────────────────────────────────────
export const IPL_LOGO = "https://documents.iplt20.com/ipl/assets/images/ipl-logo-new-old.png";

export const TEAM_META = {
  RCB: { name: "Royal Challengers Bengaluru", color: "#c8102e", bg: "#1a0505", abbr: "RCB", logo: "https://documents.iplt20.com/ipl/RCB/Logos/Logooutline/RCBoutline.png" },
  MI:  { name: "Mumbai Indians", color: "#004ba0", bg: "#000d20", abbr: "MI",  logo: "https://documents.iplt20.com/ipl/MI/Logos/Logooutline/MIoutline.png" },
  CSK: { name: "Chennai Super Kings", color: "#f9cd05", bg: "#1a1500", abbr: "CSK", logo: "https://documents.iplt20.com/ipl/CSK/logos/Logooutline/CSKoutline.png" },
  KKR: { name: "Kolkata Knight Riders", color: "#3a225d", bg: "#0f0518", abbr: "KKR", logo: "https://documents.iplt20.com/ipl/KKR/Logos/Logooutline/KKRoutline.png" },
  GT:  { name: "Gujarat Titans", color: "#1c1c6e", bg: "#070718", abbr: "GT",  logo: "https://documents.iplt20.com/ipl/GT/Logos/Logooutline/GToutline.png" },
  SRH: { name: "Sunrisers Hyderabad", color: "#f26522", bg: "#1a0800", abbr: "SRH", logo: "https://documents.iplt20.com/ipl/SRH/Logos/Logooutline/SRHoutline.png" },
  DC:  { name: "Delhi Capitals", color: "#004c97", bg: "#000d20", abbr: "DC",  logo: "https://documents.iplt20.com/ipl/DC/Logos/LogoOutline/DCoutline.png" },
  PBKS:{ name: "Punjab Kings", color: "#aa0000", bg: "#1a0000", abbr: "PBKS", logo: "https://documents.iplt20.com/ipl/PBKS/Logos/Logooutline/PBKSoutline.png" },
  RR:  { name: "Rajasthan Royals", color: "#e8197d", bg: "#1a0010", abbr: "RR",  logo: "https://documents.iplt20.com/ipl/RR/Logos/RR_Logo.png" },
  LSG: { name: "Lucknow Super Giants", color: "#a0e6ff", bg: "#001a20", abbr: "LSG", logo: "https://documents.iplt20.com/ipl/LSG/Logos/Logooutline/LSGoutline.png" }
};

// ─── 2. VENUE PROFILES (PITCH CONDITIONS) ────────────────────────────────────
export const VENUES = {
  CHINNASWAMY: { id: "CHINNASWAMY", name: "M. Chinnaswamy (BLR)", type: "Flat Deck / Short Boundaries", paceMod: 1.15, spinMod: 0.85, parScore: 195, desc: "A graveyard for bowlers. Highly rewards Enforcers and aggressive powerplay batting." },
  CHEPAUK:     { id: "CHEPAUK",     name: "M.A. Chidambaram (MAA)", type: "Slow / Turning",             paceMod: 0.9,  spinMod: 1.3,  parScore: 160, desc: "Grips and turns. Rewards anchors and strict-length spinners. Pacers using cutters succeed." },
  WANKHEDE:    { id: "WANKHEDE",    name: "Wankhede (BOM)",         type: "Red Soil / True Bounce",     paceMod: 1.1,  spinMod: 0.9,  parScore: 185, desc: "True bounce rewards pure strokeplay. Dew is a major factor in the second innings." },
  EDEN:        { id: "EDEN",        name: "Eden Gardens (CCU)",     type: "Pacy / Swing",               paceMod: 1.2,  spinMod: 0.95, parScore: 180, desc: "Good carry for fast bowlers, early swing available under lights. Fast outfield." },
  KOTLA:       { id: "KOTLA",       name: "Arun Jaitley (DEL)",     type: "Low & Slow",                 paceMod: 0.85, spinMod: 1.15, parScore: 165, desc: "Sluggish pitch. Cutters and variations are highly rewarded. Hard to hit through the line." }
};

// ─── 3. STRICT POSITIONAL MATRIX ─────────────────────────────────────────────
export const POSITIONS = [
  { id: "OPENER",   label: "Openers",        required: 2 },
  { id: "NO3",      label: "No. 3",          required: 1 },
  { id: "NO4",      label: "No. 4",          required: 1 },
  { id: "NO5",      label: "No. 5",          required: 1 },
  { id: "FINISHER", label: "Finishers (6-7)", required: 2 },
  { id: "PACER",    label: "Pace Bowlers",   required: 3 },
  { id: "SPIN",     label: "Spin Bowlers",   required: 1 }
];

// ─── 4. PLAYER ARCHETYPES ─────────────────────────────────────────────────────
export const ARCHETYPES = {
  BAT: {
    DYNAMO:   { id: "DYNAMO",   name: "Dynamo",   desc: "Exploits fielding restrictions aggressively.", baseSR: 155, consistency: 0.70 },
    ANCHOR:   { id: "ANCHOR",   name: "Anchor",   desc: "Prizes wicket heavily, rotates strike.",       baseSR: 130, consistency: 0.95 },
    ENFORCER: { id: "ENFORCER", name: "Enforcer", desc: "Attacks match-ups, hits through the line.",   baseSR: 145, consistency: 0.80 },
    FINISHER: { id: "FINISHER", name: "Finisher", desc: "Explosive at the death, high risk.",          baseSR: 165, consistency: 0.65 }
  },
  BOWL: {
    STRIKE:       { id: "STRIKE",       name: "Strike Bowler",      desc: "Hunts wickets, uses attacking lines.",       wktProb: 1.30, econMod: 1.15 },
    RESTRICTOR:   { id: "RESTRICTOR",   name: "Restrictor",         desc: "Bowls dry, builds dot-ball pressure.",       wktProb: 0.85, econMod: 0.80 },
    VARIATION:    { id: "VARIATION",    name: "Variation Specialist",desc: "Thrives at the death with cutters.",        wktProb: 1.10, econMod: 0.95 },
    ENFORCER_BOWL:{ id: "ENFORCER_BOWL",name: "Pace Enforcer",      desc: "Hits the deck hard, forces errors.",        wktProb: 1.10, econMod: 1.05 }
  }
};

// ─── 5. STRUCTURED AUCTION SETS ──────────────────────────────────────────────
export const AUCTION_SETS = [
  { id: "M1",  name: "Marquee Set 1" },
  { id: "M2",  name: "Marquee Set 2" },
  { id: "CB1", name: "Capped Batters" },
  { id: "CA1", name: "Capped All-Rounders" },
  { id: "CW1", name: "Capped Wicket-Keepers" },
  { id: "CP1", name: "Capped Fast Bowlers" },
  { id: "CS1", name: "Capped Spinners" },
  { id: "UB1", name: "Uncapped Batters" },
  { id: "UA1", name: "Uncapped All-Rounders" },
  { id: "UP1", name: "Uncapped Fast Bowlers" },
  { id: "US1", name: "Uncapped Spinners" }
];

// ─── PLAYER CONSTRUCTOR ───────────────────────────────────────────────────────
// injured flag: marks players who didn't play last match due to injury
const P = (id, name, subRole, archetype, salary, ovs = false, setCat = "UB1", rating = 75, injured = false) => ({
  id, name, subRole, archetype, salary, overseas: ovs, setCategory: setCat, rating,
  role: ["PACER","SPIN"].includes(subRole) ? (subRole === "SPIN" ? "SPIN" : "PACE")
      : ["OPENER","NO3","NO4"].includes(subRole) ? "BAT" : "AR",
  matchLog: [], fatigue: 0, loyalty: 50, team: null,
  basePrice: Math.max(0.5, Math.floor(salary * 0.3 * 10) / 10),
  dropped: false, injured
});

// ─── 6. IPL 2026 SQUADS ───────────────────────────────────────────────────────
// Salaries from cricjosh.in/ipl-2026-salary per team + ESPNcricinfo
// Game fiction: Kuldeep Yadav → LSG, Rishabh Pant → DC (lower trade values)
//               Mohammed Shami → LSG (from SRH), Ravindra Jadeja → RR (from CSK)
//               Sanju Samson → CSK (from RR)
// Jason Holder moved from FREE_AGENTS to GT squad (confirmed in IPL 2026 Final XI)
// Nandre Burger moved from FREE_AGENTS to RR squad (confirmed in IPL 2026 Eliminator XI)
// Josh Inglis moved from PBKS to LSG (confirmed in IPL 2026 M68 XI — real team was LSG)

export const SQUADS_BASE_DATA = {

  // ── RCB (19 players) ─────────────────────────────────────────────────────────
  // Last match: IPL 2026 Final vs GT, May 31
  // XI: Kohli(1) Padikkal(2) Patidar(3) Krunal(4) Tim David(5) Jitesh(6) Shepherd(7) Bhuvi(8) Duffy(9) Hazlewood(10) Rasikh(11)
  // Impact sub used: Venkatesh Iyer (in for Duffy, innings 1 ov 13.6) — Iyer is at KKR in our roster
  // Bench: Phil Salt, Suyash Sharma, Swapnil Singh, Abhinandan Singh, Lungi Ngidi, Nuwan Thushara, Yash Dayal
  RCB: [
    P("rcb1",  "Virat Kohli",       "OPENER",  "ANCHOR",        21.0,  false, "M1",  95),
    P("rcb15", "Devdutt Padikkal",  "NO3",     "ANCHOR",         0.8,  false, "CB1", 80),
    P("rcb2",  "Rajat Patidar",     "NO3",     "ENFORCER",      11.0,  false, "CB1", 88),
    P("rcb4",  "Krunal Pandya",     "FINISHER","RESTRICTOR",     5.75, false, "CA1", 81),
    P("rcb8",  "Tim David",         "FINISHER","FINISHER",       3.0,  true,  "CA1", 82),
    P("rcb7",  "Jitesh Sharma",     "FINISHER","FINISHER",       3.6,  false, "CW1", 84),
    P("rcb13", "Romario Shepherd",  "FINISHER","ENFORCER",       1.5,  true,  "CA1", 79),
    P("rcb10", "Bhuvneshwar Kumar", "PACER",   "VARIATION",      2.0,  false, "M2",  82),
    P("rcb20", "Jacob Duffy",       "PACER",   "STRIKE",         1.2,  true,  "CP1", 76),
    P("rcb5",  "Josh Hazlewood",    "PACER",   "RESTRICTOR",     5.2,  true,  "M2",  89),
    P("rcb14", "Rasikh Salam",      "PACER",   "VARIATION",      1.4,  false, "UP1", 75),
    // Bench
    P("rcb3",  "Phil Salt",         "OPENER",  "DYNAMO",        11.5,  true,  "M2",  87),
    P("rcb6",  "Yash Dayal",        "PACER",   "VARIATION",      5.0,  false, "CP1", 80),
    P("rcb9",  "Jacob Bethell",     "FINISHER","ENFORCER",       2.6,  true,  "CA1", 79),
    P("rcb11", "Lungi Ngidi",       "PACER",   "STRIKE",         2.0,  true,  "CP1", 78),
    P("rcb12", "Nuwan Thushara",    "PACER",   "STRIKE",         1.6,  true,  "CP1", 77),
    P("rcb16", "Swapnil Singh",     "SPIN",    "RESTRICTOR",     0.5,  false, "US1", 72),
    P("rcb17", "Abhinav Manohar",   "NO4",     "ENFORCER",       0.4,  false, "CB1", 75),
    P("rcb18", "Suyash Sharma",     "SPIN",    "STRIKE",         0.3,  false, "US1", 76),
    P("rcb19", "Manoj Bhandage",    "FINISHER","ENFORCER",       0.3,  false, "UA1", 70)
  ],

  // ── MI (18 players) ──────────────────────────────────────────────────────────
  // Last match: M69 vs RR (Wankhede), May 24 — MI lost, eliminated
  // XI: Rickelton(1) Naman Dhir(2) SKY(3) Tilak(4) Hardik(5) Jacks(6) Bosch(7) Deepak Chahar(8) Shardul(9) Ghazanfar(10) Raghu(11)
  // Impact bench: Rohit Sharma (used), Mayank Rawat, Robin Minz, Krish Bhagat, Trent Boult
  // Note: Bumrah rested (injured flag), Rohit on bench
  MI: [
    P("mi10", "Ryan Rickelton",      "OPENER",  "DYNAMO",         2.0,  true,  "CW1", 79),
    P("mi13", "Naman Dhir",          "NO3",     "ENFORCER",       1.2,  false, "UB1", 77),
    P("mi2",  "Suryakumar Yadav",    "NO4",     "DYNAMO",        16.35, false, "M1",  96),
    P("mi5",  "Tilak Varma",         "NO5",     "ANCHOR",         8.0,  false, "CB1", 85),
    P("mi3",  "Hardik Pandya",       "FINISHER","FINISHER",      16.35, false, "M1",  91),
    P("mi9",  "Will Jacks",          "OPENER",  "DYNAMO",         2.4,  true,  "M2",  82),
    P("mi15", "Corbin Bosch",        "PACER",   "ENFORCER_BOWL",  0.75, true,  "CP1", 76),
    P("mi21", "Akash Maharaj Singh", "PACER",   "VARIATION",      0.3,  false, "UP1", 71),
    P("mi7",  "Shardul Thakur",      "FINISHER","ENFORCER",       3.0,  false, "CA1", 82),
    P("mi14", "Allah Ghazanfar",     "SPIN",    "STRIKE",         1.0,  true,  "US1", 78),
    P("mi11", "Raghu Sharma",        "PACER",   "VARIATION",      0.5,  false, "UP1", 74),
    // Bench
    P("mi4",  "Rohit Sharma",        "OPENER",  "ENFORCER",      16.3,  false, "M1",  89),
    P("mi1",  "Jasprit Bumrah",      "PACER",   "STRIKE",        18.0,  false, "M1",  98, true), // rested/injured last match
    P("mi6",  "Trent Boult",         "PACER",   "STRIKE",         4.5,  true,  "M1",  88),
    P("mi8",  "Sherfane Rutherford", "FINISHER","FINISHER",       2.5,  true,  "CA1", 79),
    P("mi12", "Mitchell Santner",    "SPIN",    "RESTRICTOR",     1.5,  true,  "CA1", 81),
    P("mi16", "Raj Angad Bawa",      "FINISHER","ENFORCER",       0.5,  false, "UA1", 75),
    P("mi17", "Robin Minz",          "FINISHER","DYNAMO",         0.3,  false, "UW1", 74),
    P("mi18", "Danish Malewar",      "OPENER",  "ANCHOR",         0.3,  false, "UB1", 71)
  ],

  // ── CSK (23 players) ─────────────────────────────────────────────────────────
  // Last match: M66 vs GT (Ahmedabad), May 21 — CSK lost, eliminated
  // XI: Sanju(1) Ruturaj(2) Urvil(3) Brevis(4) Dube(5) Kartik Sharma(6) Overton(7) Akeal Hosein(8) Noor(9) Mukesh Choudhary(10) Gurjapneet(11)
  // Impact sub: Kartik Sharma (came in during match)
  // MS Dhoni absent — finger injury, returned to Ranchi
  CSK: [
    P("csk2",  "Sanju Samson",       "NO3",     "ENFORCER",      18.0,  false, "M1",  90),
    P("csk1",  "Ruturaj Gaikwad",    "OPENER",  "ANCHOR",        18.0,  false, "M1",  90),
    P("csk20", "Urvil Patel",        "OPENER",  "DYNAMO",         0.5,  false, "CW1", 74),
    P("csk21", "Dewald Brevis",      "NO4",     "DYNAMO",         0.3,  true,  "CB1", 79),
    P("csk4",  "Shivam Dube",        "NO4",     "ENFORCER",      12.0,  false, "CB1", 85),
    P("csk24", "Kartik Sharma",      "NO3",     "ENFORCER",      14.2,  false, "UB1", 80),
    P("csk10", "Jamie Overton",      "PACER",   "ENFORCER_BOWL",  1.5,  true,  "CP1", 79),
    P("csk15", "Akeal Hosein",       "SPIN",    "RESTRICTOR",     1.0,  true,  "CS1", 79),
    P("csk8",  "Noor Ahmad",         "SPIN",    "STRIKE",         2.6,  true,  "CS1", 83),
    P("csk16", "Mukesh Choudhary",   "PACER",   "VARIATION",      0.5,  false, "UP1", 77),
    P("csk25", "Gurjapneet Singh",   "PACER",   "STRIKE",         0.3,  false, "UP1", 72),
    // Bench
    P("csk6",  "MS Dhoni",           "FINISHER","ANCHOR",         4.0,  false, "CW1", 78, true), // absent — finger injury
    P("csk5",  "Devon Conway",       "OPENER",  "ANCHOR",         6.25, true,  "M2",  86),
    P("csk7",  "Rachin Ravindra",    "NO3",     "ENFORCER",       4.0,  true,  "M2",  84),
    P("csk3",  "Matt Henry",         "PACER",   "STRIKE",         2.0,  true,  "CP1", 82),
    P("csk9",  "Deepak Chahar",      "PACER",   "VARIATION",      1.75, false, "CP1", 82),
    P("csk11", "Daryl Mitchell",     "NO4",     "ANCHOR",         1.4,  true,  "CA1", 82),
    P("csk12", "Nathan Ellis",       "PACER",   "VARIATION",      1.25, true,  "CP1", 81),
    P("csk13", "Rahul Tripathi",     "NO3",     "DYNAMO",         1.2,  false, "CB1", 80),
    P("csk14", "Maheesh Theekshana", "SPIN",    "RESTRICTOR",     1.0,  true,  "CS1", 83),
    P("csk17", "Ramakrishna Ghosh",  "OPENER",  "DYNAMO",         0.3,  false, "UW1", 73),
    P("csk18", "Kamlesh Nagarkoti",  "PACER",   "ENFORCER_BOWL",  0.4,  false, "CP1", 76),
    P("csk19", "Ayush Mhatre",       "OPENER",  "DYNAMO",         0.3,  false, "UB1", 75),
    P("csk22", "Shreyas Gopal",      "SPIN",    "VARIATION",      0.3,  false, "US1", 76),
    P("csk23", "Khaleel Ahmed",      "PACER",   "STRIKE",         0.3,  false, "CP1", 78)
  ],

  // ── KKR (20 players) ─────────────────────────────────────────────────────────
  // Last match: M70 vs DC (Eden Gardens), May 24 — KKR lost, eliminated
  // XI: Rahane(1) Tejasvi Dahiya(2) Cameron Green(3) Rovman Powell(4) Manish Pandey(5) Rinku(6) Narine(7) Anukul Roy(8) Varun(9) Saurabh Dubey(10) Kartik Tyagi(11)
  // Matheesha Pathirana — injured (lasted 8 deliveries, signed replacement Luvnith Sisodia)
  // Angkrish Raghuvanshi — finger injury (missed this match)
  KKR: [
    P("kkr17", "Ajinkya Rahane",       "NO4",     "ANCHOR",         1.5,  false, "CB1", 74),
    P("kkr21", "Tejasvi Dahiya",       "OPENER",  "DYNAMO",         0.3,  false, "UB1", 71),
    P("kkr1",  "Cameron Green",        "FINISHER","ENFORCER",      25.2,  true,  "M1",  90),
    P("kkr16", "Rovman Powell",        "FINISHER","ENFORCER",       1.5,  true,  "CA1", 82),
    P("kkr18", "Manish Pandey",        "NO4",     "ANCHOR",         1.1,  false, "CB1", 74),
    P("kkr2",  "Rinku Singh",          "FINISHER","FINISHER",      13.0,  false, "M1",  88),
    P("kkr4",  "Sunil Narine",         "OPENER",  "DYNAMO",        12.0,  true,  "M1",  90),
    P("kkr22", "Anukul Roy",           "SPIN",    "VARIATION",      0.3,  false, "UA1", 73),
    P("kkr3",  "Varun Chakravarthy",   "SPIN",    "RESTRICTOR",    12.0,  false, "M1",  87),
    P("kkr23", "Saurabh Dubey",        "SPIN",    "VARIATION",      0.3,  false, "US1", 70),
    P("kkr24", "Kartik Tyagi",         "PACER",   "VARIATION",      0.5,  false, "CP1", 74),
    // Bench
    P("kkr5",  "Matheesha Pathirana",  "PACER",   "STRIKE",        18.0,  true,  "M1",  89, true), // injured mid-season
    P("kkr11", "Angkrish Raghuvanshi", "NO3",     "ANCHOR",         2.0,  false, "CB1", 78, true), // finger injury last match
    P("kkr8",  "Venkatesh Iyer",       "NO3",     "ENFORCER",       6.25, false, "M2",  83),
    P("kkr9",  "Quinton de Kock",      "OPENER",  "DYNAMO",         3.6,  true,  "CW1", 85),
    P("kkr10", "Anrich Nortje",        "PACER",   "STRIKE",         2.4,  true,  "CP1", 86),
    P("kkr12", "Moeen Ali",            "NO4",     "ENFORCER",       2.0,  true,  "CA1", 83),
    P("kkr13", "Finn Allen",           "OPENER",  "DYNAMO",         2.0,  true,  "CB1", 80),
    P("kkr14", "Vaibhav Arora",        "PACER",   "VARIATION",      1.8,  false, "CP1", 79),
    P("kkr15", "Spencer Johnson",      "PACER",   "STRIKE",         1.5,  true,  "CP1", 81),
    P("kkr6",  "Harshit Rana",         "PACER",   "ENFORCER_BOWL",  4.0,  false, "CP1", 83),
    P("kkr7",  "Ramandeep Singh",      "FINISHER","ENFORCER",       4.0,  false, "CB1", 80),
    P("kkr19", "Umran Malik",          "PACER",   "ENFORCER_BOWL",  0.75, false, "CP1", 76),
    P("kkr20", "Mayank Markande",      "SPIN",    "VARIATION",      0.5,  false, "CS1", 74)
  ],

  // ── RR (23 players) ──────────────────────────────────────────────────────────
  // Last match: Eliminator vs SRH (New Chandigarh), May 27 — RR won, advanced
  // XI: Jaiswal(1) Sooryavanshi(2) Jurel(3) Parag(4) dc16-Ferreira*(5) Shubham Dubey(6) Shanaka(7) Archer(8) Burger(9) Yash Raj Punja(10) Brijesh Sharma(11)
  // *Donovan Ferreira (dc16) traded mid-season to RR — listed in DC in Data.js. Used in lineup via dc16 id.
  // Impact sub used: Ravindra Jadeja (in for Shubham Dubey ov 17.4)
  RR: [
    P("rr1",  "Yashasvi Jaiswal",    "OPENER",  "DYNAMO",        18.0,  false, "M1",  91),
    P("rr14", "Vaibhav Suryavanshi", "OPENER",  "DYNAMO",         1.1,  false, "UB1", 82),
    P("rr3",  "Dhruv Jurel",         "FINISHER","ANCHOR",        14.0,  false, "M1",  84),
    P("rr2",  "Riyan Parag",         "NO4",     "ENFORCER",      14.0,  false, "M1",  86),
    P("rr20", "Dasun Shanaka",       "FINISHER","ENFORCER",       1.5,  true,  "CA1", 80),
    P("rr15", "Shubham Dubey",       "NO5",     "ENFORCER",       0.8,  false, "UB1", 74),
    P("rr4",  "Ravindra Jadeja",     "FINISHER","RESTRICTOR",    14.0,  false, "M1",  89),
    P("rr8",  "Jofra Archer",        "PACER",   "STRIKE",         3.0,  true,  "M2",  88),
    P("rr21", "Nandre Burger",       "PACER",   "STRIKE",         1.5,  true,  "CP1", 80),
    P("rr22", "Yash Raj Punja",      "SPIN",    "VARIATION",      0.3,  false, "US1", 71),
    P("rr23", "Brijesh Sharma",      "PACER",   "VARIATION",      0.3,  false, "UP1", 70),
    // Bench
    P("rr5",  "Ravi Bishnoi",        "SPIN",    "STRIKE",        11.0,  false, "M1",  85),
    P("rr6",  "Shimron Hetmyer",     "FINISHER","FINISHER",      11.0,  true,  "M1",  85),
    P("rr7",  "Sandeep Sharma",      "PACER",   "VARIATION",      4.0,  false, "CP1", 82),
    P("rr9",  "Tushar Deshpande",    "PACER",   "VARIATION",      2.8,  false, "CP1", 81),
    P("rr10", "Fazalhaq Farooqi",    "PACER",   "STRIKE",         2.0,  true,  "CP1", 81),
    P("rr11", "Wanindu Hasaranga",   "SPIN",    "STRIKE",         1.5,  true,  "CS1", 87),
    P("rr12", "Nitish Rana",         "NO4",     "ANCHOR",         1.5,  false, "CB1", 79),
    P("rr13", "Kwena Maphaka",       "PACER",   "STRIKE",         1.5,  true,  "CP1", 78),
    P("rr16", "Akash Madhwal",       "PACER",   "ENFORCER_BOWL",  0.75, false, "CP1", 78),
    P("rr17", "Kumar Kartikeya",     "SPIN",    "VARIATION",      0.4,  false, "US1", 76),
    P("rr18", "Kunal Rathore",       "OPENER",  "ANCHOR",         0.3,  false, "UW1", 73),
    P("rr19", "Yudhvir Singh Charak","PACER",   "STRIKE",         0.5,  false, "UP1", 73)
  ],

  // ── DC (20 players) ──────────────────────────────────────────────────────────
  // Last match: M70 vs KKR (Eden Gardens), May 24 — DC won (but already eliminated)
  // XI: Porel(1) KL Rahul(2) Sahil Parakh(3) Stubbs(4) David Miller(5) Axar(6) Ashutosh(7) Madhav Tiwari(8) Auqib Nabi(9) Starc(10) Lungi Ngidi(11)
  // Impact sub used: Kuldeep Yadav (came in — game fiction: Kuldeep is at LSG, so use Vipraj Nigam instead)
  // Note: In game fiction Pant is at DC, Kuldeep at LSG. Lungi is at RCB in our roster (rcb11).
  //       DC last XI uses dc lineup with available players.
  DC: [
    P("dc6",  "Abishek Porel",       "NO3",     "DYNAMO",         4.0,  false, "CW1", 79),
    P("dc3",  "KL Rahul",            "OPENER",  "ANCHOR",        14.0,  false, "M1",  88),
    P("dc21", "Sahil Parakh",        "OPENER",  "DYNAMO",         0.3,  false, "UB1", 72),
    P("dc4",  "Tristan Stubbs",      "FINISHER","FINISHER",      10.0,  true,  "M2",  85),
    P("dc12", "Faf du Plessis",      "OPENER",  "ANCHOR",         2.0,  true,  "CB1", 82),
    P("dc2",  "Axar Patel",          "FINISHER","RESTRICTOR",    16.5,  false, "M1",  87),
    P("dc13", "Ashutosh Sharma",     "FINISHER","ENFORCER",       1.5,  false, "UB1", 78),
    P("dc22", "Madhav Tiwari",       "PACER",   "VARIATION",      0.3,  false, "UP1", 72),
    P("dc23", "Auqib Nabi",          "SPIN",    "STRIKE",         0.3,  true,  "US1", 71),
    P("dc5",  "Mitchell Starc",      "PACER",   "STRIKE",         4.8,  true,  "M2",  86),
    P("dc24", "Lungi Ngidi (DC)",    "PACER",   "STRIKE",         2.0,  true,  "CP1", 78),
    // Bench
    P("dc1",  "Rishabh Pant",        "NO4",     "ENFORCER",      18.0,  false, "M1",  92),
    P("dc7",  "Jake Fraser-McGurk",  "OPENER",  "DYNAMO",         4.0,  true,  "M2",  84),
    P("dc8",  "Harry Brook",         "NO4",     "ENFORCER",       4.0,  true,  "CB1", 86),
    P("dc9",  "Karun Nair",          "NO3",     "ANCHOR",         3.0,  false, "CB1", 79),
    P("dc10", "T Natarajan",         "PACER",   "VARIATION",      2.6,  false, "CP1", 84),
    P("dc11", "Mukesh Kumar",        "PACER",   "STRIKE",         2.0,  false, "CP1", 80),
    P("dc14", "Sameer Rizvi",        "FINISHER","ENFORCER",       1.2,  false, "UB1", 77),
    P("dc15", "Dushmantha Chameera", "PACER",   "STRIKE",         0.75, true,  "CP1", 78),
    P("dc16", "Donovan Ferreira",    "FINISHER","DYNAMO",         0.75, true,  "CB1", 78),
    P("dc18", "Vipraj Nigam",        "SPIN",    "VARIATION",      0.5,  false, "US1", 72),
    P("dc17", "Mohit Sharma",        "PACER",   "VARIATION",      0.5,  false, "CP1", 79),
    P("dc19", "Darshan Nalkande",    "PACER",   "VARIATION",      0.3,  false, "UP1", 74),
    P("dc20", "Tripurana Vijay",     "PACER",   "VARIATION",      0.3,  false, "UP1", 72)
  ],

  // ── PBKS (19 players) ────────────────────────────────────────────────────────
  // Last match: M68 vs LSG (Lucknow), May 23 — PBKS won (but eliminated when RR beat MI)
  // XI: Priyansh Arya(1) Prabhsimran(2) Cooper Connolly(3) Shreyas(4) Suryansh Shedge(5) Shashank(6) Omarzai(7) Marco Jansen(8) Vyshak(9) Lockie(10) Arshdeep(11)
  // Impact sub used: Marcus Stoinis (in for Chahal ov 14.6)
  // Note: Josh Inglis was real-life LSG player — moved to LSG in this Data.js (pbks7 slot reused)
  PBKS: [
    P("pbks17", "Priyansh Arya",      "OPENER",  "ENFORCER",       0.3,  false, "UB1", 77),
    P("pbks6",  "Prabhsimran Singh",  "OPENER",  "DYNAMO",         4.0,  false, "CB1", 80),
    P("pbks20", "Cooper Connolly",    "NO3",     "ANCHOR",         1.5,  true,  "CB1", 78),
    P("pbks1",  "Shreyas Iyer",       "NO3",     "ANCHOR",        26.75, false, "M1",  88),
    P("pbks16", "Suryansh Shedge",    "FINISHER","ENFORCER",       0.6,  false, "UA1", 72),
    P("pbks7",  "Shashank Singh",     "FINISHER","FINISHER",       5.5,  false, "CB1", 79),
    P("pbks8",  "Azmatullah Omarzai", "NO5",     "ANCHOR",         2.4,  true,  "CA1", 79),
    P("pbks10", "Marco Jansen",       "PACER",   "ENFORCER_BOWL",  1.8,  true,  "CP1", 83),
    P("pbks11", "Vijaykumar Vyshak",  "PACER",   "VARIATION",      1.8,  false, "CP1", 78),
    P("pbks9",  "Lockie Ferguson",    "PACER",   "STRIKE",         2.0,  true,  "CP1", 81),
    P("pbks2",  "Arshdeep Singh",     "PACER",   "VARIATION",     18.0,  false, "M1",  87),
    // Bench
    P("pbks3",  "Marcus Stoinis",     "NO4",     "ENFORCER",      11.0,  true,  "M2",  85),
    P("pbks4",  "Yuzvendra Chahal",   "SPIN",    "STRIKE",         6.0,  false, "M1",  86),
    P("pbks5",  "Glenn Maxwell",      "FINISHER","DYNAMO",         4.8,  true,  "M2",  84),
    P("pbks12", "Musheer Khan",       "NO4",     "ANCHOR",         1.75, false, "UB1", 79),
    P("pbks13", "Harpreet Brar",      "SPIN",    "RESTRICTOR",     1.5,  false, "CS1", 80),
    P("pbks14", "Aaron Hardie",       "FINISHER","ENFORCER",       1.25, true,  "CA1", 78),
    P("pbks15", "Vishnu Vinod",       "OPENER",  "DYNAMO",         0.95, false, "CW1", 74),
    P("pbks18", "Pyla Avinash",       "NO3",     "ANCHOR",         0.3,  false, "UB1", 72),
    P("pbks19", "Pravin Dubey",       "PACER",   "VARIATION",      0.3,  false, "UP1", 72)
  ],

  // ── SRH (22 players) ─────────────────────────────────────────────────────────
  // Last match: Eliminator vs RR (New Chandigarh), May 27 — SRH lost, eliminated
  // XI: Abhishek(1) Head(2) Ishan Kishan(3) Klaasen(4) R Smaran(5) Nitish Reddy(6) Cummins(7) Shivang Kumar(8) Eshan Malinga(9) Sakib Hussain(10) Praful Hinge(11)
  // Impact sub used: Salil Arora (in for Praful Hinge ov 15.6) — Salil Arora not in our squad
  // Liam Livingstone, Harshal Patel, Harsh Dubey, Aniket Verma on impact bench
  SRH: [
    P("srh3",  "Abhishek Sharma",    "OPENER",  "DYNAMO",        14.0,  false, "M1",  86),
    P("srh4",  "Travis Head",        "OPENER",  "DYNAMO",        14.0,  true,  "M1",  89),
    P("srh7",  "Ishan Kishan",       "OPENER",  "DYNAMO",         2.6,  false, "M1",  86),
    P("srh1",  "Heinrich Klaasen",   "NO5",     "FINISHER",      23.0,  true,  "M1",  93),
    P("srh20", "R Smaran",           "NO5",     "ENFORCER",       0.3,  false, "UB1", 72),
    P("srh6",  "Nitish Kumar Reddy", "NO4",     "ENFORCER",       6.0,  false, "CB1", 82),
    P("srh2",  "Pat Cummins",        "PACER",   "ENFORCER_BOWL", 18.0,  true,  "M1",  88),
    P("srh21", "Shivang Kumar",      "SPIN",    "RESTRICTOR",     0.3,  false, "US1", 70),
    P("srh15", "Eshan Malinga",      "PACER",   "STRIKE",         1.2,  true,  "UP1", 76),
    P("srh22", "Sakib Hussain",      "SPIN",    "VARIATION",      0.3,  false, "US1", 71),
    P("srh23", "Praful Hinge",       "PACER",   "STRIKE",         0.3,  false, "UP1", 70),
    // Bench
    P("srh5",  "Liam Livingstone",   "NO4",     "ENFORCER",      13.0,  true,  "M2",  86),
    P("srh8",  "Harshal Patel",      "PACER",   "VARIATION",      2.4,  false, "M2",  84),
    P("srh9",  "Adam Zampa",         "SPIN",    "STRIKE",         1.5,  true,  "CS1", 82),
    P("srh10", "Rahul Chahar",       "SPIN",    "STRIKE",         1.2,  false, "CS1", 80),
    P("srh11", "Jaydev Unadkat",     "PACER",   "VARIATION",      1.0,  false, "CP1", 77),
    P("srh12", "Brydon Carse",       "PACER",   "ENFORCER_BOWL",  1.0,  true,  "CP1", 78),
    P("srh13", "Kamindu Mendis",     "SPIN",    "RESTRICTOR",     0.75, true,  "CA1", 81),
    P("srh14", "Atharva Taide",      "NO3",     "ANCHOR",         0.6,  false, "UB1", 74),
    P("srh16", "Aniket Verma",       "FINISHER","ENFORCER",       0.3,  false, "UA1", 72),
    P("srh17", "Simarjeet Singh",    "PACER",   "ENFORCER_BOWL",  0.3,  false, "CP1", 75),
    P("srh18", "Sachin Baby",        "NO3",     "ANCHOR",         0.3,  false, "UB1", 70)
  ],

  // ── GT (21 players) ──────────────────────────────────────────────────────────
  // Last match: IPL 2026 Final vs RCB (Ahmedabad), May 31 — GT lost
  // XI: Gill(1) Sudharsan(2) Buttler(3) Washington Sundar(4) Nishant Sindhu(5) Jason Holder(6) Tewatia(7) Rashid(8) Arshad Khan(9) Rabada(10) Siraj(11)
  // Impact sub used: Prasidh Krishna (in for Tewatia ov 19.6)
  // Note: Jason Holder moved from FREE_AGENTS to GT squad (confirmed in IPL 2026 Final XI)
  GT: [
    P("gt2",  "Shubman Gill",        "OPENER",  "ANCHOR",        16.5,  false, "M1",  91),
    P("gt7",  "Sai Sudharsan",       "NO3",     "ANCHOR",         8.5,  false, "CB1", 84),
    P("gt3",  "Jos Buttler",         "OPENER",  "DYNAMO",        15.75, true,  "M1",  89),
    P("gt8",  "Washington Sundar",   "SPIN",    "RESTRICTOR",     3.2,  false, "CA1", 81),
    P("gt17", "Nishant Sindhu",      "NO5",     "ANCHOR",         0.3,  false, "UB1", 73),
    P("gt20", "Jason Holder",        "FINISHER","ENFORCER_BOWL",  2.5,  true,  "CA1", 83),
    P("gt10", "Rahul Tewatia",       "FINISHER","FINISHER",       2.0,  false, "CB1", 80),
    P("gt1",  "Rashid Khan",         "SPIN",    "STRIKE",        18.0,  true,  "M1",  94),
    P("gt16", "Arshad Khan",         "PACER",   "VARIATION",      0.4,  false, "UP1", 73),
    P("gt5",  "Kagiso Rabada",       "PACER",   "ENFORCER_BOWL", 10.75, true,  "M2",  87),
    P("gt4",  "Mohammed Siraj",      "PACER",   "STRIKE",        12.25, false, "M2",  85),
    // Bench
    P("gt6",  "Prasidh Krishna",     "PACER",   "STRIKE",         9.5,  false, "CP1", 82),
    P("gt9",  "Glenn Phillips",      "NO4",     "DYNAMO",         2.0,  true,  "M2",  82),
    P("gt11", "Shahrukh Khan",       "FINISHER","ENFORCER",       1.5,  false, "CB1", 79),
    P("gt12", "R Sai Kishore",       "SPIN",    "RESTRICTOR",     1.5,  false, "CS1", 78),
    P("gt13", "Anuj Rawat",          "FINISHER","DYNAMO",         0.5,  false, "CW1", 74),
    P("gt14", "Jayant Yadav",        "SPIN",    "VARIATION",      0.5,  false, "CS1", 75),
    P("gt15", "Gurnoor Singh Brar",  "PACER",   "STRIKE",         0.5,  false, "UP1", 75),
    P("gt18", "Kumar Kushagra",      "FINISHER","DYNAMO",         0.3,  false, "UW1", 74),
    P("gt19", "Manav Suthar",        "SPIN",    "RESTRICTOR",     0.3,  false, "US1", 72)
  ],

  // ── LSG (21 players) ─────────────────────────────────────────────────────────
  // Last match: M68 vs PBKS (Lucknow), May 23 — LSG lost, already eliminated
  // XI: Josh Inglis(1) Arshin Kulkarni(2) Nicholas Pooran(3) Ayush Badoni(4) Rishabh Pant(5) Abdul Samad(6) Mukul Choudhary(7) Arjun Tendulkar(8) Shami(9) Prince Yadav(10) Mohsin(11)
  // Impact sub used: Digvesh Rathi (in for Inglis ov 19.6)
  // Note: Josh Inglis moved here from PBKS (real 2026 team was LSG)
  //       Mitchell Marsh absent (left squad, unavailable for final game)
  //       Arjun Tendulkar not in our squad — use lsg_arjun new entry
  LSG: [
    P("lsg20", "Josh Inglis",        "OPENER",  "DYNAMO",         2.0,  true,  "CW1", 82),
    P("lsg18", "Arshin Kulkarni",    "FINISHER","ENFORCER",       0.3,  false, "UA1", 72),
    P("lsg2",  "Nicholas Pooran",    "NO4",     "FINISHER",      21.0,  true,  "M1",  91),
    P("lsg5",  "Ayush Badoni",       "NO5",     "ANCHOR",         4.0,  false, "CB1", 79),
    P("lsg1",  "Kuldeep Yadav",      "SPIN",    "STRIKE",        13.25, false, "M2",  87),
    P("lsg14", "Abdul Samad",        "FINISHER","ENFORCER",       0.5,  false, "CB1", 78),
    P("lsg21", "Mukul Choudhary",    "PACER",   "VARIATION",      0.3,  false, "UP1", 70),
    P("lsg22", "Arjun Tendulkar",    "PACER",   "RESTRICTOR",     0.3,  false, "UP1", 69),
    P("lsg4",  "Mohammed Shami",     "PACER",   "RESTRICTOR",    10.0,  false, "M2",  86),
    P("lsg19", "Prince Yadav",       "FINISHER","ENFORCER",       0.3,  false, "UA1", 71),
    P("lsg11", "Mohsin Khan",        "PACER",   "VARIATION",      1.0,  false, "CP1", 80),
    // Bench
    P("lsg6",  "Mitchell Marsh",     "NO3",     "ENFORCER",       3.4,  true,  "M1",  86, true), // absent last match
    P("lsg3",  "Mayank Yadav",       "PACER",   "ENFORCER_BOWL", 11.0,  false, "M1",  84),
    P("lsg7",  "David Miller",       "FINISHER","FINISHER",       2.5,  true,  "CB1", 85),
    P("lsg8",  "Avesh Khan",         "PACER",   "STRIKE",         2.0,  false, "CP1", 82),
    P("lsg9",  "Aiden Markram",      "NO4",     "ANCHOR",         2.0,  true,  "M1",  84),
    P("lsg10", "Shahbaz Ahmed",      "FINISHER","ANCHOR",         1.0,  false, "CA1", 80),
    P("lsg12", "Shamar Joseph",      "PACER",   "STRIKE",         0.7,  true,  "CP1", 80),
    P("lsg13", "Matthew Short",      "FINISHER","DYNAMO",         0.6,  true,  "CA1", 78),
    P("lsg15", "Yash Thakur",        "PACER",   "VARIATION",      0.5,  false, "CP1", 75),
    P("lsg16", "Digvesh Singh",      "SPIN",    "RESTRICTOR",     0.3,  false, "US1", 72),
    P("lsg17", "Himanshu Sharma",    "PACER",   "VARIATION",      0.3,  false, "UP1", 71)
  ]
};

// ─── 7. DEFAULT LINEUPS FROM LAST IPL 2026 MATCH ─────────────────────────────
// Ordered arrays of player IDs exactly as they appeared in each team's last XI.
// Positions 0–10 = playing XI (batting order / field positions 1–11).
// Players beyond index 10 are bench in squad order.
// Source: confirmed scorecards from espncricinfo / business-standard / outlookindia

export const DEFAULT_LINEUPS = {
  // IPL 2026 Final, May 31 — batting order confirmed from live blog
  RCB:  ["rcb1","rcb15","rcb2","rcb4","rcb8","rcb7","rcb13","rcb10","rcb20","rcb5","rcb14"],
  // 1.Kohli 2.Padikkal 3.Patidar 4.Krunal 5.Tim David 6.Jitesh 7.Shepherd 8.Bhuvi 9.Duffy 10.Hazlewood 11.Rasikh

  // IPL 2026 Final, May 31 — batting order confirmed from live blog
  GT:   ["gt2","gt7","gt3","gt8","gt17","gt20","gt10","gt1","gt16","gt5","gt4"],
  // 1.Gill 2.Sudharsan 3.Buttler 4.Washington 5.Nishant Sindhu 6.Holder 7.Tewatia 8.Rashid 9.Arshad 10.Rabada 11.Siraj

  // Eliminator, May 27 — confirmed from espncricinfo live blog
  SRH:  ["srh3","srh4","srh7","srh1","srh20","srh6","srh2","srh21","srh15","srh22","srh23"],
  // 1.Abhishek 2.Head 3.Ishan Kishan 4.Klaasen 5.Smaran 6.Nitish Reddy 7.Cummins 8.Shivang 9.Malinga 10.Sakib 11.Praful

  // Eliminator, May 27 — confirmed from espncricinfo live blog
  RR:   ["rr1","rr14","rr3","rr2","rr20","rr15","rr4","rr8","rr21","rr22","rr23"],
  // 1.Jaiswal 2.Sooryavanshi 3.Jurel 4.Parag 5.Shanaka 6.Shubham Dubey 7.Jadeja* 8.Archer 9.Burger 10.Yash Raj 11.Brijesh
  // *Jadeja was impact sub who came in at ov17.4 for Shubham Dubey — listed at 7 as he effectively batted there

  // M69 Wankhede, May 24 — confirmed from outlookindia / espncricinfo
  MI:   ["mi10","mi13","mi2","mi5","mi3","mi9","mi15","mi21","mi7","mi14","mi11"],
  // 1.Rickelton 2.Naman Dhir 3.SKY 4.Tilak 5.Hardik 6.Jacks 7.Bosch 8.Deepak Chahar 9.Shardul 10.Ghazanfar 11.Raghu

  // M66 Ahmedabad, May 21 — confirmed from business-standard
  CSK:  ["csk2","csk1","csk20","csk21","csk4","csk24","csk10","csk15","csk8","csk16","csk25"],
  // 1.Sanju 2.Ruturaj 3.Urvil 4.Brevis 5.Dube 6.Kartik Sharma 7.Overton 8.Akeal Hosein 9.Noor 10.Mukesh 11.Gurjapneet

  // M70 Eden Gardens, May 24 — confirmed from business-standard
  KKR:  ["kkr17","kkr21","kkr1","kkr16","kkr18","kkr2","kkr4","kkr22","kkr3","kkr23","kkr24"],
  // 1.Rahane 2.Tejasvi 3.Green 4.Powell 5.Manish 6.Rinku 7.Narine 8.Anukul 9.Varun 10.Saurabh 11.Kartik Tyagi

  // M70 Eden Gardens, May 24 — confirmed from business-standard
  DC:   ["dc6","dc3","dc21","dc4","dc12","dc2","dc13","dc22","dc23","dc5","dc24"],
  // 1.Porel 2.KL Rahul 3.Sahil Parakh 4.Stubbs 5.David Miller 6.Axar 7.Ashutosh 8.Madhav Tiwari 9.Auqib Nabi 10.Starc 11.Ngidi

  // M68 Lucknow, May 23 — confirmed from outlookindia / espncricinfo
  PBKS: ["pbks17","pbks6","pbks20","pbks1","pbks16","pbks7","pbks8","pbks10","pbks11","pbks9","pbks2"],
  // 1.Priyansh Arya 2.Prabhsimran 3.Connolly 4.Shreyas 5.Shedge 6.Shashank 7.Omarzai 8.Jansen 9.Vyshak 10.Lockie 11.Arshdeep

  // M68 Lucknow, May 23 — confirmed from espncricinfo / outlookindia
  LSG:  ["lsg20","lsg18","lsg2","lsg5","lsg1","lsg14","lsg21","lsg22","lsg4","lsg19","lsg11"]
  // 1.Inglis 2.Kulkarni 3.Pooran 4.Badoni 5.Kuldeep* 6.Abdul Samad 7.Mukul 8.Arjun Tendulkar 9.Shami 10.Prince 11.Mohsin
  // *In real match Pant batted at #5; in our fiction Pant→DC so Kuldeep at #5
};

// ─── 8. FREE AGENT POOL (real released players only, no generated names) ──────
export const FREE_AGENTS = [
  P("fa_m1",  "David Warner",        "OPENER",  "DYNAMO",        2.0,  true,  "M1",  83),
  P("fa_m2",  "Mayank Agarwal",      "OPENER",  "ANCHOR",        1.5,  false, "M2",  79),
  P("fa_m3",  "Prithvi Shaw",        "OPENER",  "DYNAMO",        1.0,  false, "M2",  78),
  P("fa_cb1", "Jonny Bairstow",      "OPENER",  "DYNAMO",        1.5,  true,  "CW1", 82),
  P("fa_cb2", "Srikar Bharat",       "OPENER",  "DYNAMO",        0.5,  false, "CW1", 76),
  P("fa_ca1", "Mitchell Owen",       "OPENER",  "DYNAMO",        1.0,  true,  "M2",  78),
  P("fa_ca2", "Kyle Mayers",         "OPENER",  "DYNAMO",        1.5,  true,  "CA1", 79),
  P("fa_ca3", "Lhuan-Dre Pretorius", "PACER",   "STRIKE",        1.0,  true,  "CP1", 78),
  P("fa_cp1", "Umesh Yadav",         "PACER",   "STRIKE",        1.0,  false, "CP1", 79),
  P("fa_cp2", "Gus Atkinson",        "PACER",   "STRIKE",        2.0,  true,  "CP1", 82),
  P("fa_cp3", "Alzarri Joseph",      "PACER",   "STRIKE",        1.0,  true,  "CP1", 80),
  P("fa_cs1", "Piyush Chawla",       "SPIN",    "VARIATION",     0.5,  false, "CS1", 76),
  P("fa_cs2", "Tabraiz Shamsi",      "SPIN",    "STRIKE",        1.5,  true,  "CS1", 83),
  P("fa_m4",  "Ben Duckett",         "OPENER",  "DYNAMO",        2.0,  true,  "M1",  83),
  P("fa_cb3", "Sarfaraz Khan",       "NO4",     "ANCHOR",        1.0,  false, "CB1", 80),
  P("fa_cb4", "Mandeep Singh",       "OPENER",  "ENFORCER",      0.5,  false, "CB1", 72),
  P("fa_cb5", "Abhimanyu Easwaran",  "OPENER",  "ANCHOR",        0.5,  false, "CB1", 74),
  P("fa_cb6", "Shubman Dhawan",      "OPENER",  "ANCHOR",        0.5,  false, "CB1", 72),
  P("fa_cp4", "Ashok Sharma",        "PACER",   "VARIATION",     0.5,  false, "UP1", 73),
  P("fa_cp5", "Anshul Kamboj",       "PACER",   "ENFORCER_BOWL", 0.5,  false, "CP1", 77)
];

// ─── HELPER: AI SQUAD WEAKNESS EVALUATOR ─────────────────────────────────────
// ─── HELPER: DYNAMIC SET RE-ASSIGNMENT ───────────────────────────────────────
// Sorts players into real Auction Sets based on their underlying hidden rating
export function getDynamicSetCategory(player) {
  const isWK = player.setCategory && player.setCategory.includes('W');
  const r = player.rating || 60;

  if (r >= 88) return "M1";
  if (r >= 84) return "M2";

  const isCapped = r >= 78;
  const suffix = "1";
  const prefix = isCapped ? "C" : "U";

  if (isWK) return prefix + "W" + suffix;
  if (player.role === "PACE") return prefix + "P" + suffix;
  if (player.role === "SPIN") return prefix + "S" + suffix;
  if (player.role === "AR" || player.subRole === "FINISHER") return prefix + "A" + suffix;
  return prefix + "B" + suffix; // Standard BAT
}

// ─── HELPER: PRACTICAL SQUAD WEAKNESS EVALUATOR ──────────────────────────────
export function getSquadWeaknesses(squad) {
  const activeSquad = squad.filter(p => !p.dropped);
  const weaknesses = [];

  if (activeSquad.length === 0) return ["Empty Squad"];

  // Positional Checks
  const wks = activeSquad.filter(p => p.setCategory && p.setCategory.includes('W1')).length;
  const topOrder = activeSquad.filter(p => p.subRole === 'OPENER' || p.subRole === 'NO3').length;
  const pacers = activeSquad.filter(p => p.role === 'PACE');
  const deathPacers = pacers.filter(p => p.archetype === 'STRIKE' || p.archetype === 'VARIATION').length;
  const spinners = activeSquad.filter(p => p.role === 'SPIN').length;
  const overseas = activeSquad.filter(p => p.overseas).length;
  const overseasSpinners = activeSquad.filter(p => p.role === 'SPIN' && p.overseas).length;

  // Practical Cricket Constraints
  if (activeSquad.length < 15) weaknesses.push(`Squad Size (${activeSquad.length}/15 min)`);
  if (wks === 0) weaknesses.push("No Wicket-Keeper");
  if (topOrder < 3) weaknesses.push("Thin Top-Order (Need 3+)");
  
  if (pacers.length < 4) weaknesses.push("Pace Deficit (Need 4+)");
  else if (deathPacers === 0) weaknesses.push("No Strike/Death Pacer");

  if (spinners < 2) weaknesses.push("Spin Deficit (Need 2+)");
  if (overseasSpinners > 2) weaknesses.push("Too Many Overseas Spinners");

  if (overseas > 8) weaknesses.push("Too Many Overseas (Max 8)");
  else if (overseas === 0) weaknesses.push("Zero Overseas Players");

  return weaknesses;
}