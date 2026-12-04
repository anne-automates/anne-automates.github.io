// Lab HyperAutomatisation, the home page: reads each collection's samples.json (published by its own site) and the technique labels of its
// repository, then fills the readout, the filters, the experiments (cards or log) and the reader. Without it the page
// stays as written, with links to the galleries.
(() => {
  const FORM = "https://github.com/anne-automates/anne-automates.github.io/issues/new?template=submit-a-challenge.yml";
  const BENCHES = {
    pad: { base: "pad-samples/", repo: "pad-samples", code: "pad", name: "Power Automate Desktop", tool: "PAD" },
    cs: { base: "copilot-studio-samples/", repo: "copilot-studio-samples", code: "copilot-studio", name: "Copilot Studio", tool: "Copilot Studio" },
    uipath: { name: "UiPath", open: true },
    n8n: { name: "n8n", open: true },
  };
  const KIND = { flow: "End-to-end flow", component: "Reusable component", template: "Template", agent: "Agent", workflow: "Workflow" };
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = t => String(t ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const techLabels = {};
  const techName = id => techLabels[id] || id.replace(/-/g, " ").replace(/^./, c => c.toUpperCase());

  // ---------- data
  async function loadBench(key) {
    const b = BENCHES[key];
    try {
      const r = await fetch(b.base + "samples.json", { cache: "no-store" });
      if (!r.ok) return [];
      return ((await r.json()).samples || []).map(s => ({ ...s, bench: key }));
    } catch (e) { return []; }
  }
  async function loadTechniques(key) {   // "id:\n  label: Text" from the repository's techniques.yml
    try {
      const ctl = new AbortController(); setTimeout(() => ctl.abort(), 2500);
      const r = await fetch(`https://raw.githubusercontent.com/anne-automates/${BENCHES[key].repo}/main/techniques.yml`, { signal: ctl.signal });
      if (!r.ok) return;
      let id = null;
      for (const line of (await r.text()).split(/\r?\n/)) {
        const m = line.match(/^([a-z0-9][a-z0-9-]*):\s*$/); if (m) { id = m[1]; continue; }
        const l = line.match(/^\s+label:\s*(.+?)\s*$/); if (l && id) techLabels[id] = l[1].replace(/^["']|["']$/g, "");
      }
    } catch (e) { /* the ids stay readable */ }
  }
  const pageOf = s => BENCHES[s.bench].base + String(s.page || "").replace(/(^|\/)README\.md$/, "$1").replace(/\.md$/, "/");
  const folderOf = s => BENCHES[s.bench].base + `samples/${s.id}/`;
  const zipOf = s => `https://github.com/anne-automates/${BENCHES[s.bench].repo}/releases/download/${s.id}-v${s.version}/${s.id}-v${s.version}.zip`;
  const runsOf = s => { const t = s.tested || []; return { pass: t.filter(x => x.result === "pass").length, all: t.length }; };
  const lastRun = s => (s.tested || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];
  const slugOf = s => `${BENCHES[s.bench].code}/${s.id}`;

  // ---------- state
  const state = { bench: "", cat: "", tech: "", q: "", sort: "new", view: localStorage.getItem("anne-view") || "cards" };
  let all = [];

  function matches(s) {
    if (state.bench && s.bench !== state.bench) return false;
    if (state.cat && s.category !== state.cat) return false;
    if (state.tech && !(s.techniques || []).includes(state.tech)) return false;
    const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    return words.every(w => s._text.includes(w));
  }
  function sorted(list) {
    const by = {
      new: (a, b) => (b.released || "").localeCompare(a.released || "") || a.title.localeCompare(b.title),
      quick: (a, b) => (a.quick_try_minutes ?? a.setup_minutes ?? 999) - (b.quick_try_minutes ?? b.setup_minutes ?? 999) || a.title.localeCompare(b.title),
      az: (a, b) => a.title.localeCompare(b.title),
    };
    return list.slice().sort(by[state.sort]);
  }

  // ---------- readout and filters
  function readout() {
    const set = (k, v) => { const el = $(`[data-metric="${k}"]`); if (el) el.textContent = v; };
    const runs = all.flatMap(s => s.tested || []);
    set("experiments", String(all.length));
    set("runs", `${runs.filter(t => t.result === "pass").length}/${runs.length}`);
    set("techniques", String(new Set(all.flatMap(s => s.techniques || [])).size));
    const quick = all.map(s => s.quick_try_minutes).filter(n => typeof n === "number" && n > 0);
    if (quick.length) set("quick", `${Math.min(...quick)} min`);
    const last = runs.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];
    if (last) set("last", `${last.date}${last.pad ? " · PAD " + last.pad : ""}`);
  }
  function filters() {
    $$("[data-count]").forEach(el => { const k = el.dataset.count; el.textContent = k === "all" ? all.length : all.filter(s => s.bench === k).length; });
    const count = (key, list) => list.reduce((m, v) => (m[v] = (m[v] || 0) + 1, m), {});
    const cats = count("cat", all.map(s => s.category));
    $("#cat-list").innerHTML = Object.keys(cats).sort((a, b) => a.localeCompare(b)).map(c =>
      `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="false">${esc(c)} <span class="n">${cats[c]}</span></button>`).join("");
    const techs = count("tech", all.flatMap(s => s.techniques || []));
    const order = Object.keys(techs).sort((a, b) => techs[b] - techs[a] || techName(a).localeCompare(techName(b)));
    $("#tech-list").innerHTML = order.map((t, i) =>
      `<button type="button" class="chip${i >= 8 ? " more" : ""}" data-tech="${esc(t)}" aria-pressed="false"${i >= 8 ? " hidden" : ""}>${esc(techName(t))} <span class="n">${techs[t]}</span></button>`).join("") +
      (order.length > 8 ? `<button type="button" class="reset" id="tech-more">${order.length - 8} more</button>` : "");
    const more = $("#tech-more");
    if (more) more.addEventListener("click", () => { $$("#tech-list .more").forEach(b => b.hidden = false); more.remove(); });
  }
  function syncPressed() {
    $$(".bench").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.bench === state.bench)));
    $$("#cat-list .chip").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.cat === state.cat)));
    $$("#tech-list .chip").forEach(b => { b.setAttribute("aria-pressed", String(b.dataset.tech === state.tech)); if (b.dataset.tech === state.tech) b.hidden = false; });
    $$(".views button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === state.view)));
    $("#reset").hidden = !(state.bench || state.cat || state.tech || state.q);
  }

  // ---------- experiments
  function card(s) {
    const r = runsOf(s), pic = s.cover || s.image, b = BENCHES[s.bench];
    const quick = s.quick_try_minutes ? `<span>quick try <b>${s.quick_try_minutes} min</b></span>` : "";
    return `<article class="exp" data-slug="${esc(s.bench + "/" + s.id)}">` +
      (pic ? `<div class="exp-pic${s.cover ? "" : " shot"}"><img src="${esc(b.base + pic)}" alt="" loading="lazy" decoding="async" width="1200" height="800"></div>` : `<div class="exp-pic"></div>`) +
      `<div class="exp-body"><div class="exp-top"><span class="slug" title="${esc(slugOf(s))}">${esc(slugOf(s))}</span></div>` +
      `<h3><a href="${esc(pageOf(s))}" data-open>${esc(s.title)}</a></h3><p class="sum">${esc(s.summary)}</p>` +
      `<p class="facts">${r.all ? `<span class="pass" title="Recorded runs passed">PASS ${r.pass}/${r.all}</span>` : ""}${quick}<span>setup <b>${esc(s.setup_minutes ?? "?")} min</b></span><span>${esc(s.category)}</span><span>v${esc(s.version)}</span><span>${esc(s.released || "")}</span></p>` +
      `</div><div class="ways"><button type="button" data-open>Read</button><a href="${esc(pageOf(s))}">Write-up</a><a href="${esc(folderOf(s))}SETUP/">Setup</a><a href="${esc(zipOf(s))}">Download .zip</a></div></article>`;
  }
  function row(s) {
    const r = runsOf(s), b = BENCHES[s.bench];
    return `<tr data-slug="${esc(s.bench + "/" + s.id)}"><td><a class="t" href="${esc(pageOf(s))}" data-open>${esc(s.title)}</a><span class="s">${esc(slugOf(s))}</span></td>` +
      `<td>${esc(b.tool)}</td><td>${esc(s.category)}</td><td class="mono">${r.pass}/${r.all}</td><td class="mono">${s.quick_try_minutes ? s.quick_try_minutes + " min" : "-"}</td>` +
      `<td class="mono">v${esc(s.version)}</td><td class="mono">${esc(s.released || "")}</td></tr>`;
  }
  function render() {
    const list = sorted(all.filter(matches));
    $("#cards").innerHTML = list.map(card).join("");
    $("#log-body").innerHTML = list.map(row).join("");
    $("#cards").hidden = state.view !== "cards" || !list.length;
    $("#log").hidden = state.view !== "log" || !list.length;
    $("#count").textContent = plural(list.length, "experiment") + (list.length !== all.length ? ` of ${all.length}` : "");
    const empty = $("#empty"), b = BENCHES[state.bench];
    empty.hidden = list.length > 0;
    if (!list.length) {
      const benchEmpty = state.bench && !all.some(s => s.bench === state.bench);
      $("#empty-title").textContent = benchEmpty ? `No experiment on the ${b.name} bench yet.` : "No experiment matches.";
      $("#empty-text").textContent = benchEmpty ? (b.open ? "The bench is open: the first experiment can come from your challenge." : "The bench is in preparation: its first experiments are coming.") : "Clear the search or the filters.";
      $("#empty-cta").hidden = !benchEmpty;
    }
    syncPressed();
  }

  // ---------- reader
  const reader = $("#reader");
  function openReader(key, push = true) {
    const s = all.find(x => x.bench + "/" + x.id === key);
    if (!s) return false;
    const b = BENCHES[s.bench], r = runsOf(s), pic = s.cover || s.image;
    $("#r-slug").textContent = slugOf(s);
    const cover = $("#r-cover");
    cover.hidden = !pic; cover.className = "r-cover" + (s.cover ? "" : " shot");
    if (pic) $("img", cover).src = b.base + pic;
    $("#r-meta").innerHTML = `${r.all ? `<span class="pass">PASS ${r.pass}/${r.all}</span>` : ""}<span>${esc(b.name)}</span><span>${esc(s.category)}</span><span>v${esc(s.version)} · ${esc(s.released || "")}</span>`;
    $("#r-title").textContent = s.title;
    $("#r-summary").textContent = s.summary;
    $("#r-actions").innerHTML = `<a class="btn" href="${esc(pageOf(s))}">Open the write-up</a><a class="ghost" href="${esc(folderOf(s))}SETUP/">Step-by-step setup</a>` +
      `<a class="ghost" href="${esc(zipOf(s))}">Download .zip</a><a class="ghost" href="${esc(folderOf(s))}CHANGELOG/">Changelog</a>`;
    const spec = (k, v) => v === undefined || v === null || v === "" ? "" : `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`;
    $("#r-specs").innerHTML = spec("Quick try", s.quick_try_minutes ? `${s.quick_try_minutes} min` : "-") + spec("Setup", s.setup_minutes ? `${s.setup_minutes} min` : "") +
      spec("Level", s.level) + spec("Kind", KIND[s.kind] || s.kind) + spec("Subflows", s.subflows) +
      spec("Inputs · outputs", s.inputs !== undefined ? `${s.inputs} · ${s.outputs}` : "") + spec("UI elements", s.ui_elements) +
      spec("Needs", (s.requires || []).length ? s.requires.join(", ") : "Nothing else");
    $("#r-tech").innerHTML = (s.techniques || []).map(t => `<span class="chip">${esc(techName(t))}</span>`).join("") || "<span class=\"chip\">-</span>";
    $("#r-runs").innerHTML = (s.tested || []).slice().sort((a, b2) => (b2.date || "").localeCompare(a.date || "")).map(t =>
      `<tr><td class="mono">${esc(t.date)}</td><td>${esc(t.path)}</td><td class="mono">${t.pad ? "PAD " + esc(t.pad) : esc(b.tool)}</td><td>${t.result === "pass" ? '<span class="pass">PASS</span>' : esc(t.result)}</td></tr>`).join("");
    $(".r-body", reader).scrollTop = 0;
    if (!reader.open) reader.showModal();
    if (push) history.replaceState(null, "", `#/${key}`);
    return true;
  }
  reader.addEventListener("close", () => { if (location.hash.startsWith("#/")) history.replaceState(null, "", location.pathname + location.search); });
  $("#r-close").addEventListener("click", () => reader.close());
  reader.addEventListener("click", e => { if (e.target === reader) reader.close(); });   // a click on the backdrop

  // ---------- events
  function wire() {
    $("#bench-list").addEventListener("click", e => { const b = e.target.closest(".bench"); if (!b) return; state.bench = b.dataset.bench; render(); });
    $("#cat-list").addEventListener("click", e => { const b = e.target.closest(".chip"); if (!b) return; state.cat = state.cat === b.dataset.cat ? "" : b.dataset.cat; render(); });
    $("#tech-list").addEventListener("click", e => { const b = e.target.closest(".chip"); if (!b) return; state.tech = state.tech === b.dataset.tech ? "" : b.dataset.tech; render(); });
    $("#reset").addEventListener("click", () => { Object.assign(state, { bench: "", cat: "", tech: "", q: "" }); $("#search").value = ""; render(); });
    $("#sort").addEventListener("change", e => { state.sort = e.target.value; render(); });
    $$(".views button").forEach(b => b.addEventListener("click", () => { state.view = b.dataset.view; localStorage.setItem("anne-view", state.view); render(); }));
    const search = $("#search");
    search.addEventListener("input", () => {
      state.q = search.value;
      render();
      if (state.q && window.scrollY < $("#experiments").offsetTop - 120) $("#experiments").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    document.addEventListener("keydown", e => {
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !reader.open) { e.preventDefault(); search.focus(); }
    });
    const open = e => {
      const t = e.target.closest("[data-open]"), host = e.target.closest("[data-slug]");
      if (!host || e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return;
      if (!t && !(host.tagName === "TR" && !e.target.closest("a"))) return;
      if (openReader(host.dataset.slug)) e.preventDefault();
    };
    $("#cards").addEventListener("click", open);
    $("#log-body").addEventListener("click", open);
    window.addEventListener("hashchange", () => { const m = location.hash.match(/^#\/(.+)$/); if (m) openReader(decodeURIComponent(m[1]), false); });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const [lists] = await Promise.all([Promise.all(["pad", "cs"].map(loadBench)), loadTechniques("pad"), loadTechniques("cs")]);
    all = lists.flat().map(s => ({ ...s, _text: [s.id, s.title, s.summary, s.category, s.kind, BENCHES[s.bench].name, ...(s.requires || []),
      ...(s.techniques || []).flatMap(t => [t, techName(t)])].join(" ").replace(/-/g, " ").toLowerCase() }));
    if (!all.length) return;
    $("#sort").value = state.sort;
    readout(); filters(); wire(); render();
    $("#fallback").hidden = true;
    const m = location.hash.match(/^#\/(.+)$/);
    if (m) openReader(decodeURIComponent(m[1]), false);
  });
})();
