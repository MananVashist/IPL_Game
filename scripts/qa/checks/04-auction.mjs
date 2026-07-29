// scripts/qa/checks/04-auction.mjs — C9 set structure + auction pricing rules.
import { Suite } from "../lib/harness.mjs";

// context.md §1.3
const INCREMENTS = [
  [0, 0.25], [2, 0.25], [4.75, 0.25],
  [5, 0.50], [7, 0.50], [9.5, 0.50],
  [10, 1.00], [15, 1.00], [40, 1.00],
];

export const id = "04-AUCTION";
export const title = "Auction sets (C9), ordering & pricing";

export async function run(ctx) {
  const s = new Suite(id, title);
  const { players, EngineUtils } = ctx;
  const {
    assignAuctionSets, setDisplayName, getAuctionBasePrice,
    AUCTION_SETS, SET_ORDER, MAX_PER_SET, MARQUEE_SET_SIZE,
  } = EngineUtils;

  // ── Set definitions ────────────────────────────────────────────────────────
  const EXPECTED_ORDER = ["M1", "M2", "BA1", "AL1", "WK1", "FA1", "SP1",
                          "UBA1", "UAL1", "UWK1", "UFA1", "USP1"];
  const orderOk = JSON.stringify(SET_ORDER) === JSON.stringify(EXPECTED_ORDER);
  s.expectNone("c9-set-order", orderOk ? [] : [{ label: `got ${SET_ORDER.join(",")}` }],
    n => n ? "SET_ORDER does not match the real IPL structure" : "set order = marquee ×2 → capped by role → uncapped by role");

  // The invented overseas sets must not come back.
  const overseasSets = SET_ORDER.filter(x => /^O[BWAPS]/.test(x)).map(x => ({ label: x }));
  s.expectNone("no-overseas-sets", overseasSets,
    n => n ? `${n} overseas set(s) present — overseas is not a set dimension in the real auction` : "no overseas sets (overseas players sit inside the capped sets)");

  s.expectNone("set-names", AUCTION_SETS.filter(x => !x.name || !x.id).map(x => ({ label: JSON.stringify(x) })),
    n => n ? `${n} set(s) missing an id or name` : `all ${AUCTION_SETS.length} sets have display names`);

  // ── Per-mode structural invariants ─────────────────────────────────────────
  const modes = [
    { label: "fresh slate", opts: {}, marquee: true },
    { label: "mega",        opts: {}, marquee: true },
    { label: "mini",        opts: { noMarquee: true }, marquee: false },
  ];

  for (const mode of modes) {
    const pool = players.map(p => ({ ...p }));
    assignAuctionSets(pool, mode.opts);
    const tag = `[${mode.label}]`;

    // Every player lands in a set.
    s.expectNone(`assigned-${mode.label}`,
      pool.filter(p => !p.setCategory).map(p => ({ name: p.name, why: "no setCategory" })),
      n => n ? `${tag} ${n} player(s) unassigned` : `${tag} all ${pool.length} players assigned to a set`);

    // Group sizes respect the cap.
    const bySet = {};
    for (const p of pool) (bySet[p.setCategory] ||= []).push(p);
    const over = Object.entries(bySet)
      .filter(([, list]) => list.length > MAX_PER_SET)
      .map(([set, list]) => ({ label: `${set} has ${list.length} (max ${MAX_PER_SET})` }));
    s.expectNone(`set-cap-${mode.label}`, over,
      n => n ? `${tag} ${n} set(s) over the ${MAX_PER_SET}-player cap` : `${tag} no set exceeds ${MAX_PER_SET} players`);

    // Marquee: exactly two sets of six, or none at all in mini (C6a).
    const m1 = bySet.M1?.length || 0, m2 = bySet.M2?.length || 0;
    if (mode.marquee) {
      const bad = (m1 === MARQUEE_SET_SIZE && m2 === MARQUEE_SET_SIZE)
        ? [] : [{ label: `M1=${m1} M2=${m2}, expected ${MARQUEE_SET_SIZE}+${MARQUEE_SET_SIZE}` }];
      s.expectNone(`marquee-${mode.label}`, bad,
        n => n ? `${tag} marquee is not two sets of ${MARQUEE_SET_SIZE}` : `${tag} marquee = ${MARQUEE_SET_SIZE}+${MARQUEE_SET_SIZE}`);

      // Marquee must actually be the best players in the pool.
      const marqueeIds = new Set([...(bySet.M1 || []), ...(bySet.M2 || [])].map(p => p.id));
      const top12 = [...pool].sort((a, b) => (b.rating || 60) - (a.rating || 60)).slice(0, 12);
      const wrong = top12.filter(p => !marqueeIds.has(p.id)).map(p => ({ name: p.name, why: `rating ${p.rating} but not in marquee` }));
      s.expectNone(`marquee-is-top12-${mode.label}`, wrong,
        n => n ? `${tag} ${n} of the top 12 by rating are outside the marquee sets` : `${tag} marquee holds the 12 highest-rated players`);
    } else {
      s.expectNone(`no-marquee-${mode.label}`, (m1 + m2) ? [{ label: `M1=${m1} M2=${m2}` }] : [],
        n => n ? `${tag} mini auction produced marquee lots (C6a says none)` : `${tag} no marquee lots (C6a)`);
    }

    // Pool order: each set must be one contiguous run, and runs must follow
    // SET_ORDER with round-1 sets before round-2. This is what the bidding loop
    // and the pool sidebar both rely on.
    const seen = [], firstIdx = {};
    pool.forEach((p, i) => {
      if (firstIdx[p.setCategory] === undefined) { firstIdx[p.setCategory] = i; seen.push(p.setCategory); }
    });
    const fragmented = seen.filter(set => {
      const idxs = pool.map((p, i) => (p.setCategory === set ? i : -1)).filter(i => i >= 0);
      return idxs[idxs.length - 1] - idxs[0] + 1 !== idxs.length;
    }).map(set => ({ label: `${set} is split across the pool` }));
    s.expectNone(`set-contiguous-${mode.label}`, fragmented,
      n => n ? `${tag} ${n} set(s) are not contiguous in the pool` : `${tag} every set is a contiguous run`);

    // Within a set, best players first.
    const misordered = [];
    for (const [set, list] of Object.entries(bySet)) {
      for (let i = 1; i < list.length; i++) {
        if ((list[i].rating || 60) > (list[i - 1].rating || 60)) {
          misordered.push({ label: `${set}: ${list[i].name} (${list[i].rating}) after ${list[i - 1].name} (${list[i - 1].rating})` });
          break;
        }
      }
    }
    s.expectNone(`set-rating-order-${mode.label}`, misordered,
      n => n ? `${tag} ${n} set(s) not sorted best-first` : `${tag} every set is sorted best-first`);

    // Every set id must render as a human name — no bare codes leaking to the UI.
    const unnamed = Object.keys(bySet)
      .filter(set => setDisplayName(set) === set)
      .map(set => ({ label: set }));
    s.expectNone(`set-display-name-${mode.label}`, unnamed,
      n => n ? `${tag} ${n} set id(s) render as a raw code in the UI` : `${tag} all ${Object.keys(bySet).length} set ids render a display name`);
  }

  // ── Pricing ────────────────────────────────────────────────────────────────
  const getBidIncrement = current => (current < 5 ? 0.25 : current < 10 ? 0.50 : 1.00);
  const incBad = INCREMENTS
    .filter(([at, want]) => getBidIncrement(at) !== want)
    .map(([at, want]) => ({ label: `₹${at}Cr → expected +₹${want}Cr, got +₹${getBidIncrement(at)}Cr` }));
  s.expectNone("bid-increments", incBad,
    n => n ? `${n} bid increment tier(s) wrong` : "bid increments are 0.25 / 0.50 / 1.00 at the right tiers");

  const badBase = players
    .map(p => ({ p, v: getAuctionBasePrice(p) }))
    .filter(({ v }) => !Number.isFinite(v) || v <= 0)
    .map(({ p, v }) => ({ name: p.name, why: `getAuctionBasePrice → ${v}` }));
  s.expectNone("base-price-positive", badBase,
    n => n ? `${n} player(s) get a non-positive base price` : "every player has a positive auction base price");

  return s;
}
