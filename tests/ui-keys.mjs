// antislop audit 001 §3: the keyboard pass, with real key presses in WebKit (the macOS app's engine) at 1280x800.
// On Show (cards, Folders), the song editor, Perform, Remote and Settings › Audio it presses Tab until focus comes
// back round and checks each stop: it's visible, it shows a focus ring, the stops follow the screen (the top bar left
// to right, then each area top to bottom, left to right) and every visible control on the page is reached. Then
// Enter and Space press what has focus (not Play / Go to start) and Escape closes every dialog.
//   node tests/ui-keys.mjs [--require] [--list]     (--list prints every stop, for the follow-up report)
// Needs Playwright (see tests/ui-webkit.mjs).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, extname, resolve } from "node:path";
import { createRequire } from "node:module";

const root = resolve(import.meta.dirname, "../ui/dist");
const args = process.argv.slice(2), LIST = args.includes("--list");
if (!existsSync(join(root, "1-arrange.html"))) { console.error("ui/dist not built (cd ui && npm run build)"); process.exit(2); }
let pw = null;
try { pw = process.env.PLAYWRIGHT ? createRequire(import.meta.url)(process.env.PLAYWRIGHT) : await import("playwright"); } catch (e) { pw = null; }
if (!pw || !pw.webkit) { console.log("UI KEYS SKIPPED (no Playwright)"); process.exit(args.includes("--require") ? 1 : 0); }
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".png": "image/png", ".json": "application/json" };
const server = createServer(async (req, res) => {
  let p, body; try { const pn = decodeURIComponent(new URL(req.url, "http://x").pathname); p = pn === "/demo13.js" ? join(import.meta.dirname, "fixtures/demo13.js") : join(root, pn); body = await readFile(p); } catch { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": types[extname(p)] || "application/octet-stream" }); res.end(body);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/1-arrange.html?demo`;
const browser = await pw.webkit.launch();
console.log("WebKit " + browser.version());
// Safari moves focus to every control with ⌥Tab (Tab alone skips buttons unless Keyboard navigation is on; the app
// turns that on in its web view). Playwright's WebKit on Linux and Windows moves to every control with Tab.
let TAB = "Tab";
let fails = 0;
const report = (name, problems, log) => { console.log(`${problems.length ? "FAIL" : "ok  "} keys ${name}`); log.forEach((l) => console.log("      " + l)); problems.slice(0, 20).forEach((p) => console.log("   !! " + p)); if (problems.length) fails++; };

// in the page: what has focus, where, and whether it shows a ring
const PROBE = () => {
  const a = document.activeElement; if (!a || a === document.body) return null;
  const r = a.getBoundingClientRect(), cs = getComputedStyle(a);
  const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 1.5) || (cs.boxShadow && cs.boxShadow !== "none" && /\d+px \d+px 0px [1-9]/.test(cs.boxShadow) === false && cs.boxShadow !== "none");
  const area = a.closest(".top") ? "top bar" : a.closest("#setSheet") ? (a.closest(".snav") ? "settings nav" : a.closest("#sbody") ? "settings body" : "settings close") : a.closest(".side") ? "setlist" : a.closest(".etool") ? "toolbar" : a.closest("#hero") ? "song header" : a.closest(".insp") ? "side panel" : a.closest(".perf .pdock") ? "perform controls" : a.closest(".perf .psl") ? "perform setlist" : a.closest(".perf") ? "perform" : a.closest(".bandv .bl") ? "remote left" : a.closest(".bandv .br") ? "remote inspector" : a.closest(".bandv") ? "remote canvas" : a.closest(".scroller,.drawer") ? "timeline" : "other";
  const label = (a.getAttribute("aria-label") || a.textContent || a.title || a.placeholder || a.value || "").replace(/\s+/g, " ").trim().slice(0, 34) || a.title || "(no text)";
  let vis = r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  for (let e = a; e && vis; e = e.parentElement) { const s = getComputedStyle(e); if (s.visibility === "hidden" || s.display === "none" || +s.opacity === 0) vis = false; }
  return { tag: a.tagName.toLowerCase() + (a.id ? "#" + a.id : a.classList.length ? "." + [...a.classList].slice(0, 2).join(".") : ""), label, area, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), vis, ring, key: a.dataset.__k || (a.dataset.__k = Math.random().toString(36).slice(2)) };
};
// every control a pointer could use on the page right now (visible, enabled, on top)
const CONTROLS = () => {
  const sel = "button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=switch], [role=tab], [tabindex]:not([tabindex='-1'])";
  const out = [];
  document.querySelectorAll(sel).forEach((e) => {
    if (e.disabled || e.closest("[inert],[aria-hidden=true]") || e.tabIndex < 0) return;
    if (e.matches("select.xs-h")) return; // the chip button stands in for it
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return;
    for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.visibility === "hidden" || s.display === "none" || +s.opacity === 0) return; }
    const t = document.elementFromPoint(Math.min(innerWidth - 1, r.left + r.width / 2), Math.min(innerHeight - 1, r.top + r.height / 2));
    if (!t || !(t === e || e.contains(t) || t.contains(e))) return; // under a sheet, or covered
    out.push({ key: e.dataset.__k || (e.dataset.__k = Math.random().toString(36).slice(2)), tag: e.tagName.toLowerCase() + (e.id ? "#" + e.id : e.classList.length ? "." + [...e.classList].slice(0, 2).join(".") : ""), label: (e.getAttribute("aria-label") || e.textContent || e.title || e.placeholder || "").replace(/\s+/g, " ").trim().slice(0, 30) });
  });
  return out;
};

async function tabPass(pg, name, setup, areaOrder) {
  const P = [], log = [];
  await pg.evaluate(setup); await pg.waitForTimeout(450);
  await pg.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); window.scrollTo(0, 0); });
  const want = await pg.evaluate(CONTROLS);
  const stops = [], seen = new Set();
  for (let i = 0; i < 400; i++) {
    await pg.keyboard.press(TAB);
    const f = await pg.evaluate(PROBE);
    if (!f) { if (stops.length) break; else continue; }
    if (seen.has(f.key)) break; seen.add(f.key); stops.push(f);
  }
  for (const f of stops) {
    if (!f.vis) P.push(`${name}: a hidden stop ${f.tag} “${f.label}”`);
    else if (!f.ring) P.push(`${name}: no focus ring on ${f.tag} “${f.label}”`);
  }
  // the areas come in the screen's order, and inside an area top to bottom, left to right
  const areas = []; stops.filter((f) => f.vis).forEach((f) => { if (areas[areas.length - 1] !== f.area) areas.push(f.area); });
  const dup = areas.filter((a, i) => areas.indexOf(a) !== i); if (dup.length) P.push(`${name}: an area is visited twice (order: ${areas.join(" → ")})`);
  if (areaOrder) { const idx = areas.map((a) => areaOrder.indexOf(a)).filter((i) => i >= 0); if (idx.some((v, i) => i && v < idx[i - 1])) P.push(`${name}: areas out of order: ${areas.join(" → ")}`); }
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1], b = stops[i]; if (!a.vis || !b.vis || a.area !== b.area || a.area === "timeline" || a.area === "remote canvas") continue;
    const sameRow = Math.abs((b.y + b.h / 2) - (a.y + a.h / 2)) < Math.max(10, Math.min(a.h, b.h) / 2);
    if (a.area === "top bar" ? b.x < a.x - 4 : sameRow ? b.x < a.x - 4 : b.y < a.y - 4) P.push(`${name}: ${b.tag} “${b.label}” comes after ${a.tag} “${a.label}” but sits ${a.area === "top bar" || sameRow ? "left of" : "above"} it`);
  }
  const got = new Set(stops.map((f) => f.key));
  want.filter((c) => !got.has(c.key)).forEach((c) => P.push(`${name}: Tab never reaches ${c.tag} “${c.label}”`));
  log.push(`${stops.length} stops, ${want.length} visible controls, areas: ${areas.join(" → ")}`);
  if (LIST) stops.forEach((f, i) => log.push(`${String(i + 1).padStart(3)}. [${f.area}] ${f.tag} “${f.label}” ${f.ring ? "ring" : "NO RING"}${f.vis ? "" : " HIDDEN"}`));
  return { P, log };
}

const pg = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; pg.on("pageerror", (e) => errs.push(String(e).split("\n")[0]));
await pg.goto(base); await pg.waitForTimeout(900);
// does Tab alone reach buttons here? (the first control in the top bar is the sidebar button) If not, use ⌥Tab, as Safari does
{ await pg.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); }); await pg.keyboard.press("Tab");
  if (!(await pg.evaluate(() => document.activeElement && document.activeElement.id === "tglL"))) TAB = "Alt+Tab"; console.log("moving focus with " + TAB); }
const TOP = ["top bar"];
const pages = [
  ["Show (cards)", () => { document.querySelector('.tabs a[data-tab="show"]').click(); SL9.setMode("cards"); }, [...TOP, "setlist", "toolbar", "other", "side panel"]],
  ["Show (Folders)", () => { SL9.setMode("folders"); }, null],
  ["Song editor", () => { SL9.setMode("folders"); openSong(songs[1].id); }, null],
  ["Perform", () => { document.querySelector('.tabs a[data-tab="perform"]').click(); }, [...TOP, "perform", "perform setlist", "perform controls"]],
  ["Remote", () => { document.querySelector('.tabs a[data-tab="band"]').click(); }, [...TOP, "remote left", "remote canvas", "remote inspector"]],
  ["Settings › Audio", () => { document.querySelector('.tabs a[data-tab="show"]').click(); openSettings("audio"); }, ["settings close", "settings nav", "settings body"]],
];
for (const [name, setup, order] of pages) {
  const { P, log } = await tabPass(pg, name, setup, order);
  report("Tab · " + name, P, log);
  await pg.evaluate(() => { if (typeof closeSettings === "function") closeSettings(); });
}

// ---- Enter and Space press what the keyboard focused, not Play / Go to start
{ const P = [], log = [];
  await pg.evaluate(() => { document.querySelector('.tabs a[data-tab="show"]').click(); SL9.setMode("cards"); }); await pg.waitForTimeout(300);
  const focusOn = async (sel) => { for (let i = 0; i < 300; i++) { await pg.keyboard.press(TAB); if (await pg.evaluate((s) => document.activeElement && document.activeElement.matches(s), sel)) return true; } return false; };
  // Enter on the Perform tab goes to Perform; Space on the Show tab comes back; nothing plays
  await pg.evaluate(() => document.activeElement && document.activeElement.blur());
  if (await focusOn('.tabs a[data-tab="perform"]')) { await pg.keyboard.press("Enter"); await pg.waitForTimeout(250); const r = await pg.evaluate(() => ({ pf: document.body.classList.contains("pf"), playing: SLPage.playing })); ok(r.pf && !r.playing, "Enter on the Perform tab opens Perform (and doesn't play): " + JSON.stringify(r)); }
  else P.push("couldn't Tab to the Perform tab");
  await pg.evaluate(() => document.activeElement && document.activeElement.blur());
  if (await focusOn('.tabs a[data-tab="show"]')) { await pg.keyboard.press("Space"); await pg.waitForTimeout(250); const r = await pg.evaluate(() => ({ pf: document.body.classList.contains("pf"), playing: SLPage.playing })); ok(!r.pf && !r.playing, "Space on the Show tab opens Show (and doesn't play): " + JSON.stringify(r)); }
  else P.push("couldn't Tab to the Show tab");
  // Space on the settings button opens Settings; Escape closes it
  await pg.evaluate(() => document.activeElement && document.activeElement.blur());
  if (await focusOn("#gearBtn")) { await pg.keyboard.press("Space"); await pg.waitForTimeout(300); ok(await pg.evaluate(() => !!document.getElementById("setSheet")), "Space on Settings opens it"); }
  else P.push("couldn't Tab to the Settings button");
  // a switch: Space flips it and says so
  if (await pg.evaluate(() => !!document.getElementById("setSheet"))) {
    await pg.evaluate(() => openSettings("audio")); await pg.waitForTimeout(300);
    if (await focusOn("#stLclick")) { const b = await pg.evaluate(() => document.getElementById("stLclick").getAttribute("aria-checked")); await pg.keyboard.press("Space"); await pg.waitForTimeout(300); const a = await pg.evaluate(() => { const t = document.getElementById("stLclick"); return t && t.getAttribute("aria-checked"); }); log.push(`Settings › Audio › Click switch: aria-checked ${b} → ${a} (no audio engine in the test page: it may not change)`); }
    else P.push("couldn't Tab to the Click switch in Settings › Audio");
    await pg.keyboard.press("Escape"); await pg.waitForTimeout(200); ok(await pg.evaluate(() => !document.getElementById("setSheet")), "Escape closes Settings");
  }
  // a row: Enter on a song in the setlist selects it; nothing plays
  await pg.evaluate(() => { document.activeElement && document.activeElement.blur(); });
  if (await focusOn('#songs > .song:not(.on)')) { const id = await pg.evaluate(() => document.activeElement.dataset.id); await pg.keyboard.press("Enter"); await pg.waitForTimeout(250); const r = await pg.evaluate(() => ({ sel: selId, playing: SLPage.playing })); ok(r.sel === id && !r.playing, "Enter on a setlist song selects it: " + JSON.stringify(r)); }
  // after a mouse click on a button, Space still plays and stops (DAW convention)
  await pg.evaluate(() => { closeSettings(); document.querySelectorAll(".xm").forEach((m) => m.remove()); }); await pg.click('.tabs a[data-tab="show"]'); await pg.keyboard.press("Space"); await pg.waitForTimeout(250);
  const pl = await pg.evaluate(() => SLPage.playing); ok(pl, "after a click on a button, Space plays"); await pg.keyboard.press("Space"); await pg.waitForTimeout(200);
  function ok(c, m) { if (!c) P.push(m); else log.push(m); }
  report("Enter and Space", P, log);
}

// ---- Escape closes every dialog, sheet, menu and popover
{ const P = [], log = [];
  const dialogs = [
    ["Settings", () => openSettings("audio"), () => !!document.getElementById("setSheet")],
    ["New song", () => document.getElementById("newSong").click(), () => document.getElementById("modal").classList.contains("on") || getComputedStyle(document.getElementById("modal")).display !== "none"],
    ["Key Commands", () => SLMenus.run("m:keyCommands"), () => !!document.querySelector(".kc13bg, #kc13, .keys13, [data-keys-sheet]") || [...document.querySelectorAll("[role=dialog]")].some((d) => /Key Commands/.test(d.textContent) && d.getClientRects().length)],
    ["Song menu (right-click)", () => { const r = document.querySelector("#songs > .song"); r.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 100, clientY: 120 })); }, () => !!document.querySelector(".xm.ctx")],
    ["After menu (Enter on a transition)", () => { const t = document.querySelector("#songs > .tr"); t.focus(); t.click(); }, () => !!document.querySelector(".xm.ctx")],
    ["Confirm (delete setlist)", () => confirmBox("Test", "Escape closes this", "OK", () => {}), () => !!document.querySelector(".cfbg, .confirm, [role=alertdialog]")],
  ];
  for (const [nm, open, isOpen] of dialogs) {
    await pg.evaluate(() => { document.querySelector('.tabs a[data-tab="show"]').click(); SL9.setMode("cards"); }); await pg.waitForTimeout(150);
    try { await pg.evaluate(open); } catch (e) { P.push(`${nm}: couldn't open (${String(e.message).split("\n")[0]})`); continue; }
    await pg.waitForTimeout(300);
    const o = await pg.evaluate(isOpen); if (!o) { P.push(`${nm}: didn't open`); continue; }
    await pg.keyboard.press("Escape"); await pg.waitForTimeout(250);
    const still = await pg.evaluate(isOpen); if (still) P.push(`Escape doesn't close ${nm}`); else log.push(`Escape closes ${nm}`);
  }
  report("Escape", P, log);
}
if (errs.length) { console.log("   !! page errors: " + errs.slice(0, 3).join(" | ")); fails++; }
await browser.close(); server.close();
console.log(fails ? `UI KEYS FAILED (${fails})` : "UI KEYS OK");
process.exit(fails ? 1 : 0);
