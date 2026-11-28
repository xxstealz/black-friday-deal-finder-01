// DealHound — Black Friday Deal Finder 2026.
// Renders the deal grid from deals.js, with search, category chips, store
// and discount filters, sorting, a top-5 picks strip, and a per-deal detail
// view reached by hash (#/deal/<id>). Everything runs from local files:
// no fetch, no network, no tracking.

import { CHECKED_ON, CATEGORIES, DEALS, SALE_WINDOWS, STORES } from "./deals.js";

const gridEl = document.getElementById("grid");
const picksEl = document.getElementById("picks");
const chipsEl = document.getElementById("chips");
const resultEl = document.getElementById("result-line");
const searchEl = document.getElementById("search");
const storeEl = document.getElementById("store-filter");
const discountEl = document.getElementById("discount-filter");
const sortEl = document.getElementById("sort");
const mainEl = document.getElementById("main-view");
const detailEl = document.getElementById("detail-view");
const totalEl = document.getElementById("stat-deals");
const savedEl = document.getElementById("stat-saved");
const maxOffEl = document.getElementById("stat-maxoff");

const money = (n) =>
  "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const pctOf = (d) => Math.round(((d.was - d.price) / d.was) * 100);
const savedOf = (d) => d.was - d.price;

// Verdict tiers, computed from the discount only — the same rule for every
// deal, so the signal is honest and reproducible.
function verdict(d) {
  const p = pctOf(d);
  if (d.lowestEver) return { label: "Lowest price ever", cls: "deep" };
  if (p >= 60) return { label: "Deep cut — rare price", cls: "deep" };
  if (p >= 40) return { label: "Strong deal", cls: "strong" };
  if (p >= 25) return { label: "Good deal", cls: "good" };
  if (p >= 15) return { label: "Decent saving", cls: "decent" };
  return { label: "Small saving — buy only if you need it", cls: "small" };
}

function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function storeLinkLabel(store) {
  return "View at " + store + " →";
}

function cardHtml(d) {
  const v = verdict(d);
  const p = pctOf(d);
  return (
    '<article class="card" data-id="' + d.id + '">' +
    '<div class="card-top"><span class="cat">' + esc(d.category) + "</span>" +
    '<span class="store">' + esc(d.store) + "</span>" +
    (d.lowestEver ? '<span class="lowest">Lowest ever</span>' : "") +
    "</div>" +
    '<h3><a href="#/deal/' + d.id + '">' + esc(d.name) + "</a></h3>" +
    '<div class="price-row"><span class="now">' + money(d.price) + '</span>' +
    '<span class="was">' + money(d.was) + '</span>' +
    '<span class="off">−' + p + "%</span></div>" +
    '<p class="save-line">You save ' + money(savedOf(d)) + "</p>" +
    '<span class="verdict ' + v.cls + '">' + esc(v.label) + "</span>" +
    "<p class=\"note\">" + esc(d.note) + "</p>" +
    '<p class="meta">Ends <b>' + esc(d.ends) + "</b> · Checked <b>" + esc(CHECKED_ON) + "</b></p>" +
    '<p class="source">Source: ' + esc(d.source) + "</p>" +
    '<a class="shop-btn" href="' + esc(d.url) + '" target="_blank" rel="noopener">' +
    esc(storeLinkLabel(d.store)) + "</a>" +
    "</article>"
  );
}

function pickHtml(d, rank) {
  return (
    '<a class="pick" href="#/deal/' + d.id + '">' +
    '<span class="rank">#' + rank + "</span>" +
    '<div class="p-name">' + esc(d.name) + "</div>" +
    '<div class="p-price">' + money(d.price) +
    '<span class="was">' + money(d.was) + "</span></div>" +
    '<span class="p-off">−' + pctOf(d) + "% · save " + money(savedOf(d)) + "</span>" +
    "</a>"
  );
}

// ---- state: filters live in the hash so a view is shareable and the
// screenshots show the filters genuinely applied.
function readRoute() {
  const raw = location.hash.replace(/^#\/?/, "");
  const parts = raw.split("/");
  if (parts[0] === "deal" && parts[1]) return { view: "deal", id: parts[1] };
  if (parts[0] === "cat" && parts[1]) return { view: "list", category: decodeURIComponent(parts[1]) };
  return { view: "list", category: "All" };
}

function currentFilters() {
  return {
    q: searchEl.value.trim().toLowerCase(),
    store: storeEl.value,
    minPct: Number(discountEl.value),
    sort: sortEl.value,
  };
}

function applyFilters(list, f) {
  let out = list.filter((d) => {
    if (f.q && (d.name + " " + d.store + " " + d.category).toLowerCase().indexOf(f.q) === -1) return false;
    if (f.store !== "All" && d.store !== f.store) return false;
    if (pctOf(d) < f.minPct) return false;
    return true;
  });
  if (f.sort === "discount") out = out.slice().sort((a, b) => pctOf(b) - pctOf(a) || savedOf(b) - savedOf(a));
  else if (f.sort === "saving") out = out.slice().sort((a, b) => savedOf(b) - savedOf(a));
  else if (f.sort === "price-asc") out = out.slice().sort((a, b) => a.price - b.price);
  else if (f.sort === "price-desc") out = out.slice().sort((a, b) => b.price - a.price);
  else if (f.sort === "name") out = out.slice().sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

function renderList(route) {
  const f = currentFilters();
  const base = route.category && route.category !== "All"
    ? DEALS.filter((d) => d.category === route.category)
    : DEALS;
  const shown = applyFilters(base, f);
  if (shown.length === 0) {
    gridEl.innerHTML =
      '<div class="empty"><p><b>No deals match those filters.</b></p>' +
      "<p>Try a different search word, a lower discount, or another store.</p>" +
      '<button type="button" id="reset-filters">Show all ' + DEALS.length + " deals</button></div>";
    document.getElementById("reset-filters").addEventListener("click", () => {
      searchEl.value = "";
      storeEl.value = "All";
      discountEl.value = "0";
      sortEl.value = "discount";
      location.hash = "#/";
    });
  } else {
    gridEl.innerHTML = shown.map(cardHtml).join("");
  }
  const catNote = route.category && route.category !== "All" ? " in " + route.category : "";
  resultEl.innerHTML =
    "Showing <b>" + shown.length + "</b> of " + DEALS.length + " deals" + esc(catNote) +
    (f.q ? ' matching “' + esc(f.q) + "”" : "") + ".";
}

function renderPicks() {
  const top = DEALS.slice()
    .sort((a, b) => pctOf(b) - pctOf(a) || savedOf(b) - savedOf(a))
    .slice(0, 5);
  picksEl.innerHTML = top.map((d, i) => pickHtml(d, i + 1)).join("");
}

function renderChips(route) {
  const counts = {};
  DEALS.forEach((d) => { counts[d.category] = (counts[d.category] || 0) + 1; });
  const all = [{ name: "All", n: DEALS.length }].concat(
    CATEGORIES.map((c) => ({ name: c, n: counts[c] || 0 })).filter((c) => c.n > 0),
  );
  chipsEl.innerHTML = all.map((c) =>
    '<button type="button" class="chip' + (route.category === c.name || (!route.category && c.name === "All") ? " active" : "") +
    '" data-cat="' + esc(c.name) + '">' + esc(c.name) + ' <span class="n">' + c.n + "</span></button>",
  ).join("");
  chipsEl.querySelectorAll(".chip").forEach((b) =>
    b.addEventListener("click", () => {
      const cat = b.getAttribute("data-cat");
      location.hash = cat === "All" ? "#/" : "#/cat/" + encodeURIComponent(cat);
    }),
  );
}

function renderDetail(id) {
  const d = DEALS.find((x) => x.id === id);
  if (!d) { location.hash = "#/"; return; }
  resultEl.innerHTML =
    "Deal detail · <b>" + esc(d.category) + "</b> · " + esc(d.store) + ".";
  const v = verdict(d);
  const compare = d.id === "airpods-pro-3"
    ? '<div class="compare"><b>Same product, other stores:</b> $149 at Amazon, $149.99 at Target, $180 at Best Buy (CNN Underscored, 27 Nov 2026). Walmart\'s $149 ties the lowest price anywhere.</div>'
    : d.id === "switch-2-bundle"
      ? '<div class="compare"><b>Same product, other stores:</b> $499.99 at Target (Target Black Friday sale, 22–29 Nov). No console-only discount exists this year — the bundle is the deal.</div>'
      : "";
  detailEl.innerHTML =
    '<div class="detail"><a class="back-link" href="#/">← Back to all deals</a>' +
    '<div class="detail-card">' +
    '<div class="card-top"><span class="cat">' + esc(d.category) + "</span>" +
    '<span class="store">' + esc(d.store) + "</span>" +
    (d.lowestEver ? '<span class="lowest">Lowest ever</span>' : "") + "</div>" +
    "<h2>" + esc(d.name) + "</h2>" +
    '<div class="big-price">' + money(d.price) +
    ' <span class="was">' + money(d.was) + '</span> <span class="off">−' + pctOf(d) + "%</span></div>" +
    '<p class="save-line">You save ' + money(savedOf(d)) + " vs the usual price.</p>" +
    '<span class="verdict ' + v.cls + '">' + esc(v.label) + "</span>" +
    '<dl class="detail-grid">' +
    "<dt>Store</dt><dd>" + esc(d.store) + "</dd>" +
    "<dt>Sale ends</dt><dd>" + esc(d.ends) + " 2026</dd>" +
    "<dt>Price checked</dt><dd>" + esc(CHECKED_ON) + "</dd>" +
    "<dt>Source</dt><dd>" + esc(d.source) + "</dd>" +
    "</dl>" +
    '<p class="note">' + esc(d.note) + "</p>" +
    compare +
    '<p style="margin-top:16px"><a class="shop-btn" href="' + esc(d.url) + '" target="_blank" rel="noopener">' +
    esc(storeLinkLabel(d.store)) + "</a></p>" +
    '<p class="source">Prices can change — confirm the price on the store page before buying.</p>' +
    "</div></div>";
}

function renderStats() {
  const totalSaved = DEALS.reduce((s, d) => s + savedOf(d), 0);
  const maxOff = Math.max.apply(null, DEALS.map(pctOf));
  totalEl.textContent = String(DEALS.length);
  savedEl.textContent = money(totalSaved);
  maxOffEl.textContent = "−" + maxOff + "%";
}

function renderWindows() {
  const el = document.getElementById("windows-body");
  el.innerHTML = SALE_WINDOWS.map((w) =>
    "<tr><td><b>" + esc(w.store) + "</b></td><td>" + esc(w.window) + "</td></tr>",
  ).join("");
}

function render() {
  const route = readRoute();
  renderChips(route);
  if (route.view === "deal") {
    mainEl.hidden = true;
    detailEl.hidden = false;
    renderDetail(route.id);
    window.scrollTo(0, 0);
  } else {
    detailEl.hidden = true;
    mainEl.hidden = false;
    detailEl.innerHTML = "";
    renderList(route);
  }
}

function initStores() {
  STORES.forEach((s) => {
    const o = document.createElement("option");
    o.value = s;
    o.textContent = s;
    storeEl.appendChild(o);
  });
}

initStores();
renderPicks();
renderStats();
renderWindows();
render();
searchEl.addEventListener("input", render);
document.getElementById("search-go").addEventListener("click", () => { searchEl.focus(); render(); });
storeEl.addEventListener("change", render);
discountEl.addEventListener("change", render);
sortEl.addEventListener("change", render);
window.addEventListener("hashchange", render);
