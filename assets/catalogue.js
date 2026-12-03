// The home page reads each collection's samples.json (published by its own site) to fill the numbers, the covers of
// the hero, the sample library and the two collection cards. Without it the page stays as written: the numbers and
// covers of its last edit, and links to the galleries instead of the library.
(() => {
  const COLLECTIONS = [
    { id: "pad", base: "pad-samples/", name: "Power Automate Desktop", tool: "PAD" },
    { id: "cs", base: "copilot-studio-samples/", name: "Copilot Studio", tool: "Copilot Studio" },
  ];
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = t => String(t ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const day = d => d ? new Date(d + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const pageOf = s => s.col.base + String(s.page || "").replace(/(^|\/)README\.md$/, "$1").replace(/\.md$/, "/");
  const newest = (a, b) => (b.released || "").localeCompare(a.released || "") || a.title.localeCompare(b.title);

  async function load(col) {
    try {
      const r = await fetch(col.base + "samples.json", { cache: "no-store" });
      if (!r.ok) return [];
      return ((await r.json()).samples || []).map(s => ({ ...s, col }));
    } catch (e) { return []; }
  }

  function metrics(all) {
    const runs = all.flatMap(s => s.tested || []);
    const passed = runs.filter(t => t.result === "pass").length;
    const quick = all.map(s => s.quick_try_minutes).filter(n => typeof n === "number" && n > 0);
    const set = (key, text) => { const el = $(`[data-metric="${key}"]`); if (el) el.textContent = text; };
    set("samples", String(all.length));
    if (runs.length) set("runs", `${passed} / ${runs.length}`);
    set("techniques", String(new Set(all.flatMap(s => s.techniques || [])).size));
    if (quick.length) set("quick", `${Math.min(...quick)} min`);
  }

  function stage(all) {
    const covers = all.filter(s => s.cover).sort(newest).slice(0, 3);
    if (covers.length < 3) return;
    ["s-main", "s-back1", "s-back2"].forEach((cls, i) => {
      const a = $(`#stage .${cls}`), s = covers[i];
      a.href = pageOf(s);
      $("img", a).src = s.col.base + s.cover;
    });
  }

  function collections(all) {
    document.querySelectorAll(".col[data-catalogue]").forEach(card => {
      const mine = all.filter(s => s.col.base === card.dataset.catalogue).sort(newest);
      if (!mine.length) return;
      const chip = (key, text) => { const el = $(`[data-chip="${key}"]`, card); if (el) el.textContent = text; };
      chip("samples", plural(mine.length, "sample"));
      const cats = new Set(mine.map(s => s.category)).size;
      chip("categories", cats === 1 ? "1 category" : `${cats} categories`);
      chip("techniques", plural(new Set(mine.flatMap(s => s.techniques || [])).size, "technique"));
      const list = $(".latest", card);
      list.innerHTML = list.classList.contains("thumbs")
        ? mine.slice(0, 4).map(s => `<li>${s.cover ? `<a class="t" href="${esc(pageOf(s))}" tabindex="-1" aria-hidden="true"><img src="${esc(s.col.base + s.cover)}" alt="" loading="lazy" decoding="async" width="1200" height="800"></a>` : ""}` +
            `<div><a href="${esc(pageOf(s))}">${esc(s.title)}</a><span>${esc(s.category)} · v${esc(s.version)}</span></div></li>`).join("")
        : mine.slice(0, 3).map(s => `<li><a href="${esc(pageOf(s))}">${esc(s.title)}</a> <span>v${esc(s.version)}</span></li>`).join("");
    });
  }

  function card(s) {
    const pic = s.cover || s.image;
    const runs = (s.tested || []).filter(t => t.result === "pass");
    const last = runs.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];
    const tested = last ? `Tested${last.pad ? " on " + s.col.tool + " " + esc(last.pad) : ""}` : "";
    const el = document.createElement("article");
    el.className = "s-card-item";
    el.dataset.col = s.col.id;
    el.dataset.text = [s.title, s.summary, s.category, s.kind, s.col.name, ...(s.techniques || []), ...(s.requires || [])]
      .join(" ").replace(/-/g, " ").toLowerCase();
    el.innerHTML =
      (pic ? `<div class="s-thumb${s.cover ? "" : " shot"}"><img src="${esc(s.col.base + pic)}" alt="" loading="lazy" decoding="async" width="1200" height="800"></div>` : "") +
      `<div class="s-body"><p class="s-meta">${esc(s.col.name)} · ${esc(s.category)}</p>` +
      `<h3><a href="${esc(pageOf(s))}">${esc(s.title)}</a></h3><p class="sum">${esc(s.summary)}</p>` +
      `<ul class="s-tags">${tested ? `<li class="ok">${tested}</li>` : ""}<li>v${esc(s.version)}</li>` +
      (s.released ? `<li><time datetime="${esc(s.released)}">${day(s.released)}</time></li>` : "") + `</ul></div>`;
    return el;
  }

  function library(all) {
    const grid = $("#grid"), search = $("#search"), empty = $("#empty"), count = $("#count"), filters = $("#filters");
    all.slice().sort(newest).forEach(s => grid.append(card(s)));
    const used = COLLECTIONS.filter(c => all.some(s => s.col === c));
    let col = "";
    if (used.length > 1) {
      const button = (id, label, n) => `<button type="button" class="filter" data-col="${id}" aria-pressed="${id === col}">${esc(label)}<span class="n">${n}</span></button>`;
      filters.innerHTML = button("", "All", all.length) + used.map(c => button(c.id, c.name, all.filter(s => s.col === c).length)).join("");
      filters.addEventListener("click", e => {
        const b = e.target.closest(".filter"); if (!b) return;
        col = b.dataset.col;
        filters.querySelectorAll(".filter").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
        apply();
      });
    } else filters.hidden = true;
    const apply = () => {
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
      let shown = 0;
      grid.querySelectorAll(".s-card-item").forEach(el => {
        const ok = (!col || el.dataset.col === col) && words.every(w => el.dataset.text.includes(w));
        el.hidden = !ok; shown += ok;
      });
      empty.hidden = shown > 0;
      count.textContent = plural(shown, "sample");
    };
    search.addEventListener("input", apply);
    $("#clear").addEventListener("click", () => { search.value = ""; apply(); search.focus(); });
    apply();
    $("#fallback").hidden = true;
    $("#library").hidden = false;
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const all = (await Promise.all(COLLECTIONS.map(load))).flat();
    if (!all.length) return;
    metrics(all);
    stage(all);
    collections(all);
    library(all);
  });
})();
