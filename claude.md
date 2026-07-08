# IPL 2027 Management Sim Specification Guide

## Core Architecture & Engine Variables
1. **Strict Traits-Only Policy**: Delete `getPersonality` completely. No hidden or abstracted "Personalities" (Mentor/Hothead/Anchor). Check traits directly via `getTraitLevel(player, 'TRAIT')`.
2. **Match Engine Variables to Implement**:
   - **Dot-Ball Pressure**: A volatile run-time accumulator. 3 consecutive dot balls spikes the batter's `risk` multiplier by $1.5\times$ and increases error rate.
   - **Platoon/Angle Matchups**: Left-Arm Bowlers (`LAO`, `LMF`, `LBG`) gain a $+5\%$ wicket probability bonus against Right-Handed Batters (`RHB`).
   - **Pitch Degradation**: Pitch wear increases by $+0.5\%$ every over. In Innings 2, Spin Bowlers get a $+10\%$ control and turn accuracy buff.
   - **Heavy Dew Factor**: Occurs if match conditions are 'Heavy Dew'. Reduces fast bowler pace/control by $-12\%$ in Innings 2, while giving a slight run scoring advantage to the chasing side.
   - **Leadership & Fatigue**: The "Mentor" fatigue mitigation factor is replaced by checking if any player in the active Playing XI possesses the `LEADERSHIP` or `CAPTAIN_MATERIAL` trait.
3. **UI Requirements**:
   - Absolutely no personality text fields on cards. Use only `TraitBadges`.
   - Add structural visual meters/bars for `Form` and `Fatigue` on player roster sheets.
   - Build out all blank target screens: `MatchdayTacticsUI`, `BallByBallVisualizer`, `BetweenInningsScreen`, `MatchResultUI`, and `TimeoutModal`.
4. **State Lifecycle**:
   - Connect fixture matrix to a dynamic match execution loop.
   - Fully integrate automatic state persistence using `localStorage` and `SAVE_KEY`.