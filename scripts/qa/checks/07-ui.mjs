// scripts/qa/checks/07-ui.mjs — real-browser checks via Puppeteer (already a
// project dependency). Drives the actual phase flow at mobile/tablet/desktop
// widths and asserts the things a data check can never see: layout overflow,
// unreachable buttons, broken images at runtime, tap-target size, console errors.
//
// Runs against a `vite preview` server started by run.mjs. Skipped with --no-ui.
import { Suite } from "../lib/harness.mjs";

const VIEWPORTS = [
  { name: "mobile",  width: 375,  height: 812 },
  { name: "tablet",  width: 768,  height: 1024 },
  { name: "desktop", width: 1280, height: 800 },
];

const MIN_TAP_TARGET = 40;      // px — practical floor for a thumb on mobile
const MAX_CTA_SCROLL = 2.0;     // a primary action may not sit more than 2 viewports down

export const id = "07-UI";
export const title = "Layout, mobile navigability & runtime assets";

/** Walk the app from the menu to a named phase. Returns true on arrival. */
async function gotoPhase(page, phase) {
  const clickText = async re => page.evaluate(pattern => {
    const rx = new RegExp(pattern, "i");
    const btn = [...document.querySelectorAll("button")].find(b => rx.test(b.innerText));
    if (!btn) return false;
    btn.click();
    return true;
  }, re);

  const settle = () => new Promise(r => setTimeout(r, 350));

  if (phase === "menu") return true;

  if (!(await clickText("Mini Auction"))) return false;
  await settle();
  if (phase === "franchise") return true;

  // Franchise cards are clickable divs wrapping a logo image, not buttons.
  const picked = await page.evaluate(() => {
    const img = [...document.querySelectorAll("img")].find(x => /\/TeamLogos\/RCB\.png/.test(x.src));
    if (!img) return false;
    let el = img;
    for (let i = 0; i < 6 && el.parentElement; i++) { el = el.parentElement; el.click(); }
    return true;
  });
  if (!picked) return false;
  await settle();
  if (phase === "franchise") return true;

  // Franchise selection is deliberately two-step (pick, then confirm) since
  // it's a season-long commitment — must click the confirm CTA before the
  // app advances past the picker.
  if (!(await clickText("Start with"))) return false;
  await settle();
  if (phase === "preauction") return true;

  if (!(await clickText("Lock Retentions"))) return false;
  await settle(); await settle();
  return phase === "auction";
}

/** Collect every layout/asset problem visible on the current page. */
async function inspect(page, viewport) {
  return page.evaluate(({ minTap, vw }) => {
    const out = { overflow: null, images: [], tapTargets: [], clipped: [], offscreen: [] };

    const de = document.documentElement;
    if (de.scrollWidth > de.clientWidth + 1) {
      // Find what is actually sticking out, so the report is actionable.
      const culprits = [];
      for (const el of document.querySelectorAll("*")) {
        const r = el.getBoundingClientRect();
        if (r.width === 0) continue;
        if (r.right > de.clientWidth + 1) {
          culprits.push(`<${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0] : ""}> extends to ${Math.round(r.right)}px`);
          if (culprits.length >= 3) break;
        }
      }
      out.overflow = { scrollWidth: de.scrollWidth, clientWidth: de.clientWidth, culprits };
    }

    for (const img of document.querySelectorAll("img")) {
      if (img.complete && img.naturalWidth === 0) {
        out.images.push(img.getAttribute("src") || "(no src)");
      }
    }

    for (const btn of document.querySelectorAll("button")) {
      const r = btn.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;      // hidden
      if (r.height < minTap || r.width < minTap) {
        out.tapTargets.push(`"${(btn.innerText || "").trim().slice(0, 28)}" ${Math.round(r.width)}×${Math.round(r.height)}px`);
      }
      if (r.right > vw + 1 || r.left < -1) {
        out.offscreen.push(`"${(btn.innerText || "").trim().slice(0, 28)}" at x=${Math.round(r.left)}–${Math.round(r.right)}`);
      }
    }

    // Text clipped by a fixed height (overflow hidden and content taller).
    for (const el of document.querySelectorAll("div, span, p")) {
      const cs = getComputedStyle(el);
      if (cs.overflow !== "hidden" && cs.overflowY !== "hidden") continue;
      if (!el.innerText || el.innerText.trim().length < 8) continue;
      if (el.scrollHeight > el.clientHeight + 4 && el.clientHeight > 0) {
        out.clipped.push(`"${el.innerText.trim().slice(0, 34)}…" clipped (${el.scrollHeight}px in ${el.clientHeight}px)`);
        if (out.clipped.length >= 5) break;
      }
    }
    return out;
  }, { minTap: MIN_TAP_TARGET, vw: viewport.width });
}

export async function run(ctx, { baseUrl, puppeteer }) {
  const s = new Suite(id, title);

  const browser = await puppeteer.launch({ headless: "new", args: ["--no-sandbox"] });
  try {
    // The phases worth checking, and the primary CTA each one must expose.
    const PHASES = [
      { phase: "menu",       cta: null },
      { phase: "franchise",  cta: null },
      { phase: "preauction", cta: /Lock Retentions/i },
      { phase: "auction",    cta: /BID|PASS/i },
    ];

    for (const vp of VIEWPORTS) {
      for (const { phase, cta } of PHASES) {
        const page = await browser.newPage();
        await page.setViewport({ width: vp.width, height: vp.height });

        const consoleErrors = [], pageErrors = [], failedRequests = [];
        page.on("console", m => { if (m.type() === "error") consoleErrors.push(m.text()); });
        page.on("pageerror", e => pageErrors.push(e.message));
        page.on("requestfailed", r => failedRequests.push(`${r.url()} (${r.failure()?.errorText})`));
        page.on("response", r => { if (r.status() >= 400) failedRequests.push(`${r.url()} → HTTP ${r.status()}`); });

        await page.goto(baseUrl, { waitUntil: "networkidle2" });
        await page.evaluate(() => localStorage.clear());
        await page.reload({ waitUntil: "networkidle2" });

        const arrived = await gotoPhase(page, phase);
        const tag = `[${vp.name}/${phase}]`;

        if (!arrived) {
          s.fail(`reachable-${vp.name}-${phase}`, `${tag} could not navigate to this phase — the flow is broken or a control moved`);
          await page.close();
          continue;
        }

        const found = await inspect(page, vp);

        // ── Horizontal overflow: the page body must never scroll sideways.
        s.expectNone(`no-h-overflow-${vp.name}-${phase}`,
          found.overflow ? found.overflow.culprits.map(c => ({ label: c })) : [],
          n => n ? `${tag} page scrolls horizontally (${found.overflow.scrollWidth}px content in ${found.overflow.clientWidth}px viewport)`
                 : `${tag} no horizontal overflow`);

        // ── Broken images at runtime. Catches paths that 404 behind an onError.
        s.expectNone(`images-load-${vp.name}-${phase}`,
          [...new Set(found.images)].map(src => ({ label: src })),
          n => n ? `${tag} ${n} image(s) failed to load` : `${tag} every image loaded`);

        // ── HTTP failures (the /logos/IPL.png class of bug).
        const assetFailures = [...new Set(failedRequests)]
          .filter(u => !/favicon|@vite|node_modules|\.map$/.test(u))
          .map(u => ({ label: u }));
        s.expectNone(`no-failed-requests-${vp.name}-${phase}`, assetFailures,
          n => n ? `${tag} ${n} request(s) failed` : `${tag} no failed requests`);

        // ── Console must be clean.
        s.expectNone(`console-clean-${vp.name}-${phase}`,
          [...new Set([...pageErrors, ...consoleErrors])]
            .filter(m => !/DevTools|favicon/.test(m))
            .map(m => ({ label: m.slice(0, 160) })),
          n => n ? `${tag} ${n} console/page error(s)` : `${tag} console clean`);

        // ── Tap targets and off-screen controls (mobile navigability).
        if (vp.name === "mobile") {
          s.expectNone(`tap-targets-${phase}`,
            [...new Set(found.tapTargets)].map(t => ({ label: t })),
            n => n ? `${tag} ${n} button(s) below the ${MIN_TAP_TARGET}px tap target` : `${tag} all buttons meet the ${MIN_TAP_TARGET}px tap target`,
            { soft: true });

          s.expectNone(`buttons-on-screen-${phase}`,
            [...new Set(found.offscreen)].map(t => ({ label: t })),
            n => n ? `${tag} ${n} button(s) sit outside the viewport horizontally` : `${tag} every button is horizontally on-screen`);

          s.expectNone(`text-not-clipped-${phase}`,
            [...new Set(found.clipped)].map(t => ({ label: t })),
            n => n ? `${tag} ${n} element(s) clip their text` : `${tag} no clipped text`,
            { soft: true });
        }

        // ── Primary CTA must be reachable without an absurd scroll.
        // This is the regression guard for the pre-auction "enter auction"
        // button, which sat ~16 viewports down a 13,500px page.
        if (cta) {
          const reach = await page.evaluate(pattern => {
            const rx = new RegExp(pattern, "i");
            const btn = [...document.querySelectorAll("button")].find(b => rx.test(b.innerText));
            if (!btn) return { found: false };
            const cs = getComputedStyle(btn);
            const stickyish = ["sticky", "fixed"].includes(cs.position) ||
                              ["sticky", "fixed"].includes(getComputedStyle(btn.parentElement || btn).position);
            const top = btn.getBoundingClientRect().top + window.scrollY;
            return {
              found: true, stickyish,
              viewportsDown: top / window.innerHeight,
              pageHeight: document.documentElement.scrollHeight,
            };
          }, cta.source);

          if (!reach.found) {
            s.fail(`cta-present-${vp.name}-${phase}`, `${tag} the primary action button is missing entirely`);
          } else if (reach.stickyish) {
            s.ok(`cta-reachable-${vp.name}-${phase}`, `${tag} primary CTA is pinned (always reachable)`);
          } else {
            s.expectRange(`cta-reachable-${vp.name}-${phase}`, reach.viewportsDown, 0, MAX_CTA_SCROLL,
              `${tag} primary CTA sits this many viewports down a ${reach.pageHeight}px page`);
          }
        }

        await page.close();
      }
    }
  } finally {
    await browser.close();
  }

  return s;
}
