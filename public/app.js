(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ksh = n => "Ksh " + Number(n || 0).toLocaleString("en-KE");
const app = $("#app");
const store = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { sessionStorage.removeItem(k); } catch {} }
};
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const todayIso = () => iso(new Date());
const addDays = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
const dayName = s => s === todayIso() ? "Today" : s === addDays(todayIso(), 1) ? "Tomorrow" : new Date(s + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short" });
const longDate = s => new Date(s + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
const mins = t => { const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(String(t || "").trim()); if (!m) return 0; let h = Number(m[1]) % 12; if ((m[3] || "").toUpperCase() === "PM") h += 12; return h * 60 + Number(m[2]); };
const ico = {
  pin: c => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2"><path d="M12 21s7-5.5 7-11a7 7 0 10-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>`,
  cal: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#e3221c" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`
};

const PHOTO = { Mombasa: "mombasa", Nairobi: "nairobi", Kampala: "kampala", Busia: "busia", Malindi: "malindi", Malaba: "malaba" };
const photo = r => "/" + (PHOTO[r.destination] || "hero") + ".jpg";
const logoImg = h => `<img src="/logo.png" alt="Mash Poa" style="height:${h}px;width:auto;display:block">`;
let cfg = null;
async function routes() {
  if (!cfg) {
    let cached = null; try { cached = JSON.parse(localStorage.getItem("mp_cfg")); } catch {}
    const load = async () => { const r = await fetch("/api/booking-config?light=1"); const d = await r.json(); try { localStorage.setItem("mp_cfg", JSON.stringify(d)); } catch {} return d; };
    if (cached && cached.routes) { cfg = cached; load().then(d => { cfg = d; }).catch(() => {}); } else { cfg = await load(); }
  }
  return (cfg.routes || []).filter(r => r.active !== false);
}

/* ---------- router ---------- */
function go(url, replace) { history[replace ? "replaceState" : "pushState"]({}, "", url); render(); window.scrollTo(0, 0); }
document.addEventListener("click", e => { const a = e.target.closest("a[data-link]"); if (a) { e.preventDefault(); $("#menu").hidden = true; go(a.getAttribute("href")); } });
window.addEventListener("popstate", render);
$("#menu-btn").onclick = () => { const m = $("#menu"); m.hidden = !m.hidden; };
document.addEventListener("click", e => { if (!e.target.closest("#menu,#menu-btn")) $("#menu").hidden = true; });
$("#year").textContent = new Date().getFullYear();
function render() {
  closeSheet();
  const p = location.pathname;
  if (p.startsWith("/booking/")) return viewResults();
  if (p === "/checkout") return viewCheckout();
  return viewHome();
}

/* ---------- home ---------- */
function featured(rs) {
  const wanted = [["Nairobi", "Mombasa"], ["Mombasa", "Nairobi"], ["Nairobi", "Kampala"], ["Mombasa", "Busia"], ["Nairobi", "Malindi"], ["Mombasa", "Malaba"], ["Nairobi", "Busia"], ["Nairobi", "Malaba"]];
  const out = [];
  wanted.forEach(([a, b]) => { const r = rs.find(x => x.origin === a && x.destination === b); if (r) out.push(r); });
  rs.forEach(r => { if (out.length < 6 && !out.includes(r)) out.push(r); });
  return out.slice(0, 6);
}
async function viewHome() {
  document.title = "Mash Poa – Official Online Bus Booking Website";
  const rs = await routes();
  const saved = store.get("mp_search") || {};
  const origins = [...new Set(rs.map(r => r.origin))].sort();
  const opt = (list, v) => list.map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("");
  const feats = featured(rs);
  app.innerHTML = `
  <section class="hero" style="--hero:url(/hero.jpg)"><div class="wrap">
    <p class="hero-kicker">Official Mash Poa booking website</p>
    <h1>Mash Poa – Official Online Bus Booking Website</h1>
    <p>Search routes, choose your seat and pay securely online.</p>
  </div></section>
  <div class="wrap"><form class="search" id="search">
    <div class="tabs"><button type="button" class="tab on" data-trip="one">One way</button><button type="button" class="tab" data-trip="round">Round trip</button></div>
    <div class="fld"><label>FROM</label><div class="ctl">${ico.pin("#e3221c")}<input id="from" type="text" placeholder="Enter departure city" autocomplete="off" autocapitalize="words" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="from-list"></div><ul class="sugg" id="from-list" role="listbox" hidden></ul></div>
    <div class="swap-row"><button type="button" class="swap" id="swap" aria-label="Swap">⇄</button></div>
    <div class="fld"><label>TO</label><div class="ctl">${ico.pin("#e3221c")}<input id="to" type="text" placeholder="Enter Destination city" autocomplete="off" autocapitalize="words" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="to-list"></div><ul class="sugg" id="to-list" role="listbox" hidden></ul></div>
    <div class="fld"><label class="travel-date-label">TRAVEL DATE</label><div class="ctl">${ico.cal}<input id="date" type="date" required></div></div>
    <div class="fld" id="retfld" hidden><label>Return</label><div class="ctl">${ico.cal}<input id="retdate" type="date"></div></div>
    <button class="btn block" type="submit">Search buses</button>
    <div class="feedback" id="feedback" role="status"></div>
    <div class="pay-via">You can pay via <span class="mpesa">M-PESA</span></div>
  </form></div>
  <section class="section"><div class="wrap">
    <h2>Top routes</h2><p class="sub">Explore popular routes served by Mash Poa</p>
    <div class="route-grid">${feats.map((r, i) => `<a class="route-card" data-link href="/booking/${todayIso()}?from=${encodeURIComponent(r.origin)}&to=${encodeURIComponent(r.destination)}"><div class="route-img"><img src="${photo(r)}" alt="${esc(r.destination)}" width="640" height="420" ${i < 2 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"><span class="badge">${esc(r.destination)}</span></div><div class="route-body"><h3>${esc(r.origin)} → ${esc(r.destination)}</h3><span>Search buses <b>→</b></span></div></a>`).join("")}</div>
  </div></section>
  <section class="section"><div class="wrap"><div class="features">
    <div class="feature"><i style="background:#fde4e4">🚌</i><h3>Top-tier service</h3><p>A travel experience shaped around comfort, punctuality and service on every trip.</p></div>
    <div class="feature"><i style="background:#fef3c7">🎟️</i><h3>Easy online booking</h3><p>Pick your seat, pay with M-PESA and get your ticket in live chat.</p></div>
    <div class="feature"><i style="background:#d9f7e6">🛡️</i><h3>Safety first</h3><p>Well-maintained fleets and careful operating standards throughout your journey.</p></div>
  </div></div></section>`;
  const dateEl = $("#date"); dateEl.min = todayIso(); dateEl.value = saved.date && saved.date >= todayIso() ? saved.date : todayIso();
  const fromEl = $("#from"), toEl = $("#to");
  const destsFor = from => [...new Set(rs.filter(r => !from || r.origin === from).map(r => r.destination))].sort();
  const exact = (list, v) => list.find(x => x.toLowerCase() === String(v || "").trim().toLowerCase()) || "";
  const dtowns = (cfg && cfg.destinations && cfg.destinations.towns) || [];
  const places = [...new Set(rs.flatMap(r => [r.origin, r.destination]).concat(dtowns))].sort();
  const served = (f, t) => !!f && !!t && f !== t && (rs.some(r => r.origin === f && r.destination === t) || (dtowns.includes(f) && dtowns.includes(t)));
  const titleCase = v => String(v).trim().replace(/\s+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  const resolve = v => exact(places, v);
  // Search-style autocomplete: one clean matching list, with no separate route groups.
  const dcoast = new Set(((cfg && cfg.destinations && cfg.destinations.coast) || []).map(x => x.toLowerCase()));
  const region = t => t === "Nairobi" ? "Kenya · Capital" : ["Kampala", "Mbale"].includes(t) ? "Uganda" : dcoast.has(t.toLowerCase()) ? "Kenya · Coast" : "Kenya";
  const combo = (input, listEl, getGroups, onPick, badge) => {
    let lastQ = null;
    const hide = () => { listEl.hidden = true; lastQ = null; input.setAttribute("aria-expanded", "false"); };
    const pick = v => { input.value = v; hide(); input.blur(); onPick && onPick(v); };
    const flat = () => getGroups("").flatMap(g => g.items);
    const show = () => {
      const q = input.value.trim().toLowerCase();
      // Match the other booking search: wait for 3 typed letters, then show one flat list.
      if (q.length < 3) { hide(); return; }
      if (!listEl.hidden && q === lastQ) return; lastQ = q;
      const matches = flat().filter(x => x.toLowerCase().includes(q))
        .sort((a, b) => (Number(b.toLowerCase().startsWith(q)) - Number(a.toLowerCase().startsWith(q))) || a.localeCompare(b))
        .slice(0, 40);
      listEl.innerHTML = matches.length
        ? `<li class="hint-li sel">Select city</li>` + matches.map(h => `<li role="option" data-v="${esc(h)}"><span class="ci">${ico.pin("#e3221c")}</span><span class="cn"><b>${esc(h)}</b><small>${esc(region(h))}</small></span>${badge && badge(h) ? `<span class="tag">${esc(badge(h))}</span>` : ""}</li>`).join("")
        : `<li class="hint-li">No matching place. Check the spelling.</li>`;
      listEl.hidden = false; input.setAttribute("aria-expanded", "true"); listEl.scrollTop = 0;
    };
    input.addEventListener("input", () => {
      const completed = exact(flat(), input.value);
      if (completed) {
        input.value = completed;
        hide();
        input.blur();
        onPick && onPick(completed);
        return;
      }
      show();
    });
    input.addEventListener("focus", show);
    input.addEventListener("click", () => { if (listEl.hidden) show(); });
    input.addEventListener("blur", () => setTimeout(() => { hide(); const m = exact(flat(), input.value); if (m) input.value = m; }, 150));
    input.addEventListener("keydown", e => { if (e.key === "Enter" && !listEl.hidden) { const f = listEl.querySelector("[data-v]"); if (f) { e.preventDefault(); pick(f.dataset.v); } } });
    // Keep focus in the input while the list is touched, and choose a town only on a real tap (a scroll swipe never fires click).
    listEl.addEventListener("mousedown", e => e.preventDefault());
    listEl.addEventListener("click", e => { const li = e.target.closest("[data-v]"); if (li) pick(li.dataset.v); });
  };
  const POPULAR = ["Nairobi", "Mombasa", "Malindi", "Kisumu", "Nakuru", "Kampala"];
  const byPopular = list => [...list].sort((a, b) => ((POPULAR.indexOf(a) + 1 || 99) - (POPULAR.indexOf(b) + 1 || 99)) || a.localeCompare(b));
  combo(fromEl, $("#from-list"), () => {
    const ours = byPopular(origins), rest = dtowns.filter(t => !origins.includes(t)).sort();
    return [{ title: "Our routes", items: ours }, { title: "More destinations", items: rest }];
  });
  const toGroups = () => {
    const f = exact(places, fromEl.value);
    const direct = f ? destsFor(f) : [];
    const routeTowns = [...new Set(rs.flatMap(r => [r.origin, r.destination]))].filter(p => p !== f && !direct.includes(p));
    const rest = dtowns.filter(p => p !== f && !direct.includes(p) && !routeTowns.includes(p)).sort();
    const groups = [];
    if (direct.length) groups.push({ title: "Routes from " + f, items: byPopular(direct) });
    groups.push({ title: direct.length ? "Other routes" : "Our routes", items: byPopular(routeTowns) });
    groups.push({ title: "More destinations", items: rest });
    return groups;
  };
  combo(toEl, $("#to-list"), toGroups, null, h => { const f = exact(places, fromEl.value); return f && !served(f, h) ? "Chat to book" : ""; });
  fromEl.value = saved.from || ""; toEl.value = saved.to || "";
  $("#swap").onclick = () => {
    const a = fromEl.value; fromEl.value = toEl.value; toEl.value = a;
  };
  let round = !!saved.round;
  const retEl = $("#retdate");
  const syncRound = () => {
    $$(".tab").forEach(x => x.classList.toggle("on", (x.dataset.trip === "round") === round));
    $("#retfld").hidden = !round; retEl.required = round; $("#feedback").textContent = "";
    retEl.min = dateEl.value; if (!retEl.value || retEl.value < dateEl.value) retEl.value = saved.ret && saved.ret >= dateEl.value ? saved.ret : addDays(dateEl.value, 1);
  };
  $$(".tab").forEach(t => t.onclick = () => { round = t.dataset.trip === "round"; syncRound(); });
  dateEl.onchange = () => { if (round) { retEl.min = dateEl.value; if (retEl.value < dateEl.value) retEl.value = dateEl.value; } };
  syncRound();
  $("#search").onsubmit = e => {
    e.preventDefault();
    const from = resolve(fromEl.value), to = resolve(toEl.value), date = dateEl.value;
    if (!from || !to) { const rawFrom = fromEl.value.trim(), rawTo = toEl.value.trim(); $("#feedback").textContent = !from ? (rawFrom.length >= 3 ? "Choose your departure city from the list." : rawFrom ? "Enter at least 3 letters for your departure city." : "Please enter your departure city.") : (rawTo.length >= 3 ? "Choose your destination city from the list." : rawTo ? "Enter at least 3 letters for your destination city." : "Please enter your destination city."); return; }
    if (from.toLowerCase() === to.toLowerCase()) { $("#feedback").textContent = "Leaving from and going to cannot be the same place."; return; }
    const ret = retEl.value;
    if (round && (!ret || ret < date)) { $("#feedback").textContent = "Choose a return date on or after your departure date."; return; }
    if (!served(from, to) || (round && !served(to, from))) {
      store.set("mp_enquiry", { from, to, date, round, ret: round ? ret : "", missing: !served(from, to) ? "outbound" : "return" });
      $("#feedback").textContent = "We don't list this trip online yet. Opening live chat so we can book it for you…";
      setTimeout(() => { location.href = "/chat.html"; }, 700);
      return;
    }
    store.del("mp_enquiry");
    fetch("/api/schedules?" + new URLSearchParams({ from, to, date })).then(r => r.json()).then(t => { try { sessionStorage.setItem("mp_s:" + from + "|" + to + "|" + date, JSON.stringify(t)); } catch {} }).catch(() => {});
    store.set("mp_search", { from, to, date, round, ret });
    store.del("mp_out");
    go(`/booking/${date}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${round ? "&return=" + ret : ""}`);
  };
  renderFooter(rs);
}
function renderFooter(rs) {
  $("#footer-routes").innerHTML = featured(rs).map(r => `<a data-link href="/booking/${todayIso()}?from=${encodeURIComponent(r.origin)}&to=${encodeURIComponent(r.destination)}">${esc(r.origin)} → ${esc(r.destination)}</a>`).join("");
}

/* ---------- results ---------- */
async function viewResults() {
  const date = location.pathname.split("/")[2] || todayIso();
  const q = new URLSearchParams(location.search), from = q.get("from") || "", to = q.get("to") || "";
  if (!from || !to) { go("/", true); return; }
  document.title = `${from} to ${to} bus tickets – Mash Poa`;
  const isRet = q.get("leg") === "return", retDate = q.get("return") || "";
  const out0 = store.get("mp_out");
  if (isRet && !out0) { go("/", true); return; }
  const minDate = isRet ? out0.trip.date : todayIso();
  const url = d => `/booking/${d}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${isRet ? "&leg=return" : ""}${retDate ? "&return=" + retDate : ""}`;
  const days = [0, 1, 2, 3].map(i => addDays(date, i));
  app.innerHTML = `
  <section class="results-head"><div class="wrap"><div><h1>${esc(from)}<em>→</em>${esc(to)}</h1><small>${isRet ? "Return bus · " : retDate ? "Outbound bus · " : ""}${esc(longDate(date))} ${esc(date.slice(0, 4))}</small></div><button class="edit-search" id="edit">← Back to search</button></div></section>
  <div class="wrap">
    <div class="datestrip"><button class="arrow" id="prev" ${date <= minDate ? "disabled" : ""}>‹</button>${days.map((d, i) => `<button class="${i === 0 ? "on" : ""}" data-d="${d}">${esc(dayName(d))}<b>${Number(d.slice(8))}</b>${new Date(d + "T12:00:00").toLocaleDateString("en-GB", { month: "short" })}</button>`).join("")}<button class="arrow" id="next">›</button></div>
    <div class="count-row"><span id="count">Searching…</span></div>
    <div class="bus-list" id="buses"></div>
  </div>`;
  $("#edit").onclick = () => go("/");
  if (isRet) $("#edit").textContent = "Change outbound";
  $("#prev").onclick = () => go(url(addDays(date, -1)));
  $("#next").onclick = () => go(url(addDays(date, 1)));
  $$("[data-d]").forEach(b => b.onclick = () => go(url(b.dataset.d)));
  const list = $("#buses");
  const note = store.get("mp_note"); store.del("mp_note");
  const noteHtml = note ? `<div class="note">${esc(note)}</div>` : "";
  const ck = "mp_s:" + from + "|" + to + "|" + date;
  const paintTrips = all => {
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const trips = all.filter(t => date !== todayIso() || mins(t.time) > nowMin).sort((a, b) => mins(a.time) - mins(b.time));
    if (!trips.length && date === todayIso() && all.length) {
      store.set("mp_note", "Today's buses have already left. Showing tomorrow's buses.");
      go(url(addDays(date, 1)), true); return;
    }
    $("#count").textContent = `${trips.length} bus${trips.length === 1 ? "" : "es"} available`;
    if (!trips.length) { list.innerHTML = noteHtml + `<div class="empty"><b>No buses for this date</b>Try another day from the date bar, or <a href="/chat.html" style="color:var(--red);font-weight:700">chat with support</a>.</div>`; return; }
    list.innerHTML = noteHtml + trips.map(t => { const f = t.tiers || { normal: t.fare_kes }; const am = (t.amenities || []).map(x => `<span class="am">${esc(x)}</span>`).join(""); return `<article class="bus">
    <div class="l t">${esc(t.time)}<small>${esc(longDate(t.date))} · ${esc(t.route.origin)}</small></div>
    <div class="mid"><b>Route: ${esc(t.route.origin)} – ${esc(t.route.destination)}</b><i></i>${esc(t.duration || "")}</div>
    <div class="t r" style="text-align:right">${esc(t.arrival || "")}<small>${esc(longDate(arrDate(t)))} · ${esc(t.route.destination)}</small></div>
    <div class="meta">${t.availableSeats ? `<span class="seats-left">${t.availableSeats} seat${t.availableSeats === 1 ? "" : "s"} left</span>` : `<span class="seats-left">Sold out</span>`}${am}</div>
    <div class="price"><div class="tiers"><div>Normal<b>${ksh(f.normal)}</b></div>${f.business ? `<div>Business<b>${ksh(f.business)}</b></div>` : ""}${f.vip ? `<div>VIP<b>${ksh(f.vip)}</b></div>` : ""}</div><button class="btn sm" data-id="${esc(t._id)}" ${t.availableSeats ? "" : "disabled"}>Select seats</button></div>
  </article>`; }).join("");
    $$("[data-id]", list).forEach(b => b.onclick = () => openPoints(trips.find(t => t._id === b.dataset.id), null, isRet ? out0.seats.length : 0));
  };
  // show something instantly: last result if we have one, otherwise placeholders
  let cached = null; try { cached = JSON.parse(sessionStorage.getItem(ck)); } catch {}
  if (cached) paintTrips(cached);
  else { $("#count").textContent = "Searching…"; list.innerHTML = noteHtml + '<div class="skel"><i></i><i></i><i></i></div>'.repeat(3); }
  try {
    const r = await fetch("/api/schedules?" + new URLSearchParams({ from, to, date }));
    const fresh = await r.json(); if (!r.ok) throw Error(fresh.error || "Could not load buses.");
    try { sessionStorage.setItem(ck, JSON.stringify(fresh)); } catch {}
    paintTrips(fresh);
  } catch (e) { if (!cached) { $("#count").textContent = ""; list.innerHTML = `<div class="empty"><b>We could not load buses</b>${esc(e.message)}</div>`; } }
}

/* ---------- bottom sheets: seats, boarding & drop-off ---------- */
let sheet = null;
function closeSheet() { if (sheet) { sheet.remove(); sheet = null; } }
function openSheet(html) {
  closeSheet();
  sheet = document.createElement("div"); sheet.className = "sheet-back";
  sheet.innerHTML = `<div class="sheet">${html}</div>`;
  sheet.addEventListener("click", e => { if (e.target === sheet) closeSheet(); });
  document.body.appendChild(sheet);
  return sheet.firstElementChild;
}
function arrDate(t) { return t.arrival && mins(t.arrival) < mins(t.time) ? addDays(t.date, 1) : t.date; }
function tierOf(n) { n = Number(n); return n >= 1 && n <= 4 ? "vip" : n >= 5 && n <= 12 ? "business" : "normal"; }
function seatsCost(trip, seats) { const f = trip.tiers || { normal: trip.fare_kes }; return seats.reduce((x, s) => x + (f[tierOf(s)] || f.normal), 0); }
function openSeats(trip, keep, need, points) {
  need = need || 0;
  const sel = new Set(keep || []);
  const cap = trip.capacity;
  const el = openSheet(`
    <div class="mp-seat-screen">
      <header class="mp-seat-head">
        <button class="mp-seat-back" id="seatback" type="button" aria-label="Back">‹</button>
        <div class="mp-seat-head-copy"><h2>Select Your Seats</h2><p>${esc(trip.route.origin)} → ${esc(trip.route.destination)}</p><small>${esc(longDate(trip.date))} · ${esc(trip.time)}${trip.arrival ? " → " + esc(trip.arrival) : ""}</small></div>
        <button class="mp-seat-close" id="seatclose" type="button" aria-label="Close">×</button>
      </header>
      <nav class="mp-seat-tabs" aria-label="Seat information">
        <button type="button" class="mp-seat-tab active" data-seat-tab="layout">Seats Layout</button>
        <button type="button" class="mp-seat-tab" data-seat-tab="details">Details</button>
        <button type="button" class="mp-seat-tab" data-seat-tab="terms">Terms</button>
      </nav>
      <div class="mp-seat-content">
        <section id="mp-seat-layout">
          <div class="mp-seat-count">Selected: <b id="cnt">0</b> / ${need || 8} seats</div>
          <div class="mp-seat-legend">
            <span><i class="normal"></i>Normal</span><span><i class="vip"></i>VIP</span><span><i class="business"></i>Business</span><span><i class="selected"></i>Selected</span><span><i class="booked"></i>Booked</span>
          </div>
          <div class="mp-bus-layout"><div class="mp-steering">🛞</div><div id="grid"></div></div>
          <p class="mp-seat-note">${trip.availableSeats} seats remaining · Tap an available seat to select or deselect it.</p>
        </section>
        <section id="mp-seat-details" class="mp-seat-info" hidden><h3>Bus Features</h3><ul><li>Comfortable passenger seating</li><li>Professional onboard service</li><li>Scheduled departure and arrival</li></ul></section>
        <section id="mp-seat-terms" class="mp-seat-info" hidden><h3>Terms & Conditions</h3><ul><li>Select only the seats you intend to book.</li><li>Booked seats cannot be selected.</li><li>Arrive at your boarding point before departure.</li></ul></section>
      </div>
      <footer class="mp-seat-foot"><div><small>TOTAL FARE</small><b id="tot">${ksh(0)}</b></div><button class="btn" id="go" type="button">Select seats to continue</button></footer>
    </div>`);
  $("#seatclose", el).onclick = closeSheet;
  $("#seatback", el).onclick = () => points ? openPoints(trip, [...sel], need, points) : closeSheet;
  $$("[data-seat-tab]", el).forEach(tab => tab.onclick = () => {
    $$("[data-seat-tab]", el).forEach(x => x.classList.toggle("active", x === tab));
    ["layout","details","terms"].forEach(name => { const panel = $("#mp-seat-" + name, el); if (panel) panel.hidden = name !== tab.dataset.seatTab; });
  });
  const total = Math.max(42, trip.layoutSeats || cap);
  const layout = [];
  for (let k = 1; k <= 3; k++) layout.push([3 * k, null, "aisle", 3 * k - 1, 3 * k - 2]);
  for (let a = 10; a + 3 <= 37; a += 4) layout.push([a + 3, a + 2, "aisle", a + 1, a]);
  for (let a = 43; a <= total; a += 4) layout.push([a + 3 <= total ? a + 3 : null, a + 2 <= total ? a + 2 : null, "aisle", a + 1 <= total ? a + 1 : null, a <= total ? a : null]);
  layout.push([42, 41, 40, 39, 38]);
  const draw = () => {
    let h = "";
    for (const row of layout) {
      h += '<div class="mp-seat-row">';
      for (const n of row) {
        if (n === "aisle") { h += '<span class="mp-seat-aisle"></span>'; continue; }
        if (n === null) { h += '<span class="mp-seat ghost"></span>'; continue; }
        const s = String(n), taken = (trip.takenSeats || []).includes(s);
        const type = tierOf(s);
        h += `<button type="button" class="mp-seat ${taken ? "booked" : sel.has(s) ? "selected" : type}" data-s="${s}" ${taken ? "disabled" : ""} aria-label="Seat ${s}${taken ? ", booked" : ""}">${s}</button>`;
      }
      h += "</div>";
    }
    $("#grid", el).innerHTML = h;
    $("#cnt", el).textContent = sel.size;
    $("#tot", el).textContent = ksh(seatsCost(trip, [...sel]));
    const go = $("#go", el);
    go.disabled = need ? sel.size !== need : !sel.size;
    go.textContent = need && sel.size !== need ? `Select ${need} seat${need > 1 ? "s" : ""} (${sel.size}/${need})` : sel.size ? `Proceed with ${sel.size} seat${sel.size > 1 ? "s" : ""}` : "Select seats to continue";
    $$("[data-s]", el).forEach(button => button.onclick = () => {
      const s = button.dataset.s;
      if (sel.has(s)) sel.delete(s);
      else if (sel.size < (need || 8)) sel.add(s);
      draw();
    });
  };
  draw();
  $("#go", el).onclick = () => {
    if (need && sel.size !== need) return;
    if (!sel.size) return;
    points ? finishTripSelection(trip, [...sel], need, points.boarding, points.drop) : openPoints(trip, [...sel], need);
  };
}
function finishTripSelection(trip, seats, need, boarding, drop) {
  const leg = { trip: { _id: trip._id, routeId: trip.route._id, origin: trip.route.origin, destination: trip.route.destination, date: trip.date, time: trip.time, arrival: trip.arrival || "", fare: trip.fare_kes, tiers: trip.tiers }, seats, boarding, drop };
  const q = new URLSearchParams(location.search);
  if (q.get("return") && q.get("leg") !== "return") {
    store.set("mp_out", leg);
    go(`/booking/${q.get("return")}?from=${encodeURIComponent(trip.route.destination)}&to=${encodeURIComponent(trip.route.origin)}&leg=return&return=${q.get("return")}`);
    return;
  }
  const out = q.get("leg") === "return" ? store.get("mp_out") : null;
  store.set("mp_trip", out ? { ...out, ret: leg } : leg);
  store.del("mp_out"); store.del("mp_pax"); store.set("mp_step", "details");
  go("/checkout");
}
function openPoints(trip, seats, need, initialPoints) {
  let boarding = initialPoints && initialPoints.boarding || "";
  let drop = initialPoints && initialPoints.drop || "";
  let activeTab = "boarding";
  const o = trip.route.origin, d = trip.route.destination;
  const pointLabel = (point, city) => {
    const name = String(point || "").trim();
    return name && name.toLowerCase() === String(city || "").trim().toLowerCase()
      ? name + " Main Office"
      : name;
  };
  const bps = trip.boardPoints && trip.boardPoints.length ? trip.boardPoints : [o + " Office", o + " Stage"];
  const dps = trip.dropPoints && trip.dropPoints.length ? trip.dropPoints : [d + " Office", d + " Stage"];
  const el = openSheet(`
    <style>
      .mp-ena-stops{margin:-12px -12px 0;background:#f9fafb;min-height:100%}
      .mp-ena-head{background:#e3221c;color:#fff;padding:17px 16px 16px;position:sticky;top:0;z-index:3}
      .mp-ena-title{display:flex;align-items:center;gap:10px;font-size:18px;font-weight:800}
      .mp-ena-title button{border:0;background:transparent;color:#fff;font-size:25px;line-height:1;padding:0 4px;cursor:pointer}
      .mp-ena-title #bk{width:44px;height:44px;min-width:44px;display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:800;line-height:1;padding:0;border-radius:12px;background:rgba(255,255,255,.16);margin-left:-7px;touch-action:manipulation}
      .mp-ena-date{font-size:12px;opacity:.9;margin:5px 0 0 34px}
      .mp-ena-route{display:flex;justify-content:space-between;align-items:center;margin:16px 2px 0;font-size:16px;font-weight:800}
      .mp-ena-route .busico{font-size:20px}
      .mp-ena-tabs{display:flex;background:rgba(255,255,255,.2);border-radius:10px;margin-top:15px;padding:4px;gap:4px}
      .mp-ena-tab{flex:1;padding:11px 8px;border:0;border-radius:8px;background:transparent;color:#fff;font-size:13px;font-weight:800;cursor:pointer}
      .mp-ena-tab.active{background:#fff;color:#e3221c}
      .mp-ena-list{display:flex;flex-direction:column;align-items:stretch;width:100%;padding:12px 0 112px}
      .mp-ena-stop{width:100%;max-width:100%;box-sizing:border-box;text-align:left;justify-content:flex-start;background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:15px 14px;margin:0 0 11px;display:flex;align-items:center;gap:13px;cursor:pointer;min-height:82px}
      .mp-ena-stop.selected{border-color:#e3221c;box-shadow:0 0 0 2px #fee2e2}
      .mp-ena-radio{width:23px;height:23px;border-radius:50%;border:2px solid #d1d5db;display:flex;align-items:center;justify-content:center;flex:none}
      .mp-ena-stop.selected .mp-ena-radio{border-color:#e3221c}
      .mp-ena-stop.selected .mp-ena-radio:after{content:"";width:11px;height:11px;border-radius:50%;background:#e3221c}
      .mp-ena-stop-info{flex:1;min-width:0}
      .mp-ena-stop-name{font-size:14px;font-weight:800;color:#1a1a1a;line-height:1.35}
      .mp-ena-stop-desc{font-size:11px;color:#6b7280;margin-top:5px}
      .mp-ena-time{text-align:right;flex:none}
      .mp-ena-time b{display:block;font-size:13px;color:#1a1a1a}
      .mp-ena-time small{display:block;font-size:10px;color:#6b7280;margin-top:3px}
      .mp-ena-foot{position:sticky;bottom:0;background:#fff;border-top:1px solid #e5e7eb;padding:13px 16px calc(13px + env(safe-area-inset-bottom));z-index:4}
      .mp-ena-next{width:100%;border:0;border-radius:10px;background:#e3221c;color:#fff;padding:16px;font-size:15px;font-weight:800;cursor:pointer}
      .mp-ena-next:disabled{background:#d1d5db;color:#6b7280;cursor:not-allowed}
      .mp-ena-hint{text-align:center;color:#6b7280;font-size:11px;margin-top:8px}
      @media(min-width:700px){.mp-ena-stops{max-width:620px;margin:0 auto}.mp-ena-list{padding-left:16px;padding-right:16px}}
    </style>
    <div class="mp-ena-stops">
      <header class="mp-ena-head">
        <div class="mp-ena-title"><button id="bk" type="button" aria-label="Back to buses">‹</button><span>Choose your stops</span><button id="mp-close" type="button" style="margin-left:auto" aria-label="Close">×</button></div>
        <div class="mp-ena-date">${esc(longDate(trip.date))}</div>
        <div class="mp-ena-route"><span id="mp-stop-from">${esc(o.toUpperCase())}</span><span class="busico">🚌</span><span id="mp-stop-to">${esc(d.toUpperCase())}</span></div>
        <div class="mp-ena-tabs">
          <button type="button" class="mp-ena-tab active" id="mp-tab-boarding">1 Boarding</button>
          <button type="button" class="mp-ena-tab" id="mp-tab-dropping">2 Dropping</button>
        </div>
      </header>
      <div class="mp-ena-list" id="mp-stops-list"></div>
      <div class="mp-ena-foot"><button type="button" class="mp-ena-next" id="mp-next">Next: Select Dropping Stop</button><div class="mp-ena-hint">Choose a stop to continue your booking</div></div>
    </div>`);
  const list = $("#mp-stops-list", el);
  const tabB = $("#mp-tab-boarding", el), tabD = $("#mp-tab-dropping", el);
  const next = $("#mp-next", el);
  const render = () => {
    const isBoarding = activeTab === "boarding";
    const points = isBoarding ? bps : dps;
    const selected = isBoarding ? boarding : drop;
    tabB.classList.toggle("active", isBoarding);
    tabD.classList.toggle("active", !isBoarding);
    next.textContent = isBoarding ? "Next: Select Dropping Stop" : "Next: Select Seats";
    next.disabled = !selected;
    list.innerHTML = points.map(name => {
      const chosen = selected === name;
      const display = pointLabel(name, isBoarding ? o : d);
      const time = isBoarding ? trip.time : trip.arrival;
      return `<button type="button" class="mp-ena-stop ${chosen ? "selected" : ""}" data-point="${esc(name)}">
        <span class="mp-ena-radio"></span>
        <span class="mp-ena-stop-info"><span class="mp-ena-stop-name">${esc(display)}</span><span class="mp-ena-stop-desc">📍 ${isBoarding ? "Boarding point" : "Dropping point"}</span></span>
        <span class="mp-ena-time"><b>${esc(time || "As scheduled")}</b><small>${esc(longDate(trip.date))}</small></span>
      </button>`;
    }).join("");
    $$("[data-point]", list).forEach(button => button.onclick = () => {
      if (isBoarding) boarding = button.dataset.point;
      else drop = button.dataset.point;
      render();
    });
  };
  tabB.onclick = () => { activeTab = "boarding"; render(); };
  tabD.onclick = () => { activeTab = "dropping"; render(); };
  next.onclick = () => {
    if (activeTab === "boarding") {
      if (!boarding) return;
      activeTab = "dropping";
      render();
      return;
    }
    if (!drop) return;
    openSeats(trip, seats || [], need, { boarding, drop });
  };
  $("#bk", el).onclick = closeSheet;
  $("#mp-close", el).onclick = closeSheet;
  render();
}

/* ---------- checkout ---------- */
const NATIONS = ["Kenyan", "Ugandan", "Tanzanian", "Rwandan", "Burundian", "South Sudanese", "Other"];
const CODES = [["+254", "Kenya"], ["+256", "Uganda"], ["+255", "Tanzania"], ["+250", "Rwanda"]];
function stepsBar(step) {
  const d = step === "pay";
  return `<div class="steps"><div class="s done"><span class="n">✓</span>Seats</div><span class="ln done"></span><div class="s ${d ? "done" : "cur"}"><span class="n">${d ? "✓" : "2"}</span>Passenger details</div><span class="ln ${d ? "done" : ""}"></span><div class="s ${d ? "cur" : ""}"><span class="n">3</span>Payment</div></div>`;
}
function viewCheckout() {
  const T = store.get("mp_trip");
  if (!T) { go("/", true); return; }
  document.title = "Checkout – Mash Poa";
  const pax = (store.get("mp_pax") || T.seats.map(s => ({ seat: s, done: false }))).map(p => ({ docType: "National ID", nationality: "Kenyan", ...p, docType: p.docType || "National ID", nationality: p.nationality || "Kenyan" }));
  let open = Math.max(0, pax.findIndex(p => !p.done));
  store.del("mp_step");
  const R = T.ret || null;
  const legCost = L => seatsCost({ tiers: L.trip.tiers, fare_kes: L.trip.fare }, L.seats);
  const total = legCost(T) + (R ? legCost(R) : 0);
  const legBox = (tag, L, full) => `<div class="sum-trip"><span class="tag">${tag}</span>
      <div class="sum-row"><b>${esc(L.trip.origin)} → ${esc(L.trip.destination)}</b><span>${esc(longDate(L.trip.date))}</span></div>
      <div class="sum-row"><span>${esc(L.trip.time)}${L.trip.arrival ? " → " + esc(L.trip.arrival) : ""}</span></div>
      ${full ? `<div class="sum-row"><span>Boarding</span><b>${esc(L.boarding.toUpperCase())}</b></div><div class="sum-row"><span>Drop-off</span><b>${esc(L.drop.toUpperCase())}</b></div><div class="sum-row"><span>Seats</span><b>${esc(L.seats.join(", "))}</b></div>` : ""}
      <div class="sum-row"><span>Seat${L.seats.length > 1 ? "s" : ""} × ${L.seats.length}</span><b>${ksh(legCost(L))}</b></div></div>`;
  const save = () => store.set("mp_pax", pax);
  const summary = full => `<div class="card"><h3>${full ? "Booking summary" : "Fare summary"}</h3>
    ${legBox(R ? "OUTBOUND" : "TRIP", T, full)}${R ? legBox("RETURN", R, full) : ""}
    <div class="total"><span>Total payable</span><b>${ksh(total)}</b></div>`;
  const paint = () => {
    app.innerHTML = `<style>.ena-pax-card{background:#fff;border:1px solid #e5e7eb;border-radius:16px;margin:0 0 16px;overflow:hidden;box-shadow:0 3px 14px rgba(15,23,42,.05)}.ena-pax-head{display:flex;align-items:center;gap:12px;padding:16px;background:#f9fafb;border-bottom:1px solid #e5e7eb;cursor:pointer;min-height:76px}.ena-pax-head .num{width:40px;height:40px;flex:none;border-radius:50%;display:grid;place-items:center;background:#ff5e00;color:#fff;font-size:18px;font-weight:800}.ena-pax-head.ok .num{background:#16a34a}.ena-pax-head-copy{display:flex;flex:1;min-width:0;flex-direction:column;gap:4px}.ena-pax-head-copy b{font-size:15px;color:#1a1a1a}.ena-pax-head-copy small{font-size:11px;color:#6b7280}.ena-pax-head .pill{white-space:nowrap}.ena-pax-chevron{font-size:22px;color:#6b7280}.ena-pax-form{padding:16px!important;display:block!important}.ena-pax-section-title{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:800;color:#1f2937;margin:2px 0 13px}.ena-pax-section-title:not(:first-child){margin-top:22px}.ena-pax-section-title span{width:28px;height:28px;border-radius:7px;background:#fff0e6;display:grid;place-items:center}.ena-pax-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px 12px}.ena-pax-grid>div{min-width:0}.ena-pax-grid label{display:block;font-size:11px;font-weight:700;color:#6b7280;margin-bottom:7px}.ena-pax-grid label em{color:#e3221c;font-style:normal}.ena-pax-grid .in{width:100%;min-width:0;height:46px;border:1px solid #dfe3e9;border-radius:9px;background:#fff;padding:0 12px;font-size:14px;color:#1f2937;outline:none}.ena-pax-grid .in:focus{border-color:#ff5e00;box-shadow:0 0 0 3px #ff5e0018}.ena-pax-wide{grid-column:1/-1}.ena-pax-grid .phone{display:flex;gap:8px}.ena-pax-grid .phone select{max-width:46%;flex:none}.ena-pax-grid .phone input{flex:1;min-width:0}.ena-pax-form .err{margin-top:12px}.ena-pax-form .pax-auto-hint{display:block;margin-top:8px;color:#6b7280;line-height:1.5}@media(max-width:480px){.ena-pax-form{padding:14px!important}.ena-pax-grid{grid-template-columns:1fr;gap:12px}.ena-pax-wide{grid-column:auto}.ena-pax-head{padding:13px;gap:9px}.ena-pax-head .pill{font-size:10px;padding:4px 7px}}</style><div class="wrap"><style>.ena-checkout-head{margin:0 -14px 14px;padding:16px;background:#e3221c;color:#fff;border-radius:0 0 14px 14px}.ena-checkout-head .ena-back{border:0;background:rgba(255,255,255,.17);color:#fff;font-size:18px;font-weight:800;padding:10px 16px 10px 12px;min-height:46px;min-width:150px;border-radius:11px;display:inline-flex;align-items:center;gap:6px;cursor:pointer;touch-action:manipulation;margin:0 0 12px}.ena-checkout-head h2{margin:0 0 9px;color:#fff;font-size:19px;font-weight:800}.ena-checkout-meta{display:flex;flex-wrap:wrap;gap:8px 15px;font-size:12px;font-weight:700;color:#fff}.ena-checkout-meta span{display:inline-flex;gap:5px;align-items:center}.ena-checkout-head .ena-route{font-size:16px;font-weight:800;margin-bottom:7px}.ena-booking-strip{background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:13px;margin:0 0 14px;box-shadow:0 2px 10px #00000008}.ena-booking-strip b{display:block;color:#1f2937;font-size:14px}.ena-booking-strip small{display:block;color:#6b7280;font-size:11px;margin-top:4px}.ena-booking-strip .ena-seatline{margin-top:9px;padding-top:9px;border-top:1px dashed #d1d5db;color:#e3221c;font-weight:800;font-size:12px}.ena-checkout-head + .steps{display:none}@media(max-width:520px){.ena-checkout-head{margin-left:-12px;margin-right:-12px}}</style><div class="ena-checkout-head"><button class="ena-back" id="bk">‹ Back to seats</button><div class="ena-route">${esc(T.trip.origin)} → ${esc(T.trip.destination)}</div><div class="ena-checkout-meta"><span>📅 ${esc(longDate(T.trip.date))}</span><span>🕐 ${esc(T.trip.time)}</span><span>💺 ${esc(T.seats.join(", "))}</span></div></div>
      <div class="cols"><div>
        <div class="card trip-strip"><div><small style="color:var(--red);font-weight:800">${R ? "OUTBOUND" : "TRIP"}</small><b>${esc(T.trip.origin)} → ${esc(T.trip.destination)}</b><small>${esc(longDate(T.trip.date))} · ${esc(T.trip.time)}${T.trip.arrival ? " → " + esc(T.trip.arrival) : ""}</small></div><span class="pill">${T.seats.length} seat${T.seats.length > 1 ? "s" : ""} · ${esc(T.seats.join(", "))}</span></div>
        <h3 id="passenger-details-heading" style="margin:16px 2px 10px;font-size:16px;font-weight:800;color:#1f2937">Passenger details</h3>
        <div id="paxlist">${pax.map((p, i) => paxHtml(p, i, i === open)).join("")}</div>
        ${R ? `<div class="card trip-strip"><div><small style="color:var(--red);font-weight:800">RETURN</small><b>${esc(R.trip.origin)} → ${esc(R.trip.destination)}</b><small>${esc(longDate(R.trip.date))} · ${esc(R.trip.time)}</small></div><span class="pill">${R.seats.length} seat${R.seats.length > 1 ? "s" : ""} · ${esc(R.seats.join(", "))}</span></div>` : ""}
        <div class="card pts-card" style="border:1px solid #e5e7eb;border-radius:12px;box-shadow:0 2px 10px #00000008"><div><small>📍 BOARDING POINT</small><b>${esc(T.boarding)}</b><small style="margin-top:10px">📍 DROPPING POINT</small><b>${esc(T.drop)}</b></div><button class="btn ghost sm" id="editpts">Edit</button></div>
        <div class="card" style="margin-top:14px"><h3 style="margin:0 0 12px">M-Pesa payment details</h3><div class="amount-box"><span style="color:var(--muted);font-size:12px">Amount to pay</span><b>${ksh(total)}</b></div><label style="font-size:12px;font-weight:700;color:var(--muted)">M-Pesa phone number</label><input class="in" id="payphone" inputmode="tel" value="${esc((pax[0].code || "+254") + (pax[0].phone || ""))}" style="margin-top:5px"><p class="hint">Enter the number you will use to pay. Never share your M-Pesa PIN. An agent will guide you in live chat.</p><label class="chk"><input type="checkbox" id="agree"><span>I confirm this is my M-Pesa number and it has enough balance to complete the payment.</span></label><div id="payConfirmMsg" style="display:none;margin:8px 0;font-size:13px;font-weight:700;color:#15803D">✓ Confirmed. Tap Proceed to Payment to continue.</div><button class="btn block" id="paybtn" disabled>Proceed to Payment</button><div class="err" id="payerr"></div><div class="secure">256-bit secured booking</div>
      </div></div><div>${summary(false)}</div></div></div>`;
    // Start checkout at the passenger form, not at the lower fare/payment section.
    setTimeout(() => { const heading = $("#passenger-details-heading"); if (heading) heading.scrollIntoView({ behavior: "instant", block: "start" }); }, 80);
    $("#bk").onclick = () => history.back();
    $("#editpts").onclick = () => history.back();
    const agree = $("#agree"), payButton = $("#paybtn"), payPhone = $("#payphone");
    const syncPaymentConfirmation = () => {
      const digits = payPhone.value.replace(/[^0-9]/g, "");
      const validPhone = digits.length >= 9 && digits.length <= 12;
      const allDone = pax.every(x => x.done);
      agree.checked = validPhone;
      payButton.disabled = !validPhone || !allDone;
      payButton.classList.toggle("ready", validPhone && allDone);
      $("#payConfirmMsg").style.display = validPhone ? "block" : "none";
    };
    let payPhoneEdited = false;
    payPhone.addEventListener("input", () => { payPhoneEdited = true; syncPaymentConfirmation(); });
    payPhone.addEventListener("change", () => { payPhoneEdited = true; syncPaymentConfirmation(); });
    agree.onchange = () => {
      const allDone = pax.every(x => x.done);
      payButton.disabled = !agree.checked || !allDone;
      payButton.classList.toggle("ready", agree.checked && allDone);
      $("#payConfirmMsg").style.display = agree.checked ? "block" : "none";
    };
    syncPaymentConfirmation();
    $("#paybtn").onclick = async () => {
      const b = $("#paybtn"), err = $("#payerr"); err.textContent = "";
      if (!pax.every(x => x.done)) { err.textContent = "Please complete all passenger details first."; return; }
      if (!$("#agree").checked) { err.textContent = "Please confirm your M-Pesa number before continuing."; return; }
      const digits = $("#payphone").value.replace(/[^0-9]/g, ""); if (digits.length < 9) { err.textContent = "Enter a valid M-Pesa phone number."; return; }
      b.disabled = true; b.textContent = "Creating your booking…";
      try {
        const passengers = pax.map(p => ({ name: (p.first + " " + p.last).trim(), phone: (p.code || "+254") + p.phone, docType: p.docType, docNumber: p.docNumber, nationality: p.nationality, email: p.email }));
        const legs = [T].concat(R ? [R] : []), made = [];
        for (const L of legs) {
          const response = await fetch("/api/bookings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ routeId: L.trip.routeId, scheduleId: L.trip._id, seats: L.seats, passengers, boarding: L.boarding, dropoff: L.drop }) });
          const data = await response.json(); if (!response.ok) throw Error((made.length ? "Your outbound seats were reserved, but the return could not be booked: " : "") + (data.error || "Could not create the booking."));
          made.push(data.booking);
        }
        store.set("mp_booking", { name: passengers[0].name, phone: "+" + digits, bookings: made.map(bk => ({ ref: bk.ref, from: bk.from, to: bk.to, date: bk.date, time: bk.time, seats: bk.seats, amount: bk.amount, boarding: bk.boarding, dropoff: bk.dropoff })) });
        store.del("mp_trip"); store.del("mp_pax"); store.del("mp_step");
        location.href = "/chat.html";
      } catch (e) { err.textContent = e.message; b.disabled = false; b.textContent = "Proceed to Payment"; }
    };
    $$(".pax-h").forEach(h => h.onclick = () => { open = Number(h.dataset.i); paint(); });
    $$(".pax-f").forEach(f => {
      const i = Number(f.dataset.i);
      const sync = () => {
        const wasAllDone = pax.every(x => x.done);
        const v = n => (f.querySelector(`[name="${n}"]`)?.value || "").trim();
        const d = {
          first: v("first"),
          last: v("last"),
          docType: v("docType") || "National ID",
          docNumber: v("docNumber"),
          nationality: v("nationality") || "Kenyan",
          code: v("code") || "+254",
          phone: v("phone").replace(/\D/g, "").replace(/^0+/, ""),
          email: v("email")
        };
        Object.assign(pax[i], d);
        // Autofill M-Pesa from the first passenger phone unless the customer edits M-Pesa directly.
        if (i === 0 && !payPhoneEdited) {
          payPhone.value = (d.code || "+254") + d.phone;
          syncPaymentConfirmation();
        }
        pax[i].done = !!(d.first && d.last && d.docNumber.length >= 5 && d.phone.length >= 8 && d.phone.length <= 12 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email));
        save();
        const head = f.parentElement.querySelector(".pax-h");
        if (head) {
          head.classList.toggle("ok", pax[i].done);
          head.querySelector(".num").textContent = pax[i].done ? "✓" : String(i + 1);
          const pill = head.querySelector(".pill");
          if (pill) {
            pill.textContent = pax[i].done ? "Complete" : "Action required";
            pill.classList.toggle("ok", pax[i].done);
            pill.classList.toggle("warn", !pax[i].done);
          }
          const small = head.querySelector("small");
          if (small) small.textContent = (R ? "Outbound seat " + pax[i].seat + " · Return seat " + R.seats[i] : "Seat " + pax[i].seat) + " · Standard" + (pax[i].done ? " · " + pax[i].first + " " + pax[i].last : "");
        }
        const pay = $("#paybtn");
        const allDone = pax.every(x => x.done);
        if (pay) {
          pay.disabled = !allDone || !$("#agree").checked;
          pay.classList.toggle("ready", allDone && $("#agree").checked);
          if (!wasAllDone && allDone) {
            setTimeout(() => {
              if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
              const target = $("#payphone");
              if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
            }, 120);
          }
        }
      };
      f.querySelectorAll("input,select").forEach(field => {
        field.addEventListener("input", sync);
        field.addEventListener("change", sync);
      });
      sync();
    });;
  };
  const paxHtml = (p, i, isOpen) => {
    const seatText = R ? "Outbound seat " + esc(p.seat) + " · Return seat " + esc(R.seats[i]) : "Seat " + esc(p.seat);
    const head = `<div class="pax-h ena-pax-head ${p.done ? "ok" : ""}" data-i="${i}"><span class="num">${p.done ? "✓" : i + 1}</span><div class="ena-pax-head-copy"><b>Passenger ${i + 1}</b><small>${seatText}${p.done ? " · " + esc(p.first + " " + p.last) : ""}</small></div><span class="pill ${p.done ? "ok" : "warn"}">${p.done ? "Complete" : "Action required"}</span><span class="ena-pax-chevron">${isOpen ? "−" : "+"}</span></div>`;
    if (!isOpen) return `<section class="pax ena-pax-card">${head}</section>`;
    return `<section class="pax open ena-pax-card">${head}<div class="pax-f ena-pax-form" data-i="${i}">
      <div class="ena-pax-section-title"><span>👤</span> Personal information</div>
      <div class="ena-pax-grid">
        <div><label>First name <em>*</em></label><input class="in" name="first" value="${esc(p.first)}" placeholder="Enter first name" autocomplete="given-name"></div>
        <div><label>Last name <em>*</em></label><input class="in" name="last" value="${esc(p.last)}" placeholder="Enter last name" autocomplete="family-name"></div>
        <div><label>Document type <em>*</em></label><select class="in" name="docType">${["National ID", "Passport", "Alien ID"].map(x => `<option ${p.docType === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
        <div><label>Document number <em>*</em></label><input class="in" name="docNumber" value="${esc(p.docNumber)}" placeholder="Enter document number"></div>
        <div><label>Nationality <em>*</em></label><select class="in" name="nationality">${NATIONS.map(x => `<option ${p.nationality === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
      </div>
      <div class="ena-pax-section-title"><span>📞</span> Contact information</div>
      <div class="ena-pax-grid">
        <div class="ena-pax-wide"><label>Passenger phone <em>*</em></label><div class="phone"><select class="in" name="code">${CODES.map(([c, n]) => `<option value="${c}" ${p.code === c ? "selected" : ""}>${c} ${n}</option>`).join("")}</select><input class="in" name="phone" inputmode="tel" value="${esc(p.phone)}" placeholder="712 345 678" autocomplete="tel-national"></div></div>
        <div class="ena-pax-wide"><label>Ticket email <em>*</em></label><input class="in" name="email" type="email" value="${esc(p.email)}" placeholder="you@example.com" autocomplete="email"></div>
      </div>
      <div class="err" id="err${i}"></div>
    </div></section>`;
  };
  const savePax = i => {
    const f = $(`.pax-f[data-i="${i}"]`), v = n => (f.querySelector(`[name="${n}"]`).value || "").trim();
    const d = { first: v("first"), last: v("last"), docType: v("docType"), docNumber: v("docNumber"), nationality: v("nationality"), code: v("code"), phone: v("phone").replace(/\D/g, "").replace(/^0+/, ""), email: v("email") };
    const err = m => { $("#err" + i).textContent = m; };
    if (!d.first || !d.last) return err("Enter the passenger's first and last name.");
    if (d.docNumber.length < 5) return err("Enter a valid document number.");
    if (!d.nationality) return err("Select the passenger's nationality.");
    if (d.phone.length < 8 || d.phone.length > 12) return err("Enter a valid phone number, for example 712 345 678.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) return err("Enter a valid email for the ticket.");
    Object.assign(pax[i], d, { done: true }); save();
    open = pax.findIndex(p => !p.done); paint();
    setTimeout(() => { const target = open >= 0 ? document.querySelector(`.pax-f[data-i="${open}"]`) : document.querySelector("#topay"); if (target) target.scrollIntoView({ behavior: "smooth", block: "center" }); }, 80);
  };

  paint();
}

render();
})();
