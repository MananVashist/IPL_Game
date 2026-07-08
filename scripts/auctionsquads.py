import os
import json
from google import genai
from google.genai import types

if "GEMINI_API_KEY" not in os.environ:
    print("❌ ERROR: GEMINI_API_KEY environment variable not found.")
    print("Please verify it is set in your PowerShell session.")
    exit(1)

client = genai.Client()

SYSTEM_INSTRUCTION = """
Act as a Senior Cricket Data Analyst and Simulation Engine Architect. Your task is to process a batch of real-world IPL players and compile their tactical profiles for an advanced match simulator.

CRITICAL CONSTRAINTS:
- baseline: Assign a fair, long-term talent rating (scale of 65–99).
- traits: Every assigned trait MUST be suffixed with a level from _1 to _5 (e.g., DEATH_FINISHER_5).
- Multi-disciplinary players (all-rounders) can hold BOTH batting and bowling traits where applicable.
- If a player is a baseline domestic player with no defining traits, return an empty array [].

ALLOWED TRAITS:
• Batting: [RUN_MACHINE, ANCHOR, PP_EXPLOSIVE, SPIN_BASH, PACE_BASH, DEATH_FINISHER, SHORT_BALL_VULNERABLE, SHORT_BALL_DOMINANT, PINCH_HITTER, STRIKE_ROTATOR, CAMEO_SPECIALIST]
• Bowling: [SWING_PRODIGY, SHORT_BALL_SPECIALIST, YORKER_MACHINIST, SLOW_CUTTER_SPECIALIST, MYSTERY_WEAPON, LINE_AND_LENGTH, STRIKE_BOWLER, CONTAINER, EXPENSIVE_DEATH, PART_TIME_SNIPER]
"""

# Gemini-compliant JSON Schema (Using an explicit array of objects to avoid additionalProperties)
response_schema = {
    "type": "OBJECT",
    "properties": {
        "players": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "name": {"type": "STRING"},
                    "baseline": {"type": "INTEGER"},
                    "traits": {
                        "type": "ARRAY",
                        "items": {"type": "STRING"}
                    }
                },
                "required": ["name", "baseline", "traits"]
            }
        }
    },
    "required": ["players"]
}

def test_run():
    test_players = ["Virat Kohli", "Lungi Ngidi", "Abhinav Manohar"]
    prompt = f"Process this specific list of players: {', '.join(test_players)}"
    print(f"Sending test batch to Gemini API: {test_players}...\n")
    
    try:
        response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                temperature=0.1,
                response_mime_type="application/json",
                response_schema=response_schema
            ),
        )
        
        # 1. Parse the compliant JSON response array
        raw_data = json.loads(response.text)
        
        # 2. Map it instantly back into your flat target dictionary structure
        final_mapped_data = {}
        for player_obj in raw_data.get("players", []):
            final_mapped_data[player_obj["name"]] = {
                "baseline": player_obj["baseline"],
                "traits": player_obj["traits"]
            }
        
        print("✅ SUCCESS! API returned perfectly structured data:")
        print("-" * 60)
        print(json.dumps(final_mapped_data, indent=4))
        print("-" * 60)
        
    except Exception as e:
        print(f"❌ API Call Failed: {e}")

if __name__ == "__main__":
    test_run()