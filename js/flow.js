/* The Build page's four steps: 1 your car (with your own photo), 2 your build (the 3D studio above),
   3 parts and prices (a card per part: picture on your car, UK price, where to buy), 4 your photo modified by AI. */
"use strict";
(() => {
const el = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);

/* ---------- step bar ---------- */
// The steps are tabs: one step shows at a time, with Back / Next at the bottom, instead of one long page.
// Step 2 is its heading plus the 3D studio. The step you were on is remembered in this browser.
const stepIds = ["flowCar", "flowBuild", "flowParts", "flowPhoto"];
const STEP_NAMES = ["Your car", "Your build", "Parts & prices", "See it on your car"];
const panels = [[el("flowCar")], [el("flowBuild"), document.querySelector("#studio .studio")], [el("flowParts")], [el("flowPhoto")]];
panels.forEach((nodes, i) => {
  nodes.forEach(n => { n.setAttribute("role", "tabpanel"); n.setAttribute("aria-label", `Step ${i + 1}: ${STEP_NAMES[i]}`); });
  const nav = document.createElement("div");
  nav.className = "flow-nav";
  nav.innerHTML = (i > 0 ? `<button type="button" class="btn" data-step-to="${i - 1}">Back: ${STEP_NAMES[i - 1]}</button>` : "<span></span>")
    + (i < 3 ? `<button type="button" class="btn primary" data-step-to="${i + 1}">Next: ${STEP_NAMES[i + 1]}</button>` : "");
  nodes[nodes.length - 1].after(nav); nodes.push(nav);
});
// The tab list sits inside the <nav>, so the nav keeps its "Build steps" landmark. Each tab points at its
// step's panels, and only the chosen tab is a Tab stop: Left/Right/Home/End move between steps.
const tabList = document.createElement("div");
tabList.className = "flow-tabs"; tabList.setAttribute("role", "tablist"); tabList.setAttribute("aria-label", "Build steps");
el("flowSteps").querySelectorAll("[data-step]").forEach((b, i) => {
  b.id = "flowTab" + i;
  b.setAttribute("aria-controls", panels[i].filter(n => n.getAttribute("role") === "tabpanel").map((n, j) => n.id || (n.id = `flowPanel${i}_${j}`)).join(" "));
  tabList.append(b);
});
el("flowSteps").append(tabList);
let step = 0;
try { const s = +localStorage.getItem("customcars.step"); if (s >= 0 && s <= 3) step = s; } catch (e) {}
// focus: true when a Back/Next (or other in-step) button was pressed. That button is now hidden, so focus
// moves to the new step's heading instead of falling to the top of the page.
// remember: false shows a step without saving it as the one to reopen next time (used for shared build links).
function showStep(n, scroll, focus, remember = true) {
  step = n;
  if (remember) try { localStorage.setItem("customcars.step", n); } catch (e) {}
  panels.forEach((nodes, i) => nodes.forEach(x => { x.hidden = i !== n; }));
  el("flowSteps").querySelectorAll("[data-step]").forEach((b, i) => {
    b.setAttribute("role", "tab"); b.setAttribute("aria-selected", i === n); b.tabIndex = i === n ? 0 : -1;
    if (i === n) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
  });
  if (scroll) { const top = el("flowSteps").getBoundingClientRect().top + scrollY - 70; if (scrollY > top) scrollTo({ top, behavior: "auto" }); }
  if (n === 2) { partsShown = false; loadShots(); }
  if (focus) { const h = panels[n][0].querySelector("h2"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
}
el("flowSteps").addEventListener("click", e => {
  const b = e.target.closest("[data-step]"); if (b) showStep(stepIds.indexOf(b.dataset.step), true);
});
el("flowSteps").addEventListener("keydown", e => {
  const t = e.target.closest("[data-step]"); if (!t || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
  const all = [...el("flowSteps").querySelectorAll("[data-step]")], i = all.indexOf(t);
  const n = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + all.length) % all.length;
  e.preventDefault(); showStep(n, true); all[n].focus();
});
document.querySelector("#studio").addEventListener("click", e => {
  const b = e.target.closest("[data-step-to]"); if (b) showStep(+b.dataset.stepTo, true, true);
});
// Photo Studio and Interior are views of the 3D studio, so they open on step 2.
// Buttons elsewhere that fit parts (Build this, Try it on the car...) call this, so you land on the step with the 3D car.
window.seeBuild = () => showStep(1);
function stepForHash() { if (/^#(photo|interior|ai)\b/.test(location.hash) && step !== 1) showStep(1); }
addEventListener("hashchange", stepForHash);

/* ---------- step 1: your own photo (kept in this browser only) ---------- */
const PHOTO_KEY = "customcars.myphoto", RESULT_KEY = "customcars.myresults";
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
let photoNote = ""; // a saving problem with the photo. Kept here so it stays up when the build changes.
let myPhoto = load(PHOTO_KEY, null); // { car, url, id } or null. Photos added before ids were saved have no id.
// Deletes the saved photo. False if the browser couldn't, so it may come back next time.
function forgetPhoto() {
  try { localStorage.removeItem(PHOTO_KEY); return localStorage.getItem(PHOTO_KEY) === null; } catch (e) { return false; }
}
// Saves the new photo in place of the old one. A failed save leaves the old photo behind, so delete that
// (you chose to replace it) and try again with the space it frees. AI pictures are never deleted for this.
function savePhoto() {
  if (store(PHOTO_KEY, myPhoto)) return "";
  const gone = forgetPhoto();
  if (store(PHOTO_KEY, myPhoto)) return "";
  return "Your photo is added for now, but this browser couldn't save it for next time."
    + (gone ? "" : " It couldn't delete the saved photo either, so a photo you added before may still be saved and come back.");
}
// A photo's id comes from the picture itself, so adding the same photo again finds its AI pictures again.
function photoId(url) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < url.length; i++) { const ch = url.charCodeAt(i); a = Math.imul(a ^ ch, 2654435761); b = Math.imul(b ^ ch, 1597334677); }
  return (a >>> 0).toString(36) + "-" + (b >>> 0).toString(36);
}

// Shrinks a picture to at most 1600px wide as a JPEG, so it fits in the browser's storage.
// iPhone (HEIC/HEIF) and AVIF pictures can't be opened by most browsers, so say how to fix it.
const ODD_PIC = /hei[cf]|avif/i;
function shrink(file, max = 1600) {
  return new Promise((res, rej) => {
    if (ODD_PIC.test(file.type) || ODD_PIC.test(file.name || "")) {
      rej(new Error("That's an iPhone (HEIC) or AVIF picture, which this browser can't open. Save it as JPG first: on the iPhone, Settings > Camera > Formats > Most Compatible, or email it to yourself."));
      return;
    }
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src); res(c.toDataURL("image/jpeg", 0.86));
    };
    img.onerror = () => rej(new Error("That file isn't a picture this browser can open."));
    img.src = URL.createObjectURL(file);
  });
}
function renderMyPhoto() {
  const has = !!myPhoto;
  el("myPhotoImg").hidden = !has; if (has) el("myPhotoImg").src = myPhoto.url;
  el("myPhotoEmpty").hidden = has;
  el("myPhotoRemove").hidden = !has;
  el("myPhotoAdd").textContent = has ? "Change photo" : "Add photo";
  el("myPhoto").classList.toggle("has", has);
  const c = car();
  const otherCar = has && myPhoto.car !== c.id
    ? `Your photo was added for another car. Pick it again, or add a photo of your ${c.make} ${c.model}.` : "";
  el("flowCarNote").textContent = [photoNote, otherCar].filter(Boolean).join(" ") || "More makes and models are on the way.";
  renderMyRender();
}
el("myPhotoAdd").addEventListener("click", () => el("myPhotoFile").click());
el("myPhotoRemove").addEventListener("click", () => {
  myPhoto = null;
  photoNote = forgetPhoto() ? "" : "This browser couldn't delete the saved photo, so it may come back next time.";
  renderMyPhoto(); el("myPhotoAdd").focus();
});
el("myPhotoSaved").addEventListener("click", e => {
  if (!e.target.closest("[data-forget]")) return;
  const gone = forgetResults(otherResults());
  renderMyRender();
  if (!gone) el("myPhotoSavedText").textContent = "This browser couldn't delete them. Please try again.";
  el("myPhotoAdd").focus();
});
el("myPhotoFile").addEventListener("change", async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const url = await shrink(f);
    myPhoto = { car: state.car, url, id: photoId(url) };
    photoNote = savePhoto();
  } catch (err) { el("flowCarNote").textContent = err.message; return; }
  renderMyPhoto();
});
// Drop a picture straight onto the box too.
el("myPhoto").addEventListener("dragover", e => { e.preventDefault(); el("myPhoto").classList.add("over"); });
el("myPhoto").addEventListener("dragleave", () => el("myPhoto").classList.remove("over"));
el("myPhoto").addEventListener("drop", e => {
  e.preventDefault(); el("myPhoto").classList.remove("over");
  const f = e.dataTransfer.files[0]; if (!f) return;
  const dt = new DataTransfer(); dt.items.add(f); el("myPhotoFile").files = dt.files; el("myPhotoFile").dispatchEvent(new Event("change"));
});
// A file dropped anywhere else would make the browser open it in place of the site, losing the build.
// Only files are blocked, so text can still be dragged into the chat box.
for (const type of ["dragover", "drop"]) window.addEventListener(type, e => {
  if (e.defaultPrevented || !e.dataTransfer || ![...e.dataTransfer.types].includes("Files")) return;
  e.preventDefault(); e.dataTransfer.dropEffect = "none";
});

/* ---------- step 2: read the parts off a photo of a build you like ---------- */
const LOOK_PROMPT = "Look at the modified car in this photo. List only the modifications you can actually see, in one line of plain English that a car configurator can read, for example: \"gloss black paint, 19 inch bronze deep dish wheels, lower it 35mm, carbon front splitter, ducktail spoiler, smoked lights, rear window tint\". Include the wheel size if you can judge it, the colour, the ride height, any spoiler or wing, body kit or widebody arches, stripes, tint and lights. Reply with that one line only.";
el("lookCopy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(LOOK_PROMPT); el("lookCopied").hidden = false; }
  catch (e) { prompt("Copy this instruction:", LOOK_PROMPT); }
});
el("lookAsk").addEventListener("click", async () => {
  el("cfgTabChat").click();
  const input = el("askInput");
  let text = "";
  try { text = (await navigator.clipboard.readText()).trim(); } catch (e) {}
  if (text && text !== LOOK_PROMPT && text.length < 400) input.value = text;
  input.placeholder = "Paste Gemini's answer here and press Send";
  input.focus();
  el("advisor").scrollIntoView({ block: "nearest" });
});

/* ---------- step 3: a card for every part ---------- */
// Which way to turn the 3D car to show each part best (degrees in the 360 view: 60 = front three-quarter,
// 0 = side, 210 = back three-quarter; Photoshoot counts from the other end, see partShot).
const PART_ANGLE = { wheels: 45, drop: 0, brakes: 35, bodykit: 60, widebody: 50, spoiler: 210, exhaust: 235, wrap: 60, stripes: 80, tint: 330, lights: 85 };
// Best angle for extra parts that show better from somewhere other than the front three-quarter.
const EXTRA_ANGLE = { "Side skirts": 0, "Front splitter": 40, "Rear diffuser": 220, "Smoked tail lights": 210, "Caliper paint": 35, "Centre cap swap": 35, "Low-profile tyres": 20, "Honeycomb mesh grille": 75, "Carbon grille": 75,
  "Chrome window trim": 15, "Carbon window trim": 15, "Seat covers": 25, "Dashboard trim": 40, "Floor mats": 25, "Bonnet wrap": 65 };
// eBay search words for extra parts where the part's name alone isn't what shops call it.
const EXTRA_QUERY = { "Bonnet wrap": "bonnet vinyl wrap film", "Caliper paint": "brake caliper paint kit", "Centre cap swap": "wheel centre caps", "Low-profile tyres": "low profile tyres",
  "Honeycomb mesh grille": "honeycomb mesh grille", "Smoked tail lights": "smoked tail light tint film", "Chrome window trim": "chrome window trim strip", "Carbon window trim": "carbon window trim",
  "Seat covers": "seat covers", "Dashboard trim": "dashboard trim kit", "Floor mats": "floor mats" };
// Extra parts that are a job a shop does, not something to buy: what to search for nearby on Google Maps.
const SERVICE = { "Alloy wheel refurb": "alloy wheel refurbishment", "Paint protection film": "paint protection film installer", "Ceramic coating": "ceramic coating detailer",
  "Negative camber setup": "wheel alignment", "Coloured seat belts": "seat belt rewebbing" };
const UNSEEN = { tune: "Under the bonnet", intake: "Under the bonnet" };
// What to search for at each shop.
const SEARCH = {
  tune: "ECU remap", intake: "cold air intake", exhaust: "cat back exhaust", wheels: p => `${p.size} inch ${p.style.replace("-", " ")} alloy wheels`,
  drop: p => p.air ? "air suspension kit" : p.springs ? "lowering springs" : "coilovers", brakes: "big brake kit", bodykit: "front splitter side skirts diffuser",
  widebody: "wide arch kit", spoiler: p => ({ lip: "boot lip spoiler", ducktail: "ducktail spoiler", "gt-wing": "GT wing spoiler", "roof-ext": "roof spoiler extension", pedestal: "pedestal boot wing spoiler" })[p.type],
  wrap: p => p.paint ? "" : "vinyl wrap film", stripes: "racing stripes vinyl", tint: "window tint film", lights: "smoked headlight film"
};
const q = s => encodeURIComponent(s).replace(/%20/g, "+");
const carWords = c => `${c.make} ${c.model.split(" ")[0]} ${c.gen}`;
// Wheel bolt patterns, so the eBay search finds wheels that actually fit.
const PCD = { golf: "5x112", bmw440i: "5x120", fiesta: "4x108" };
// What to look for on eBay for each part (null = a service, such as a remap or a respray, not something to buy).
function productQuery(x, c) {
  const p = x.p, cw = carWords(c);
  if (x.item) {
    if (x.item.name === "Private number plate") return null;
    if (SERVICE[x.item.name]) return null;
    if (x.item.name === "Styled number plates") return "4D gel number plates road legal pair";
    if (/plate delete/i.test(x.item.name)) return null;
    return `${cw} ${EXTRA_QUERY[x.item.name] || x.item.name}`;
  }
  switch (x.id) {
    case "tune": return null;
    case "wrap": return p.paint ? null : `${p.finish} vinyl car wrap film`;
    case "wheels": return `${p.size} inch ${p.finish} alloy wheels ${PCD[c.id] || ""}`.trim();
    case "stripes": return "racing stripes vinyl car";
    case "tint": return "car window tint film";
    default: { const s = typeof SEARCH[x.id] === "function" ? SEARCH[x.id](p) : SEARCH[x.id]; return s ? `${cw} ${s}` : null; }
  }
}
function shops(id, p, c, item) {
  const near = what => ({ name: "Near you", url: `https://www.google.com/maps/search/${q(what)}` });
  const ebay = s => ({ name: "eBay UK", url: `https://www.ebay.co.uk/sch/i.html?_nkw=${q(s)}` });
  const dt = s => ({ name: "Demon Tweeks", url: `https://www.demon-tweeks.com/uk/catalogsearch/result/?q=${q(s)}` });
  const amz = s => ({ name: "Amazon UK", url: `https://www.amazon.co.uk/s?k=${q(s)}` });
  if (item) {
    if (SERVICE[item.name]) return [near(SERVICE[item.name])];
    if (item.name === "Private number plate") return [{ name: "DVLA", url: `https://dvlaregistrations.dvla.gov.uk/search/results.html?search=${q((item.reg || "").replace(/\s/g, ""))}` }];
    if (item.name === "Styled number plates") return [{ name: "Premium Plates", url: "https://www.premiumplates.com/" }, ebay("4D gel number plates road legal")];
    if (/plate delete/i.test(item.name)) return [ebay(carWords(c) + " number plate delete")];
    return [ebay(`${carWords(c)} ${item.name}`), amz(`${c.make} ${c.model.split(" ")[0]} ${item.name}`)];
  }
  const s = typeof SEARCH[id] === "function" ? SEARCH[id](p) : SEARCH[id];
  if (id === "tune") return [near("ECU remap specialist"), dt(`${c.make} ${c.model.split(" ")[0]} remap`)];
  if (id === "wrap") return p.paint ? [near("car body shop respray")] : [near("car wrap shop"), ebay("vinyl car wrap " + p.finish)];
  if (id === "tint") return [{ name: "Halfords", url: "https://www.halfords.com/search?q=window+tinting" }, near("window tinting")];
  if (id === "widebody") return [ebay(`${carWords(c)} ${s}`), near("car body kit fitting")];
  return [dt(`${c.make} ${c.model.split(" ")[0]} ${s}`), ebay(`${carWords(c)} ${s}`)];
}
// Pictures of each part on the 3D car, taken from its best angle (cached per build).
const shots = new Map(); let shotQueue = Promise.resolve();
async function partShot(angle) {
  const V = window.Viewer3D; if (!V || !V.view()) return null;
  const key = JSON.stringify([state.car, state.mods, angle, V.mode()]);
  if (shots.has(key)) return shots.get(key);
  const job = shotQueue.then(async () => {
    const before = V.view();
    if (before.inside) return null; // sitting inside: leave the view alone
    V.setAngle(before.mode === "photo" ? angle - 180 : angle);
    const shot = await V.capture();
    V.setView(before.cam);
    if (!shot || !shot.blob) return null;
    // Crop to the middle of the frame, where the car is, as a small picture.
    const bmp = await createImageBitmap(shot.blob), W = 640, H = 400;
    const cw = bmp.width * 0.62, ch = cw * H / W, c = document.createElement("canvas"); c.width = W; c.height = H;
    c.getContext("2d").drawImage(bmp, (bmp.width - cw) / 2, (bmp.height - ch) / 2 + bmp.height * 0.04, cw, ch, 0, 0, W, H);
    return new Promise(r => c.toBlob(b => r(b && URL.createObjectURL(b)), "image/jpeg", 0.85));
  }).catch(() => null);
  shotQueue = job; shots.set(key, job);
  job.then(url => { if (!url) shots.delete(key); }); // try again next time if it failed
  return job;
}
function cards() {
  const c = car(), out = [];
  for (const id of Object.keys(state.mods).sort((a, b) => MODS[a].order - MODS[b].order)) {
    const p = state.mods[id];
    if (id === "custom") { for (const it of p.items) out.push({ id, item: it, title: it.name + (it.reg ? ` (${it.reg})` : ""), cat: "Extras", price: it.price || 0, text: (it.text || "").replace(/^./, m => m.toUpperCase()), angle: EXTRA_ANGLE[it.name] ?? (/plate/i.test(it.name) ? 215 : 60) }); continue; }
    const info = modInfo(id, p, c) || {};
    out.push({ id, p, title: modLabel(id, p), cat: MODS[id].cat, price: modPrice(id, p, c), text: info.what || "", effect: info.effect || "", angle: PART_ANGLE[id] });
  }
  return out;
}
let cardsKey = "";
function renderParts() {
  const c = car(), list = cards(), key = JSON.stringify([state.car, state.mods]);
  if (key === cardsKey) return; cardsKey = key;
  el("partCards").innerHTML = list.length ? list.map((x, i) => `
    <article class="part-card panel">
      <div class="part-pic" data-i="${i}">${x.angle === undefined ? `<span class="part-unseen">${esc(UNSEEN[x.id] || "Not visible from outside")}</span>` : `<span class="part-loading">Loading picture…</span>`}</div>
      <div class="part-body">
        <div class="part-top"><small>${esc(x.cat)}</small><span class="part-fitted"><b class="mono">${x.price ? fmt(x.price) : "Ask for a quote"}</b><small>typical fitted</small></span></div>
        <h3>${esc(x.title)}</h3>
        ${x.text ? `<p>${esc(x.text)}</p>` : ""}
        <div class="part-product" data-i="${i}" hidden></div>
        <div class="part-shops"><span class="muted small">${x.item && SERVICE[x.item.name] ? "Get it done" : "Buy from"}</span>${shops(x.id, x.p, c, x.item).map(s => `<a class="btn sm" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)} ↗</a>`).join("")}</div>
      </div>
    </article>`).join("") : `<p class="part-none muted">No parts yet. Pick some in step 2 and they'll show here with prices and shops.${lastBuildBtn()}</p>`;
  const parts = buildCost(c, state.mods);
  el("partTotal").hidden = !list.length;
  el("partTotal").innerHTML = `<div><span>${list.length} part${list.length === 1 ? "" : "s"}, typical fitted prices<span data-not-ebay hidden> (not the eBay prices)</span></span><b class="mono">${fmt(parts)}</b></div><div><span>${c.make} ${c.model}, ${c.used ? "used" : "new"} (approx.)</span><b class="mono">${fmt(c.price)}</b></div><div class="grand"><span>Total</span><b class="mono">${fmt(parts + c.price)}</b></div>`;
  partsShown = false; loadShots();
}
// Real products from eBay UK (through the local server, which keeps the eBay keys). null = not available.
const products = new Map(); let ebayNote = "";
// Only ask for parts once the server says eBay is set up (docs/EBAY.md); until then each card shows the 3D car.
let ebayReady = null;
const hasEbay = () => (ebayReady ??= fetch("api/status").then(r => r.json()).then(j => !!j.ebay).catch(() => { ebayReady = null; return false; }));
function findProduct(words) {
  if (!products.has(words)) {
    products.set(words, fetch("api/parts?q=" + encodeURIComponent(words)).then(async r => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { if (j.error) ebayNote = j.error; products.delete(words); return null; }
      return j.items || [];
    }).catch(() => { products.delete(words); return null; }));
  }
  return products.get(words);
}
function showProduct(i, x, items, words) {
  const box = el("partCards").querySelector(`.part-product[data-i="${i}"]`), pic = el("partCards").querySelector(`.part-pic[data-i="${i}"]`);
  if (!box || !items.length) return false;
  const it = items[0], more = `https://www.ebay.co.uk/sch/i.html?_nkw=${q(words)}`;
  if (it.image) { pic.dataset.product = "1"; pic.innerHTML = `<img src="${esc(it.image)}" alt="${esc(it.title)}" referrerpolicy="no-referrer" loading="lazy"><span class="part-chip">eBay listing</span>`; }
  box.hidden = false;
  box.innerHTML = `<a class="part-item" href="${esc(it.url)}" target="_blank" rel="noopener"><span class="part-item-title">${esc(it.title)}</span>
      <span class="part-item-price"><b class="mono">£${it.price.toLocaleString("en-GB",{minimumFractionDigits:2,maximumFractionDigits:2})}</b> <small>part only, on eBay${it.condition ? `, ${esc(it.condition.toLowerCase())}` : ""}</small></span></a>
    <p class="part-item-note muted small">Fitting not included. Check the listing says it fits your car before buying.</p>
    <div class="part-item-links"><a class="btn sm primary" href="${esc(it.url)}" target="_blank" rel="noopener">View this part on eBay ↗</a>
      ${items.length > 1 ? `<a class="btn sm" href="${esc(more)}" target="_blank" rel="noopener">More options ↗</a>` : ""}</div>`;
  return true;
}
// Only fill in the pictures once step 3 is near the screen (the 3D car is then out of sight, so the turning isn't seen).
let partsShown = false;
async function loadShots() {
  if (partsShown || el("flowParts").hidden) return; // only while the Parts & prices step is open
  partsShown = true; ebayNote = "";
  const list = cards(), key = cardsKey, c = car();
  // 1. Real parts first, all at once.
  const live = await hasEbay();
  if (key !== cardsKey) return;
  const done = await Promise.all(list.map(async (x, i) => {
    const words = live && productQuery(x, c); if (!words) return false;
    const items = await findProduct(words);
    return key === cardsKey && items ? showProduct(i, x, items, words) : false;
  }));
  if (key !== cardsKey) return; // the build changed meanwhile
  const notEbay = el("partTotal").querySelector("[data-not-ebay]");
  if (notEbay) notEbay.hidden = !done.some(Boolean); // only needed when eBay prices are on the cards too
  el("partNote").hidden = !ebayNote || ebayNote === "ebay_offline" || ebayNote === "no_ebay_key";
  el("partNote").innerHTML = ebayNote === "ebay_keys"
    ? `<b>eBay didn't accept your keys.</b> Check EBAY_CLIENT_ID and EBAY_CLIENT_SECRET in .env (see docs/EBAY.md), then restart start.bat. Until then the parts are shown on the 3D car.`
    : ebayNote ? `eBay didn't answer just now, so the parts are shown on the 3D car instead.` : "";
  // 2. The 3D car from the right angle for anything without a real part (remaps, paint, or no eBay keys).
  for (const [i, x] of list.entries()) {
    if (done[i] || x.angle === undefined) continue;
    const url = await partShot(x.angle);
    if (key !== cardsKey) return;
    const box = el("partCards").querySelector(`.part-pic[data-i="${i}"]`); if (!box || box.dataset.product) continue;
    // Sitting inside the car (Interior view) the view isn't turned, so say how to get the pictures back;
    // step 3 reloads them each time it opens (go(2) resets partsShown).
    box.innerHTML = url ? `<img src="${url}" alt="${esc(x.title)} on the 3D ${esc(car().model)}"><span class="part-chip">On your 3D car</span>`
      : `<span class="part-unseen">${noShotWhy()}</span>`;
  }
}
// Why a part has no 3D picture. Only the file-opened site (not through start.bat) needs start.bat;
// while the 3D car is still loading say so (viewer3d-ready fills the pictures in), and say plainly if it failed.
function noShotWhy() {
  if (!ON_SERVER) return "Open the site with start.bat to see it in 3D";
  const V = window.Viewer3D;
  if (V?.view?.()?.inside) return "Leave the Interior view in step 2 to see each part on the 3D car";
  if (window.viewer3dFailed) return "Couldn't make this picture: the 3D view didn't load";
  if (!V || !V.view()) return "Loading 3D picture…";
  return "Couldn't make this picture";
}
addEventListener("scroll", () => { if (!partsShown) loadShots(); }, { passive: true });
addEventListener("viewer3d-ready", () => { partsShown = false; loadShots(); });
addEventListener("viewer3d-failed", () => { partsShown = false; loadShots(); });

/* ---------- step 4: your photo with the build, through the free Gemini app ---------- */
// Result pictures, saved as "p:<photo id>|<car>|<instruction>" so each one only shows with its own photo.
// Ones saved before photo ids are just "<car>|<instruction>". They only show with a photo that's also from before.
let results = load(RESULT_KEY, {});
let resultPrefix = { url: "", text: "" }; // the current photo's, worked out once per photo
function photoPrefix() {
  if (resultPrefix.url !== myPhoto.url) resultPrefix = { url: myPhoto.url, text: `p:${myPhoto.id || photoId(myPhoto.url)}|` };
  return resultPrefix.text;
}
// Saved pictures that don't go with the photo in step 1 (all of them when there's no photo).
function otherResults() {
  return Object.keys(results).filter(k => !myPhoto || !(k.startsWith(photoPrefix()) || (!myPhoto.id && !k.startsWith("p:"))));
}
// Deletes pictures from what's saved as well as what's on screen: a picture too big to save is only on screen,
// so saving the on-screen list could fail and leave the deleted ones behind. False if the browser couldn't.
function forgetResults(keys) {
  const kept = load(RESULT_KEY, {});
  const wasSaved = keys.some(k => k in kept);
  keys.forEach(k => delete kept[k]);
  if (wasSaved && !store(RESULT_KEY, kept)) return false;
  results = { ...results };
  keys.forEach(k => delete results[k]);
  return true;
}
function renderSaved() {
  const n = otherResults().length, one = n === 1;
  el("myPhotoSaved").hidden = !n;
  el("myPhotoSavedText").textContent = !n ? ""
    : `${n} AI picture${one ? "" : "s"} you added in step 4 ${one ? "is" : "are"} still saved in this browser${myPhoto ? `, but ${one ? "isn't" : "aren't"} matched to this photo` : ""}. ${one ? "It" : "They"} may show your car and number plate.`;
  el("myPhotoSaved").querySelector("[data-forget]").textContent = one ? "Delete this AI picture" : `Delete these ${n} AI pictures`;
}
// old: the wording before Website #348-#350, only for finding pictures saved under it.
function myPrompt(c, old) {
  return photoPrompt(c, state.mods, "photo", { ownPhoto: true, old }).replace(/^Edit this photo of a /, "Edit this photo of my own ") + "\nIt's a real photo, so keep my car's own details, the number plate area and the surroundings exactly as they are.";
}
function renderMyRender() {
  renderSaved();
  const box = el("myRender"), c = car();
  if (!myPhoto || myPhoto.car !== c.id) {
    box.innerHTML = `<div class="myrender-empty"><p><b>Add a photo of your ${esc(c.make)} ${esc(c.model)} in step 1</b> and your build is added to it here.</p>
      <p class="muted small">No photo? The 3D studio can turn any view of the 3D car into a realistic photo.</p>
      <div class="actions"><button type="button" class="btn primary" data-go="flowCar">Add a photo</button><button type="button" class="btn" data-go3d>Make a photo from 3D</button></div></div>`;
    return;
  }
  const prompt = myPrompt(c), key = photoPrefix() + c.id + "|" + prompt;
  // This build's picture: under this wording, then the old one. Pictures from before photo ids have no prefix.
  const names = [prompt, myPrompt(c, true)].map(p => c.id + "|" + p);
  const places = [...names.map(n => photoPrefix() + n), ...(myPhoto.id ? [] : names)];
  const shown = places.find(k => results[k]) || key, result = results[shown];
  // With nothing to change there's no instruction to send, but a picture saved under the old wording still shows.
  const canMake = photoParts(state.mods, { ownPhoto: true }).length > 0;
  if (!canMake && !result) {
    box.innerHTML = `<div class="myrender-empty"><p><b>Add a part you can see first</b> (wheels, a colour, a drop, a spoiler…) in step 2. Engine parts don't change the look, and this picture keeps your own number plates.</p></div>`;
    return;
  }
  box.innerHTML = `
    <div class="myrender-compare${result ? "" : " solo"}">
      <figure><img src="${myPhoto.url}" alt="Your car now"><figcaption>Now</figcaption></figure>
      ${result ? `<figure><img src="${result}" alt="Your car with your build (AI impression)"><figcaption>With your build · AI impression</figcaption></figure>` : ""}
    </div>
    ${canMake ? `<ol class="myrender-steps">
      <li><a class="btn sm" download="my-car.jpg" href="${myPhoto.url}">Download your photo</a></li>
      <li><button type="button" class="btn sm" data-copy>Copy the AI instruction</button> <span class="muted small" data-copied hidden>Copied</span></li>
      <li><a class="btn sm" href="https://gemini.google.com/app" target="_blank" rel="noopener">Open Gemini ↗</a> Attach your photo, paste the instruction and send.</li>
      <li><button type="button" class="btn sm primary" data-pick>${result ? "Replace the result" : "Add the result"}</button>${result ? ` <button type="button" class="btn sm ghost" data-drop>Remove this picture</button>` : ""}<input type="file" accept="image/png,image/jpeg,image/webp" hidden tabindex="-1" aria-hidden="true"> Download Gemini's picture and choose it here.</li>
    </ol>
    <details><summary>See the instruction</summary><textarea readonly rows="9"></textarea></details>`
      : `<div class="actions"><button type="button" class="btn sm ghost" data-drop>Remove this picture</button></div>`}
    <p class="muted small" data-msg aria-live="polite">${!canMake ? "You added this picture for this build before. To make a new one, add a part you can see in step 2." : result ? "Change your build and the steps start again for the new look. This build's picture stays saved." : "Free. Gemini makes the picture; it's an AI impression, so details may differ from real parts."}</p>`;
  box.querySelector("[data-drop]")?.addEventListener("click", () => {
    if (!forgetResults([shown])) { box.querySelector("[data-msg]").textContent = "This browser couldn't delete the picture. Please try again."; return; }
    const older = places.some(k => results[k]);
    renderMyRender();
    const m = box.querySelector("[data-msg]");
    if (m) m.textContent = older ? "Picture removed. This is an older picture you added for this build." : "Picture removed. Your photo and build are unchanged.";
    const next = box.querySelector("[data-pick]") || box.querySelector("button"); if (next) next.focus();
  });
  if (!canMake) return;
  box.querySelector("textarea").value = prompt;
  box.querySelector("[data-copy]").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(prompt); } catch (e) { const t = box.querySelector("textarea"); box.querySelector("details").open = true; t.select(); document.execCommand("copy"); }
    box.querySelector("[data-copied]").hidden = false;
  });
  const file = box.querySelector("input[type=file]");
  box.querySelector("[data-pick]").addEventListener("click", () => file.click());
  file.addEventListener("change", async () => {
    const f = file.files[0]; if (!f) return;
    let pic;
    try { pic = await shrink(f); } catch (err) { box.querySelector("[data-msg]").textContent = err.message; return; }
    // This build's picture goes last (newest); keep the newest few only, so the browser's storage doesn't fill up.
    const rest = { ...results }; delete rest[key]; delete rest[shown];
    results = { ...rest, [key]: pic };
    const keys = Object.keys(results); while (keys.length > 6) delete results[keys.shift()];
    // If storage is still full, drop the oldest saved pictures until this one fits.
    let saved = store(RESULT_KEY, results);
    while (!saved && keys.length > 1) { delete results[keys.shift()]; saved = store(RESULT_KEY, results); }
    renderMyRender();
    if (!saved) {
      // Even on its own it won't fit: show it now, keep the older saved pictures, and say so.
      const kept = load(RESULT_KEY, {});
      results = { ...kept, [key]: pic };
      renderSaved();
      const m = el("myRender").querySelector("[data-msg]");
      if (m) m.textContent = "Shown for now, but this browser couldn't keep it for next time.";
    }
  });
}
el("myRender").addEventListener("click", e => {
  const go = e.target.closest("[data-go]"); if (go) showStep(stepIds.indexOf(go.dataset.go), true, true);
  if (e.target.closest("[data-go3d]")) { showStep(1, true, true); const b = document.querySelector('[data-spin="photo"]'); if (b && !b.hidden) setTimeout(() => b.click(), 600); }
});

/* ---------- keep the steps in line with the build ---------- */
const baseRenderInfo = renderInfo;
renderInfo = function () { baseRenderInfo.apply(this, arguments); update(); };
let lastPromptKey = "";
function update() {
  renderParts();
  const k = JSON.stringify([state.car, state.mods, !!myPhoto]);
  if (k !== lastPromptKey) { lastPromptKey = k; renderMyPhoto(); }
}
// A shared build link opens on step 2, where the 3D car and the "opened from a link" message are (Website #335).
// It isn't saved as the remembered step unless the visitor then changes step themselves.
const linkBuild = window.fromBuildLink && state.mods && Object.keys(state.mods).length > 0;
update(); showStep(linkBuild ? 1 : step, false, false, !linkBuild); stepForHash();
})();
