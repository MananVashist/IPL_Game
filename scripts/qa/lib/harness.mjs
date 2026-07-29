// scripts/qa/lib/harness.mjs
// Minimal check harness for the IPL 2027 QA sprint. No test framework — every
// check is a plain async function that records findings on a Suite.
//
// Levels:
//   FAIL — blocks the push. A real defect or a broken invariant.
//   WARN — known gap / data debt. Reported, tracked, does not block.
//   PASS — invariant held.

export const LEVELS = { FAIL: "FAIL", WARN: "WARN", PASS: "PASS" };

export class Suite {
  constructor(id, title) {
    this.id = id;
    this.title = title;
    this.results = [];
  }

  /** Record a passing invariant. */
  ok(check, msg) {
    this.results.push({ check, level: LEVELS.PASS, msg, items: [] });
  }

  /** Record a blocking defect. `items` are the offending records (truncated in output). */
  fail(check, msg, items = []) {
    this.results.push({ check, level: LEVELS.FAIL, msg, items });
  }

  /** Record a non-blocking gap (usually missing source data). */
  warn(check, msg, items = []) {
    this.results.push({ check, level: LEVELS.WARN, msg, items });
  }

  /**
   * Assert over a collection: passes when `offenders` is empty, otherwise
   * records a FAIL (or WARN when soft) naming the count and listing examples.
   */
  expectNone(check, offenders, msgFn, { soft = false } = {}) {
    if (!offenders.length) return this.ok(check, msgFn(0));
    const rec = soft ? this.warn.bind(this) : this.fail.bind(this);
    rec(check, msgFn(offenders.length), offenders);
  }

  /** Assert a numeric value sits inside [min, max]. */
  expectRange(check, value, min, max, label, { soft = false } = {}) {
    const v = Number(value);
    if (Number.isFinite(v) && v >= min && v <= max) {
      return this.ok(check, `${label} = ${fmt(v)} (expected ${fmt(min)}–${fmt(max)})`);
    }
    const rec = soft ? this.warn.bind(this) : this.fail.bind(this);
    rec(check, `${label} = ${fmt(v)} — outside expected ${fmt(min)}–${fmt(max)}`);
  }

  get counts() {
    const c = { FAIL: 0, WARN: 0, PASS: 0 };
    for (const r of this.results) c[r.level]++;
    return c;
  }
}

function fmt(n) {
  if (!Number.isFinite(n)) return String(n);
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

// ─── Output ───────────────────────────────────────────────────────────────────

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const C = {
  red:   s => (useColor ? `\x1b[31m${s}\x1b[0m` : s),
  green: s => (useColor ? `\x1b[32m${s}\x1b[0m` : s),
  amber: s => (useColor ? `\x1b[33m${s}\x1b[0m` : s),
  dim:   s => (useColor ? `\x1b[2m${s}\x1b[0m` : s),
  bold:  s => (useColor ? `\x1b[1m${s}\x1b[0m` : s),
};

const BADGE = {
  FAIL: () => C.red("✗ FAIL"),
  WARN: () => C.amber("! WARN"),
  PASS: () => C.green("✓ PASS"),
};

/** Render one item for the "examples" list under a finding. */
function describe(item) {
  if (item === null || item === undefined) return String(item);
  if (typeof item === "string") return item;
  if (typeof item !== "object") return String(item);
  if (item.label) return item.label;
  const name = item.name || item.id || item.player || "";
  const why  = item.why || item.detail || item.reason || "";
  return why ? `${name} — ${why}` : name || JSON.stringify(item);
}

export function printSuite(suite, { verbose = false, maxItems = 8 } = {}) {
  const c = suite.counts;
  const head = `${suite.id}  ${suite.title}`;
  const tally = [
    c.FAIL ? C.red(`${c.FAIL} fail`) : null,
    c.WARN ? C.amber(`${c.WARN} warn`) : null,
    C.dim(`${c.PASS} pass`),
  ].filter(Boolean).join("  ");
  console.log(`\n${C.bold(head)}   ${tally}`);

  for (const r of suite.results) {
    if (r.level === LEVELS.PASS && !verbose) continue;
    console.log(`  ${BADGE[r.level]()}  ${C.bold(r.check)}  ${r.msg}`);
    const items = r.items || [];
    for (const item of items.slice(0, maxItems)) {
      console.log(C.dim(`          · ${describe(item)}`));
    }
    if (items.length > maxItems) {
      console.log(C.dim(`          · … and ${items.length - maxItems} more`));
    }
  }
}

export function printSummary(suites) {
  const total = { FAIL: 0, WARN: 0, PASS: 0 };
  for (const s of suites) {
    const c = s.counts;
    total.FAIL += c.FAIL; total.WARN += c.WARN; total.PASS += c.PASS;
  }
  const line = "─".repeat(64);
  console.log(`\n${line}`);
  // The verdict belongs to the baseline stage in run.mjs — this is just a tally.
  if (total.FAIL) {
    console.log(C.red(C.bold(`  ${total.FAIL} FAILING CHECK${total.FAIL === 1 ? "" : "S"}`)) +
                C.dim(`   ${total.WARN} warnings, ${total.PASS} passing`));
  } else {
    console.log(C.green(C.bold("  ALL CHECKS PASSED")) +
                C.dim(`   ${total.WARN} warnings, ${total.PASS} passing`));
  }
  console.log(`${line}\n`);
  return total;
}
