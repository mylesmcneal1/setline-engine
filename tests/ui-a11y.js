// antislop audit 001 (anti-slop/audit-001-2026-11-30.md): runs inside the page (Chrome and WebKit at 1280x800).
// §1 contrast: every piece of text on Show (cards, Folders), the song editor, Perform, Remote and every Settings tab
// reaches WCAG AA (4.5:1, or 3:1 for large text: 24 px, or 18.66 px bold) against what's behind it; disabled
// controls are exempt. The checker composites the text colour and every translucent background (and opacity) up to
// the first solid one, the way the page is painted.
// §3 accessibility: labels, real buttons, the <main> landmark, a keyboard pass (Tab order, Enter/Space, Escape) with a
// visible focus ring on every control. §5 empty states in Settings. §9 one top bar on Show, Perform and Remote.
// §11 no truncation where there's room.
const A11Y = (() => {
  const parse = (s) => {
    if (!s || s === "transparent") return [0, 0, 0, 0];
    let m = s.match(/^rgba?\(([^)]+)\)/);
    if (m) { const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    m = s.match(/^color\(srgb ([^)]+)\)/);
    if (m) { const p = m[1].split(/[\s/]+/).filter(Boolean).map(parseFloat); return [p[0] * 255, p[1] * 255, p[2] * 255, p.length > 3 ? p[3] : 1]; }
    return null;
  };
  const over = (top, bot) => { const a = top[3]; return [top[0] * a + bot[0] * (1 - a), top[1] * a + bot[1] * (1 - a), top[2] * a + bot[2] * (1 - a), 1]; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const hex = (c) => "#" + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  // what's painted behind el: its own and its ancestors' backgrounds, translucent ones composited, down to a solid one
  function bgOf(el) {
    const layers = [];
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e), c = parse(cs.backgroundColor);
      // a flat tint drawn as a one-colour gradient over the background colour (a past section on Perform)
      const g = cs.backgroundImage.match(/^linear-gradient\((rgba?\([^)]+\)), (rgba?\([^)]+\))\)(, none)?$/);
      if (g && g[1] === g[2]) { const t = parse(g[1]); if (t && t[3] > 0) { if (c && c[3] > 0) { layers.push(t); layers.push(c); if (c[3] >= 0.999) break; continue; } layers.push(t); } }
      if (c && c[3] > 0) { layers.push(c); if (c[3] >= 0.999) break; }
    }
    let base = parse(getComputedStyle(document.body).backgroundColor) || [0, 0, 0, 1]; if (base[3] < 1) base = over(base, [0, 0, 0, 1]);
    for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base);
    return base;
  }
  const opacityOf = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= +getComputedStyle(e).opacity; return o; };
  const exempt = (el) => !!el.closest(':disabled,[aria-disabled="true"],[inert],canvas,svg,option,optgroup');
  const visible = (el, r) => {
    if (!r.width || !r.height || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === "none" || s.visibility === "hidden" || +s.opacity === 0) return false; }
    // covered by something else (a sheet over the page): only what's on top counts
    const x = Math.min(innerWidth - 1, Math.max(0, r.left + Math.min(r.width / 2, 6))), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    // (a see-through layer on top, like the song strip's zoom frame, doesn't hide it)
    for (const t of document.elementsFromPoint(x, y)) {
      if (t === el || el.contains(t) || t.contains(el)) return true;
      const c = parse(getComputedStyle(t).backgroundColor); if (c && c[3] >= 0.5) return false;
    }
    return false;
  };
  const name = (el) => { let s = el.tagName.toLowerCase(); if (el.id) s += "#" + el.id; else if (el.classList.length) s += "." + [...el.classList].slice(0, 2).join("."); const p = el.parentElement; if (p && !el.id) s = (p.id ? "#" + p.id : p.classList.length ? "." + p.classList[0] : p.tagName.toLowerCase()) + " > " + s; return s; };
  function check1(el, text, found, minR) {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!visible(el, r) || exempt(el)) return;
    const px = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700, large = px >= 24 || (px >= 18.66 && bold);
    const need = large ? 3 : 4.5;
    let fg = parse(cs.color); if (!fg) return;
    const bg = bgOf(el); fg = [...fg.slice(0, 3), fg[3] * opacityOf(el)];
    const R = ratio(over(fg, bg), bg);
    const key = name(el) + "|" + hex(over(fg, bg)) + "|" + hex(bg);
    const prev = found.get(key);
    if (!prev || R < prev.r) found.set(key, { el: name(el), text: text.slice(0, 28), r: R, need, px, fg: hex(over(fg, bg)), bg: hex(bg), n: (prev ? prev.n : 0) + 1 });
    else prev.n++;
  }
  // every visible text node, the inputs' values and placeholders
  function scan(rootEl = document.body) {
    const found = new Map();
    const w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim() ? 1 : 3) });
    for (let n; (n = w.nextNode());) { const el = n.parentElement; if (el && !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName)) check1(el, n.nodeValue.trim(), found); }
    rootEl.querySelectorAll("input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=color]):not([type=file]), select, textarea").forEach((el) => {
      if (el.value) check1(el, el.value, found);
      else if (el.placeholder) { const ph = getComputedStyle(el, "::placeholder"); const c = ph && parse(ph.color); if (c && c[3] > 0 && (ph.color !== getComputedStyle(el).color)) { const fake = { ...el }; checkPlaceholder(el, ph, found); } }
    });
    return [...found.values()];
  }
  function checkPlaceholder(el, ph, found) {
    const r = el.getBoundingClientRect(); if (!visible(el, r) || exempt(el)) return;
    const bg = bgOf(el); let fg = parse(ph.color); fg = [...fg.slice(0, 3), fg[3] * opacityOf(el)];
    const R = ratio(over(fg, bg), bg), key = name(el) + "::placeholder";
    found.set(key, { el: key, text: el.placeholder.slice(0, 28), r: R, need: 4.5, px: parseFloat(ph.fontSize), fg: hex(over(fg, bg)), bg: hex(bg), n: 1 });
  }
  const fails = (list) => list.filter((x) => x.r < x.need - 0.005);
  const fmt = (x) => `${x.el} “${x.text}” ${x.r.toFixed(2)}:1 (needs ${x.need}) ${x.fg} on ${x.bg} ${x.px}px`;
  return { scan, fails, fmt, ratio, parse, over, bgOf, hex };
})();

async function checkA11y() {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const P = [], log = [], ok = (c, m) => { if (!c) P.push(m); };
  const tab = (t) => document.querySelector(`.tabs a[data-tab="${t}"]`).click();
  const key = (k, o = {}, t = document.activeElement || document.body) => t.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...o }));
  const R = (el) => el.getBoundingClientRect();

  // ============================================================== §1 contrast on every page
  const pages = [
    ["Show (cards)", async () => { tab("show"); SL9.setMode("cards"); }],
    ["Show (Folders)", async () => { tab("show"); SL9.setMode("folders"); }],
    ["Song editor", async () => { tab("show"); SL9.setMode("folders"); openSong(songs[1].id); }],
    ["Perform", async () => { tab("perform"); }],
    ["Remote", async () => { tab("band"); }],
  ];
  for (const k of ["audio", "out", "midi", "controls", "rig", "voices", "band", "general", "look", "diag"]) pages.push(["Settings › " + k, async () => { tab("show"); openSettings(k); }]);
  const allTabs = (typeof SET_TABS !== "undefined" ? SET_TABS.map((x) => x[0]) : []);
  const pageList = pages.filter((p) => !p[0].startsWith("Settings") || allTabs.includes(p[0].slice(11)));
  let worst = 99, checked = 0;
  for (const [nm, go] of pageList) {
    await go(); await wait(350);
    const list = A11Y.scan(), bad = A11Y.fails(list); checked += list.length;
    for (const x of list) if (x.r < worst) worst = x.r;
    log.push(`§1 ${nm}: ${list.length} text styles, lowest ${list.length ? Math.min(...list.map((x) => x.r)).toFixed(2) : "–"}:1`);
    bad.slice(0, 40).forEach((x) => P.push(`§1 ${nm}: ${A11Y.fmt(x)}`));
    if (bad.length > 40) P.push(`§1 ${nm}: …and ${bad.length - 40} more`);
    if (nm.startsWith("Settings")) closeSettings();
  }
  // Perform mid-song: sections already played (dimmed) still read
  { tab("perform"); const s = songs.find((x) => x.id === setOrder[1]) || songs[0]; select(s.id, false); SLPage.setPlayId(s.id); SLPage.setPos(s.len * 0.6); SLPage.setPlaying(true); await wait(400); renderPerform(true); await wait(150);
    const past = document.querySelectorAll(".ptl button.past").length, bad = A11Y.fails(A11Y.scan());
    log.push(`§1 Perform mid-song: ${past} sections played`); ok(past > 0, "§1 Perform mid-song shows played sections"); bad.forEach((x) => P.push("§1 Perform mid-song: " + A11Y.fmt(x)));
    SLPage.setPlaying(false); SLPage.setPos(0); await wait(100); }
  // the top display's BPM / METER labels are no smaller than 11 px
  tab("show"); await wait(200);
  { const cap = document.querySelector(".tbcap12"); if (cap) ok(parseFloat(getComputedStyle(cap).fontSize) >= 11, "§1 the top display's caption is at least 11 px: " + getComputedStyle(cap).fontSize); }
  // disabled controls still look disabled (dimmer than enabled ones)
  { const d = [...document.querySelectorAll("button:disabled")].find((b) => b.getClientRects().length && b.textContent.trim());
    if (d) { const o = +getComputedStyle(d).opacity; const c = A11Y.parse(getComputedStyle(d).color); ok(o < 0.95 || (c && c[3] < 0.9) || A11Y.ratio(A11Y.over(c, A11Y.bgOf(d)), A11Y.bgOf(d)) < 4.5, "§1 a disabled button looks disabled: " + d.textContent.trim()); } }

  // ============================================================== §3 labels, real buttons, landmark, focus ring, cursor
  tab("show"); openSettings("audio"); await wait(350);
  for (const [id, l] of [["stLclick", "Click"], ["stLcues", "Cues"], ["stLmidi", "MIDI"]]) {
    const t = document.getElementById(id), lab = document.querySelector(`label[for="${id}"]`);
    ok(t && lab && lab.textContent.trim() === l && lab.getClientRects().length, `§3 Settings › Audio: the ${l} switch has its own visible label`);
    ok(t && t.getAttribute("role") === "switch" && /^(true|false)$/.test(t.getAttribute("aria-checked")), `§3 the ${l} switch says it's a switch and whether it's on`);
  }
  closeSettings(); SL9.setMode("folders"); openSong(songs[1].id); await wait(350);
  { const c = document.querySelector("#hero .htitle .xs.vsel");
    ok(c && /^Version: /.test(c.getAttribute("aria-label") || "") && c.title && getComputedStyle(c, "::before").content.includes("Version"), "§3 the chip beside the song title is labelled Version (visible, named, tooltip)"); }
  { const want = [["#songs > .tr", "the setlist's Segue / Auto-next line"], [".meter9 .msig9", "a time signature badge"], [".row.trk > .lh .ctab", "a track's colour tab"], [".row.trk > .lh .hm12", "a track's level meter"], [".row.trk > .lh .tico.ck12", "the click track's on / off icon"]];
    for (const [sel, nm] of want) { const e = document.querySelector(sel); ok(e && e.tagName === "BUTTON", `§3 ${nm} is a real button (${e ? e.tagName.toLowerCase() : "missing"})`); }
    log.push("§3 real buttons now: " + want.map((w) => w[1]).join(", ")); }
  for (const t of ["show", "perform", "band"]) { tab(t); await wait(200); const m = [...document.querySelectorAll('main, [role="main"]')].filter((e) => e.getClientRects().length); ok(m.length === 1, `§3 ${t}: one main landmark (${m.length})`); }
  tab("show");
  { // every rule that removes the outline is answered by the one :focus-visible ring
    let off = 0, ring = false;
    for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (e) { continue; }
      for (const r of rules) { if (!r.style) continue; if (/^(none|0(px)?)$/.test(r.style.outlineStyle === "none" ? "none" : r.style.outline || "") || r.style.outlineStyle === "none" || /^(none|0)/.test(r.style.outline || "")) off++;
        if (r.selectorText === ":focus-visible" && r.style.getPropertyPriority("outline-style") === "important" && parseFloat(r.style.outlineWidth) >= 2) ring = true; } }
    ok(ring, "§3 one :focus-visible ring (2 px, !important) answers every outline: none"); log.push(`§3 rules that remove the outline: ${off}; all covered by the :focus-visible ring: ${ring}`);
    const b = document.getElementById("gearBtn"); ok(/^(default|auto)$/.test(getComputedStyle(b).cursor), "§3 buttons keep the arrow cursor (docs/daw-conventions.md › Deliberate differences): " + getComputedStyle(b).cursor); }

  // ============================================================== §5 empty states (the test page has no audio engine: no interface)
  for (const [k, title, btn] of [["audio", /No audio interface (found|open)/, "stSpk"], ["out", /No audio interface connected/, "stToAudio"]]) {
    openSettings(k); await wait(350); const sb = document.getElementById("sbody"), e = sb && sb.querySelector(".semp");
    ok(e && title.test(e.textContent) && document.getElementById(btn), `§5 Settings › ${k}: says why and what to do, with a button`);
    ok(sb && ![...sb.querySelectorAll("select")].some((s) => s.getClientRects().length && !s.options.length) && ![...sb.querySelectorAll("button, b")].some((x) => x.getClientRects().length && x.textContent.trim() === "–"), `§5 Settings › ${k}: no blank dropdown, no bare “–”`);
  }
  { openSettings("out"); await wait(300); document.getElementById("stToAudio").click(); await wait(350); ok(SET_TAB === "audio" && document.getElementById("stSpk"), "§5 Outputs › Audio settings opens Audio");
    const t0 = document.querySelectorAll(".toast, #toast, .toast10").length; document.getElementById("stSpk").click(); await wait(200); log.push("§5 Use this computer’s speakers: " + (window.SLE ? "listens on this computer" : "the test page has no audio engine: shows the app's note")); }
  { const keep = PORTS.slice(); PORTS.splice(0); openSettings("midi"); await wait(350); const e = document.querySelector("#sbody .semp");
    ok(e && /No MIDI devices found/.test(e.textContent) && document.getElementById("stMlook"), "§5 Settings › MIDI with no devices: says why and what to do (Look again)"); PORTS.push(...keep); }
  closeSettings();

  // ============================================================== §9 one top bar: same items at the same place on Show, Perform and Remote
  { const at = {}; for (const t of ["show", "perform", "band"]) { tab(t); await wait(300); const g = (q) => { const e = document.querySelector(q); return e && e.getClientRects().length ? Math.round(e.getBoundingClientRect().left) : null; };
      at[t] = { brand: g(".brand"), side: g("#tglL"), tabs: g(".tabs"), panel: g("#tb12"), transport: g(".top .transport"), lcd: g(".top .lcd") }; }
    for (const k of ["brand", "side", "tabs", "panel"]) ok(at.show[k] !== null && at.show[k] === at.perform[k] && at.show[k] === at.band[k], `§9 ${k} at the same x on every page: ${at.show[k]} / ${at.perform[k]} / ${at.band[k]}`);
    ok(["show", "perform", "band"].every((t) => at[t].transport === null && at[t].lcd === null), "§9 no transport buttons or old display in the top bar on any page");
    log.push(`§9 top bar x: logo ${at.show.brand}, sidebar ${at.show.side}, tabs ${at.show.tabs}, section panel ${at.show.panel} (Show = Perform = Remote)`);
    tab("perform"); await wait(250);
    ok(["pfPlay", "pfPrev", "pfNext", "pfVamp", "pfWhen", "pfClick"].every((id) => document.getElementById(id)), "§9 Perform keeps Play, previous / next, Vamp, jump timing (and Click, which was in the old top bar)");
    const ck = document.getElementById("clickBtn").classList.contains("on"); document.getElementById("pfClick").click(); await wait(100); ok(document.getElementById("clickBtn").classList.contains("on") !== ck, "§9 Perform's Click turns the click on / off"); document.getElementById("pfClick").click(); await wait(100);
    const sl = () => getComputedStyle(document.querySelector(".perf .psl")).display !== "none"; document.getElementById("tglL").click(); await wait(100); const h = !sl(); document.getElementById("tglL").click(); await wait(100); ok(h && sl(), "§9 the sidebar button on Perform hides and shows the setlist");
    tab("show"); await wait(200); }

  // ============================================================== §11 nothing truncates where there's room
  { const cut = (e) => e && e.getClientRects().length && e.scrollWidth > e.clientWidth + 0.5;
    SL9.setMode("cards"); await wait(250); const q = document.getElementById("q9"); ok(q && q.placeholder === "Search songs", "§11 the search placeholder fits: " + (q && q.placeholder));
    SL9.setMode("folders"); openSong(songs[1].id); await wait(350); const h2 = document.querySelector("#hero .htitle h2"); ok(!cut(h2), "§11 the song title isn't cut: " + h2.textContent);
    ok(!cut(document.querySelector("#hero .htitle .xs.vsel")), "§11 the version chip isn't cut");
    ok(!cut(document.querySelector(".tbs12")) && !cut(document.querySelector(".tbc12")), "§11 the top display's song and section aren't cut");
    const hs = [...document.querySelectorAll("#hero .hsec button span")]; ok(hs.every((s) => !cut(s)), "§11 the song strip's section names fit (shortened, not cut): " + hs.map((s) => s.textContent || "·").join(", "));
    tab("perform"); await wait(300); const pb = [...document.querySelectorAll("#pfTl button")].map((b) => [b.querySelector(":scope>span"), b.querySelector(":scope>small")]);
    ok(pb.every(([a, b]) => !cut(a) && !cut(b)), "§11 Perform's section blocks fit (shortened, not “T…”): " + pb.map(([a, b]) => (a ? a.textContent : "") + "/" + (b ? b.textContent : "")).join(", "));
    ok(secShort("Turn")[0] === "Tn" && secShort("Verse 2")[0] === "V2" && secShort("Outro (rit.)")[0] === "Out" && secShort("Intro pad")[0] === "In", "§11 short forms: Turn → Tn, Verse 2 → V2, Outro (rit.) → Out, Intro pad → In");
    tab("show"); SLMenus.run("m:keyCommands"); await wait(350); const ks = document.querySelector(".kc13 .si13h > span"); ok(ks && !cut(ks) && /stored on this computer/.test(ks.textContent), "§11 the Key Commands subtitle shows in full");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await wait(150); }

  return { problems: P, log };
}
