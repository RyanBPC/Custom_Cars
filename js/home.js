/* Home page: the hero picture and the gallery of ready-made builds. Clicking a card opens the Build
   page with that car and its parts already fitted. */
(function () {
  const photo = b => `photos/builds/${b.id}.jpg`;
  // A card's picture: the build's photo, or the drawn car if the photo hasn't been made.
  // Cards use a small 800 px copy (photos/builds/thumbs/) so the home page loads fast; the hero keeps the full photo.
  const thumb = b => `photos/builds/thumbs/${b.id}.jpg`;
  // Website #202: hidden like the photo cards (alt=""), the card text names the build.
  // Website #201: draw the build's own parts (wheels, drop, spoiler...), not a plain stock car.
  const drawn = b => { const c = CARS.find(x => x.id === b.car);
    let mods = {}; try { mods = buildMods(b); } catch (e) { mods = {}; }
    return `<div class="drawn">${carSVG(c, mods, { uid: "h" + Math.random().toString(36).slice(2, 7), hidden: true })}</div>`; };
  // photo: false in builds.js = no photo made yet, so draw the car straight away instead of two failed loads.
  const art = b => b.photo === false ? drawn(b)
    : `<img src="${thumb(b)}" srcset="${thumb(b)} 800w, ${photo(b)} 1920w" sizes="(min-width:760px) 600px, 92vw" alt="" loading="lazy" width="800" height="450" data-full="${photo(b)}" data-car="${b.car}">`;
  window.addEventListener("error", e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.closest("#buildGrid, #popGrid") || !img.dataset.car) return;
    // No small copy? Try the full photo once before falling back to the drawn car.
    if (img.dataset.full) { const full = img.dataset.full; delete img.dataset.full; img.removeAttribute("srcset"); img.src = full; return; }
    const cardEl = img.closest("[data-build]"), b = cardEl && BUILDS.find(x => x.id === cardEl.dataset.build);
    img.outerHTML = drawn(b || { car: img.dataset.car, text: "" });
  }, true);

  // Short names for the Models filter and the "Build your own" card.
  const POPULAR = ["track", "bmw-msport", "fiesta-fresh"];
  const SHORT = { golf: "Golf GTI", bmw440i: "BMW 440i", fiesta: "Fiesta" };
  const shortName = id => SHORT[id] || CARS.find(c => c.id === id).model;
  // Website #157: each card is an <article> with its name as a heading and one real "Build this" button,
  // so screen readers hear a short button name; the whole card stays clickable for mouse users.
  const own = `<article class="build-card own" data-build="" data-car="golf"><div class="art"><span class="plus" aria-hidden="true">+</span></div>
    <div class="body"><h3><b>Build your own</b></h3><span id="ownCarText">Start from a stock ${shortName("golf")} and choose every part.</span><button type="button" class="btn primary sm build-this">Start from stock</button></div></article>`;
  // Rough fitted price of a build, worked out from its own text the same way "Build this" fits it,
  // on a throwaway copy (the real car, parts and chat are put back untouched).
  // The parts a build's text fits, on a throwaway copy (shared by the price and the drawn fallback picture).
  function buildMods(b) {
    const c = CARS.find(x => x.id === b.car), keep = { car: state.car, mods: state.mods };
    try {
      state.car = b.car; state.mods = {};
      const plan = (b.text && localPlan(b.text)) || {}, mods = {};
      (Array.isArray(plan.apply) ? plan.apply : []).forEach(a => { if (a && MODS[a.id]) mods[a.id] = sanitize(a.id, a.params, c); });
      return sanitizeAll(mods, c);
    } finally { state.car = keep.car; state.mods = keep.mods; }
  }
  // Each build's price is worked out once, then reused by its cards and by the "Sort by" box.
  const prices = new Map();
  function buildPrice(b) {
    if (!prices.has(b.id)) {
      try { prices.set(b.id, buildCost(CARS.find(x => x.id === b.car), buildMods(b))); } catch (e) { prices.set(b.id, 0); }
    }
    return prices.get(b.id);
  }
  const priceLine = b => { const v = buildPrice(b); return v > 0 ? `<span class="price">About £${(Math.round(v / 100) * 100).toLocaleString("en-GB")} fitted</span>` : ""; };
  const grid = document.getElementById("buildGrid");
  const card = b => {
    const c = CARS.find(x => x.id === b.car);
    return `<article class="build-card" data-build="${b.id}" data-car="${b.car}"><div class="art">${art(b)}</div>
      <div class="body"><h3><b>${b.name}</b></h3><span>${c.make} ${c.model}</span>${priceLine(b)}<ul class="tags" aria-label="Parts">${b.tags.map(t => `<li>${t}</li>`).join("")}</ul><button type="button" class="btn primary sm build-this" aria-label="Build this: ${b.name}">Build this</button></div></article>`;
  };
  // Models is a showroom: one full-width heading per car (its name and real figures), then that car's builds.
  const band = id => {
    const c = CARS.find(x => x.id === id);
    return `<div class="car-band" data-car="${id}"><h2 translate="no">${shortName(id)}</h2><p><b>${c.hp}&nbsp;hp</b> <b>0–62&nbsp;mph in ${c.t62}&nbsp;s</b> <b>Insurance group ${c.insuranceGroup}</b></p></div>`;
  };
  grid.innerHTML = own + [...new Set(BUILDS.map(b => b.car))].map(id => band(id) + BUILDS.filter(b => b.car === id).map(card).join("")).join("");
  // Home page "Popular builds" (Website #123): one build per car, same cards as the Models page.
  const popGrid = document.getElementById("popGrid");
  if (popGrid) popGrid.innerHTML = POPULAR.map(id => BUILDS.find(b => b.id === id)).filter(Boolean).map(card).join("");
  // Home "Know before you mod" (Website #262): three Journal guides, built from POSTS so they stay in step.
  const guideGrid = document.getElementById("guideGrid");
  if (guideGrid && typeof POSTS !== "undefined") guideGrid.innerHTML = ["first-mods", "tint", "mot"].map(id => POSTS.find(p => p.id === id)).filter(Boolean)
    .map(p => `<li><a class="guide-card" href="#journal/${p.id}"><span class="meta">${p.m}</span><b>${p.t}</b><span>${p.s}</span></a></li>`).join("");

  // Models filter: All / one button per car that has builds. "Build your own" stays and follows the chosen car.
  const filter = document.getElementById("buildFilter");
  const carIds = [...new Set(BUILDS.map(b => b.car))];
  const chip = (id, label, n) => `<button type="button" data-filter="${id}" aria-pressed="${id ? "false" : "true"}">${label} <small>${n}</small></button>`;
  filter.innerHTML = chip("", "All cars", BUILDS.length) + carIds.map(id => chip(id, shortName(id), BUILDS.filter(b => b.car === id).length)).join("");
  filter.addEventListener("click", e => {
    const btn = e.target.closest("[data-filter]"); if (!btn) return;
    const pick = btn.dataset.filter;
    filter.querySelectorAll("[data-filter]").forEach(x => x.setAttribute("aria-pressed", String(x === btn)));
    grid.querySelectorAll(".build-card:not(.own), .car-band").forEach(card => { card.hidden = !!pick && card.dataset.car !== pick; });
    const ownCar = pick || "golf";
    grid.querySelector(".build-card.own").dataset.car = ownCar;
    document.getElementById("ownCarText").textContent = `Start from a stock ${shortName(ownCar)} and choose every part.`;
    sayCount();
  });
  // Website #187: tell screen readers how many builds are showing now, like the Garage tabs do.
  const sort = document.getElementById("buildSort");
  function sayCount() {
    const say = document.getElementById("buildCount"); if (!say) return;
    const pick = filter.querySelector('[aria-pressed="true"]').dataset.filter;
    const n = pick ? BUILDS.filter(b => b.car === pick).length : BUILDS.length;
    const order = !sort || !sort.value ? "" : sort.value === "up" ? ", price low to high" : ", price high to low";
    say.textContent = (pick ? `Showing ${n} ${shortName(pick)} ${n === 1 ? "build" : "builds"}` : `Showing all ${n} builds`) + order;
  }
  // Website #304: order the builds by price. The same cards are moved, so the car filter and loaded photos stay.
  // By price the list runs across all cars, so the per-car headings are hidden until "Featured" is picked again.
  const featured = [...grid.children];
  function sortBuilds() {
    const dir = sort.value === "up" ? 1 : sort.value === "down" ? -1 : 0;
    const price = el => buildPrice(BUILDS.find(b => b.id === el.dataset.build));
    const cards = featured.filter(el => el.matches(".build-card:not(.own)"));
    grid.classList.toggle("priced", !!dir);
    grid.append(...(dir ? [...cards].sort((a, b) => dir * (price(a) - price(b))) : featured.slice(1)));
    sayCount();
  }
  if (sort) { sort.addEventListener("change", sortBuilds); if (sort.value) sortBuilds(); }

  const hero = BUILDS.find(b => b.id === HERO_BUILD);
  const heroBox = document.getElementById("hero"), heroImg = document.getElementById("heroImg");
  // No gear-gate pictures (e.g. the public copy, which leaves out renders of the 3D models): use the normal hero
  // photo instead, then the full photo, then no photo at all.
  const heroTries = [`photos/builds/hero/${hero.id}.jpg`, photo(hero)];
  function heroFallback() {
    heroBox.classList.remove("has-gate");
    document.getElementById("shift").hidden = true;
    const next = heroTries.shift();
    if (next) { heroImg.alt = hero.name; heroImg.src = next; }
    else document.getElementById("home").classList.add("no-photo");
  }
  heroImg.addEventListener("error", () => { if (!heroImg.src.includes("/shift/") || heroBox.classList.contains("has-gate")) heroFallback(); });
  if (heroImg.complete && !heroImg.naturalWidth && heroBox.classList.contains("has-gate")) heroFallback();

  function openBuild(id, ownCar) {
    const b = BUILDS.find(x => x.id === id);
    const carId = b ? b.car : ownCar || "golf";
    // A plate we looked up belongs to its car, so it doesn't follow you onto a different one.
    if (state.plateCar && state.plateCar !== carId) clearPlate();
    if (state.car !== carId || Object.keys(state.mods).length) switchCar(carId, false);
    if (typeof hideAi3d === "function") hideAi3d();
    if (b) { applyPlan(localPlan(b.text), b.text); addAI(`This is the ${b.name}. Change anything you like: just tell me.`); }
    goTab("build"); window.seeBuild?.();
    if (b && b.angle != null) aimAt(b.angle);
  }
  // Turns the 3D view so the build's headline parts face you (e.g. the GT wing from behind).
  // The 3D car may only start loading now (it loads when you point at a card), and the camera snaps back to the
  // front when a setting finishes loading, so the wanted angle is remembered for a while and applied again each
  // time the view resets ("viewer3d-camreset"). Turning the car yourself, going inside or opening another build
  // forgets it, so it never fights you.
  let wantAngle = null, aimTimer = 0;
  const forgetAim = () => { wantAngle = null; clearTimeout(aimTimer); };
  function aimAt(deg) {
    forgetAim();
    const want = wantAngle = { deg, car: state.car, until: Date.now() + 20000 };
    (function aim() {
      if (wantAngle !== want || Date.now() > want.until || state.car !== want.car) return;
      const v = window.Viewer3D;
      if (v && v.inside && v.inside()) { forgetAim(); return; } // you went inside: leave the view alone
      if (!v || !v.view()) { aimTimer = setTimeout(aim, 200); return; }
      v.setAngle(deg);
    })();
  }
  addEventListener("viewer3d-camreset", () => {
    const want = wantAngle; if (!want) return;
    if (Date.now() > want.until || state.car !== want.car) { forgetAim(); return; } // timed out, or you picked another car
    setTimeout(() => { const v = window.Viewer3D; if (wantAngle !== want || !v || !v.view()) return; if (v.inside()) forgetAim(); else v.setAngle(want.deg); }, 0);
  });
  const view3d = document.getElementById("viewer3d");
  if (view3d) ["pointerdown", "wheel", "keydown"].forEach(t => view3d.addEventListener(t, forgetAim, { passive: true }));
  ["buildGrid", "popGrid"].forEach(id => { const g = document.getElementById(id); if (g) g.addEventListener("click", e => { const c = e.target.closest("[data-build]"); if (c) openBuild(c.dataset.build, c.dataset.car); }); });
  // "Build yours" keeps whatever you're already building.
  document.getElementById("heroStart").addEventListener("click", () => goTab("build"));
  // Welcome back: saved builds (Website #67) live under the build sheet on the Build page, so a returning
  // visitor landing on Home gets a pointer to them. Same key and checks as loadMyBuilds() in studio.js.
  const back = document.getElementById("heroBack");
  function showBack() {
    let n = 0;
    try { const a = JSON.parse(localStorage.getItem("customizacions.mybuilds") || "[]");
      if (Array.isArray(a)) n = a.filter(b => b && b.mods && typeof b.mods === "object" && CARS.some(c => c.id === b.car)).length; } catch (e) { n = 0; }
    back.hidden = !n;
    if (n) back.innerHTML = `Welcome back: you have ${n} saved build${n === 1 ? "" : "s"}. <a href="#build" id="heroBackLink">Open My builds</a>`;
  }
  showBack();
  window.addEventListener("hashchange", () => { if (document.getElementById("home").offsetParent) showBack(); });
  back.addEventListener("click", e => {
    if (!e.target.closest("#heroBackLink")) return;
    e.preventDefault(); goTab("build");
    setTimeout(() => {
      const box = document.getElementById("myBuilds"); if (!box || box.hidden) return;
      box.scrollIntoView({ behavior: "smooth", block: "center" });
      const first = box.querySelector("button"); if (first) first.focus({ preventScroll: true });
    }, 120);
  });
  /* The gear gate: neutral is the standard car and each gear adds one part (SHIFT_BUILD in builds.js).
     Parts are fitted one step at a time, so each gear costs exactly what its label says. */
  (function () {
    const c = CARS.find(x => x.id === SHIFT_BUILD.car), steps = SHIFT_BUILD.steps;
    const knob = document.getElementById("gateKnob"), radios = [...document.querySelectorAll("#shift input[name=gear]")];
    const src = n => `photos/builds/shift/${SHIFT_BUILD.car}-${n}.jpg`;
    const gbp = n => "£" + n.toLocaleString("en-GB");
    const calm = matchMedia("(prefers-reduced-motion:reduce)");
    const alt = n => `3D model of a ${c.make} ${c.model}, ` + (n ? "with " + steps.slice(1, n + 1).map(s => s.name.toLowerCase()).join(", ") : "standard");
    function modsAt(n) {
      const m = {};
      steps.slice(1, n + 1).forEach(s => {
        const plan = localPlan(s.text) || {};
        (Array.isArray(plan.apply) ? plan.apply : []).forEach(a => { if (a && MODS[a.id]) m[a.id] = sanitize(a.id, a.params, c); });
      });
      return sanitizeAll(m, c);
    }
    // Worked out with a standard Golf picked; your own car and build are put back untouched.
    let table = null;
    function plans() {
      if (!table) {
        const keep = { car: state.car, mods: state.mods };
        try { state.car = c.id; state.mods = {}; table = steps.map((s, i) => { const mods = modsAt(i); return { mods, cost: buildCost(c, mods) }; }); }
        finally { state.car = keep.car; state.mods = keep.mods; }
      }
      return table;
    }
    const spot = n => { const st = radios.find(r => +r.value === n).parentElement.style; return [st.getPropertyValue("--x") * 64, st.getPropertyValue("--y") * 48]; };
    const move = ([x, y]) => `translate(${x}px,${y}px)`;
    let gear = 0, turn = 0, timer = 0, stopped = false;
    knob.style.transform = move(spot(0));
    // The lever follows the slots: out of the old gear, across neutral, into the new one.
    // A new pick part-way through carries on from wherever the lever is.
    function moveKnob(n) {
      const to = spot(n), at = new DOMMatrixReadOnly(getComputedStyle(knob).transform);
      knob.getAnimations().forEach(a => a.cancel());
      knob.style.transform = move(to);
      if (!calm.matches && knob.offsetParent) {
        knob.animate([[at.m41, at.m42], [at.m41, 48], [to[0], 48], to].map(p => ({ transform: move(p) })), { duration: 380, easing: "ease-in-out" });
      }
      knob.textContent = n || "N";
    }
    // Two stacked pictures fade between gears; only the latest pick counts.
    async function showPic(n) {
      const t = ++turn, pics = [...document.querySelectorAll(".hero-pics img")];
      const now = pics.find(i => i.classList.contains("on")), next = pics.find(i => i !== now);
      const ready = new Image(); ready.src = src(n);
      try { await ready.decode(); } catch (e) { return; }
      if (t !== turn || !heroBox.classList.contains("has-gate")) return;
      next.src = src(n); next.hidden = false;
      try { await next.decode(); } catch (e) { /* replaced by a newer pick */ }
      if (t !== turn) return;
      next.alt = alt(n); next.classList.add("on");
      now.classList.remove("on"); now.alt = "";
    }
    function shiftTo(n, byUser) {
      gear = n;
      radios.forEach(r => { r.checked = +r.value === n; });
      moveKnob(n); showPic(n);
      const total = plans()[n].cost, add = n ? total - plans()[n - 1].cost : 0;
      document.getElementById("shiftPart").textContent = steps[n].name;
      document.getElementById("shiftCost").textContent = n ? `${gbp(total)} fitted so far (this part ${gbp(add)})` : "No parts fitted yet";
      if (byUser) document.getElementById("shiftSay").textContent = n ? `Gear ${n}: ${steps[n].name}. ${gbp(total)} fitted so far.` : "Neutral: standard car, no parts fitted.";
    }
    radios.forEach(r => r.setAttribute("aria-label", +r.value ? `Gear ${r.value}: ${steps[r.value].name}` : "Neutral: standard car"));
    // A browser can remember the last gear across a reload; always start in neutral, like the picture.
    radios.forEach(r => { r.checked = r.value === "0"; });
    if (heroBox.classList.contains("has-gate")) heroImg.alt = alt(0);
    const stop = () => { stopped = true; clearTimeout(timer); };
    ["pointerdown", "keydown", "wheel", "hashchange"].forEach(ev => addEventListener(ev, stop, { passive: true, once: true }));
    document.getElementById("shift").addEventListener("change", e => {
      if (e.target.name !== "gear") return;
      stop(); shiftTo(+e.target.value, true);
    });
    document.getElementById("shiftOpen").addEventListener("click", () => {
      stop();
      const mods = JSON.parse(JSON.stringify(plans()[gear].mods));
      // A plate we looked up belongs to its car, so it doesn't follow you onto a different one.
      if (state.plateCar && state.plateCar !== c.id) clearPlate();
      if (state.car !== c.id || Object.keys(state.mods).length) switchCar(c.id, false); // keeps an undo of your old build
      if (typeof hideAi3d === "function") hideAi3d();
      if (gear) {
        state.mods = mods; commit({}, Object.keys(mods));
        addAI(`This Golf has: ${steps.slice(1, gear + 1).map(s => s.name).join(", ")}. Change anything you like: just tell me.`);
      }
      goTab("build"); window.seeBuild?.(); aimAt(SHIFT_BUILD.angle);
    });
    // Once per page load, when every picture is ready, the car shifts up from neutral to sixth (about 4 seconds).
    // Any click, key or scroll stops it, and it never runs if you've asked for less motion.
    async function intro() {
      if (!heroBox.classList.contains("has-gate") || !heroBox.offsetParent) return;
      const ok = await Promise.all(steps.slice(1).map((s, i) => { const im = new Image(); im.src = src(i + 1); return im.decode().then(() => true, () => false); }));
      if (ok.includes(false) || calm.matches) return;
      (function up(n) {
        if (stopped || document.hidden || n >= steps.length) return;
        timer = setTimeout(() => { if (stopped || document.hidden) return; shiftTo(n, false); up(n + 1); }, 680);
      })(1);
    }
    if (document.readyState === "complete") intro(); else addEventListener("load", intro, { once: true });
  })();

  // "Try saying..." examples under the hero: open Build and send the phrase through the chat parser,
  // the same way the Price list and Journal Try buttons do.
  document.querySelector("#home .try-box").addEventListener("click", e => {
    const b = e.target.closest("[data-home-try]"); if (!b) return;
    const ph = b.dataset.homeTry;
    if (typeof hideAi3d === "function") hideAi3d();
    goTab("build"); window.seeBuild?.(); applyPlan(localPlan(ph), ph);
  });
})();
