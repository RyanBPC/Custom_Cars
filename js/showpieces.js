/* One standout feature per page, each based on something from the car world (docs/DESIGN.md):
   Garage = race to 62 mph, Price list = workshop job card, Journal = dashboard lights, Test drive = rev counter.
   (Home's gear gate is in home.js; the road sign on About is only CSS.) */
"use strict";
(function () {
  const el = id => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion:reduce)");

  /* ---------- Garage: race to 62 mph ----------
     Every car leaves together and crosses the line at its own claimed 0-62 time, in real seconds. */
  (function () {
    const box = el("race"); if (!box) return;
    const LENGTH = { golf: 4.29, bmw440i: 4.64, fiesta: 3.92 }; // metres (approximate), so the cars are drawn to scale
    const longest = Math.max(...Object.values(LENGTH));
    const cars = CARS.filter(c => c.model3d && LENGTH[c.id]);
    const slowest = Math.max(...cars.map(c => c.t62));
    box.innerHTML = `<div class="race-head"><div><h2 id="raceTitle">Race to 62&nbsp;mph</h2><p>Standard cars, in real time. Each one crosses the line at its claimed 0–62 time.</p></div>
      <button class="btn primary" type="button" id="raceGo">Start the race</button></div>
      <ol class="race-lanes" aria-labelledby="raceTitle">${cars.map(c => `<li class="lane" data-car="${c.id}"><div class="lane-info"><b translate="no">${c.make} ${c.model}</b><span class="lane-time">0.0&nbsp;s</span><span class="lane-place"></span></div>
        <div class="lane-track"><div class="lane-car" style="--len:${(LENGTH[c.id] / longest).toFixed(3)}"><img src="photos/garage/side-${c.id}.webp" width="800" height="280" alt="" decoding="async"></div></div></li>`).join("")}</ol>
      <p class="visually-hidden" id="raceSay" role="status"></p>`;
    const lanes = cars.map(c => {
      const li = box.querySelector(`[data-car="${c.id}"]`);
      return { c, car: li.querySelector(".lane-car"), time: li.querySelector(".lane-time"), place: li.querySelector(".lane-place"), li };
    });
    // No side picture (e.g. the public copy)? Draw the car instead.
    lanes.forEach(l => {
      const img = l.car.querySelector("img"), draw = () => { l.car.innerHTML = carSVG(l.c, {}, { uid: "race" + l.c.id }); };
      img.addEventListener("error", draw, { once: true });
      if (img.complete && !img.naturalWidth) draw();
    });
    const go = el("raceGo"), order = [...lanes].sort((a, b) => a.c.t62 - b.c.t62), places = ["1st", "2nd", "3rd"];
    let frame = 0, start = 0;
    function draw(t) {
      lanes.forEach(l => {
        const k = Math.min(1, t / l.c.t62), done = k >= 1;
        l.car.style.setProperty("--p", Math.pow(k, 1.6).toFixed(4)); // builds speed, so it covers more ground later on
        l.time.textContent = Math.min(t, l.c.t62).toFixed(1) + " s";
        l.li.classList.toggle("done", done);
        l.place.textContent = done ? places[order.indexOf(l)] || "" : "";
      });
    }
    function finish() {
      frame = 0; draw(slowest); go.textContent = "Race again";
      el("raceSay").textContent = order.map((l, i) => `${places[i]}: ${l.c.make} ${l.c.model}, ${l.c.t62.toFixed(1)} seconds`).join(". ") + ".";
    }
    function stop() { cancelAnimationFrame(frame); frame = 0; draw(0); go.textContent = "Start the race"; }
    function tick(now) {
      const t = (now - start) / 1000;
      if (t >= slowest) return finish();
      draw(t); frame = requestAnimationFrame(tick);
    }
    go.addEventListener("click", () => {
      if (frame) { stop(); el("raceSay").textContent = "Race stopped."; return; }
      if (calm.matches) return finish(); // less motion: straight to the result
      el("raceSay").textContent = "Race started."; go.textContent = "Stop the race";
      draw(0); start = performance.now(); frame = requestAnimationFrame(tick);
    });
    addEventListener("hashchange", () => { if (frame && !box.offsetParent) stop(); });
  })();

  /* ---------- Price list: workshop job card (the parts on your car, with the same names and prices as the build sheet) ---------- */
  window.renderJobCard = function () {
    const list = el("jobParts"); if (!list) return;
    const c = car(), rows = [];
    Object.keys(state.mods).forEach(id => {
      const p = state.mods[id], price = modPrice(id, p, c), items = id === "custom" && Array.isArray(p.items) ? p.items : null;
      // Extra parts get a line each, as long as their prices add up to the same total.
      if (items && items.reduce((a, i) => a + (+i.price || 0), 0) === price) items.forEach(i => rows.push([i.name, +i.price || 0]));
      else rows.push([modLabel(id, p), price]);
    });
    el("jobCar").textContent = `${c.make} ${c.model}`;
    el("jobPlate").textContent = privateReg(state.mods) || state.plate || (typeof carReg === "function" ? carReg(c) : "") || "";
    el("jobPlate").hidden = !el("jobPlate").textContent;
    list.replaceChildren(...rows.map(([name, price]) => {
      const li = document.createElement("li"), n = document.createElement("span"), v = document.createElement("span");
      n.textContent = name; v.textContent = fmt(price); li.append(n, v); return li;
    }));
    list.hidden = !rows.length;
    el("jobTotal").textContent = fmt(buildCost(c, state.mods));
  };
  renderJobCard();
  const jobLink = el("jobCard");
  if (jobLink) jobLink.addEventListener("click", e => { if (e.target.closest('a[href="#build"]')) window.seeBuild?.(); });

  /* ---------- Journal: dashboard lights ----------
     Each topic is a light. Press one to switch it on and see only those guides. */
  const ICON = {
    "All": ["", '<path d="M4 17.5a9 9 0 1 1 16 0M12 14l4-5"/><circle cx="12" cy="14" r="1.2"/>'],
    "Getting started": ["green", '<circle cx="7.5" cy="12" r="4"/><path d="M11.5 12H21M18 12v3.5M15 12v2.500"/>'],
    "Legal": ["amber", '<path d="M12 3.500 22 20.500H2Z"/><path d="M12 10v5M12 17.600v.2"/>'],
    "Insurance": ["red", '<path d="M12 2.800 20 6v5.500c0 5-3.400 8.300-8 9.800-4.600-1.500-8-4.800-8-9.800V6Z"/><path d="m8.500 12 2.500 2.500 4.500-5"/>'],
    "Performance": ["amber", '<path d="M5 9h3l2-2h5l2 3h2V8.500h2v8h-2V15h-1l-2 3H9l-2-2H5ZM2.500 9.500v6M2.500 12.500H5M12.500 7V4.500M10 4.500h5"/>'],
    "Suspension": ["amber", '<path d="M12 2v3M8 5h8M8 8l8 2M8 11.500l8 2M8 15l8 2M8 19.500h8M12 19.500V22"/>'],
    "Wheels": ["amber", '<path d="M7 4c-3 4-3 9-.5 13.500M17 4c3 4 3 9 .5 13.500M5 20.500h14M8 17.500v3M12 17.500v3M16 17.500v3M12 7v5M12 14.800v.2"/>'],
    "Styling": ["blue", '<path d="M12 3c4 5 6.500 8 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 11 8 8 12 3Z"/><path d="M9 15.500a3 3 0 0 0 3 2.700"/>']
  };
  const topicOf = p => (p.m.split("·")[1] || "").trim();
  const svg = t => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${(ICON[t] || ICON.All)[1]}</svg>`;
  const light = t => `<span class="light ${(ICON[t] || ICON.All)[0]} on">${svg(t)}</span>`;
  (function () {
    const dash = el("dash"), cards = [...document.querySelectorAll("#posts > .post")];
    if (!dash || cards.length !== POSTS.length) return;
    cards.forEach((card, i) => { card.dataset.topic = topicOf(POSTS[i]); card.insertAdjacentHTML("afterbegin", light(card.dataset.topic)); });
    document.querySelectorAll("#guideGrid .guide-card").forEach(a => {
      const p = POSTS.find(x => a.getAttribute("href") === "#journal/" + x.id); if (p) a.insertAdjacentHTML("afterbegin", light(topicOf(p)));
    });
    const topics = ["All", ...Object.keys(ICON).filter(t => t !== "All" && cards.some(c => c.dataset.topic === t))];
    const count = t => cards.filter(c => t === "All" || c.dataset.topic === t).length;
    dash.innerHTML = topics.map(t => `<button type="button" data-topic="${t}" aria-pressed="${t === "All"}"><span class="light ${ICON[t][0]}">${svg(t)}</span><span>${t === "All" ? "All guides" : t}</span></button>`).join("");
    function pick(t, say) {
      dash.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.topic === t)));
      cards.forEach(c => { c.hidden = t !== "All" && c.dataset.topic !== t; });
      const n = count(t);
      if (say) el("dashSay").textContent = t === "All" ? `Showing all ${n} guides` : `Showing ${n} ${t.toLowerCase()} ${n === 1 ? "guide" : "guides"}`;
    }
    dash.addEventListener("click", e => {
      const b = e.target.closest("[data-topic]"); if (!b) return;
      pick(b.getAttribute("aria-pressed") === "true" ? "All" : b.dataset.topic, true); // press a lit light again to switch it off
    });
    // A link straight to a guide always shows it, whatever light is on. (This runs before the router opens the guide.)
    const reveal = () => {
      const m = location.hash.match(/^#journal\/(.+)$/), d = m && el("guide-" + m[1]), card = d && d.closest(".post");
      if (card && card.hidden) pick("All", false);
    };
    addEventListener("hashchange", reveal);
    // Like turning the key: the first time the dashboard is seen, every light comes on for a moment, then goes out.
    if (!calm.matches && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => {
        if (!es.some(x => x.isIntersecting)) return;
        io.disconnect(); dash.classList.add("check"); setTimeout(() => dash.classList.remove("check"), 1100);
      }, { threshold: .6 });
      io.observe(dash);
    }
  })();

  /* ---------- Test drive: rev counter ---------- */
  (function () {
    const face = el("dialFace"), needle = el("dialNeedle"); if (!face || !needle) return;
    const C = 120, R = 104, FROM = 150, SWEEP = 240;
    let red = 0, max = 8000, shown = -1;
    const at = (deg, r) => { const a = deg * Math.PI / 180; return [(C + r * Math.cos(a)).toFixed(1), (C + r * Math.sin(a)).toFixed(1)]; };
    const deg = rpm => FROM + SWEEP * Math.min(1, Math.max(0, rpm / max));
    const arc = (a, b, r) => `M${at(a, r)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${at(b, r)}`;
    function drawFace(line) {
      red = line; max = Math.ceil((line + 500) / 1000) * 1000;
      let s = `<path class="dial-arc" d="${arc(FROM, FROM + SWEEP, R)}"/><path class="dial-red" d="${arc(deg(red), FROM + SWEEP, R)}"/>`;
      for (let v = 0; v <= max; v += 500) {
        const big = v % 1000 === 0, d = deg(v);
        s += `<path class="dial-tick${v >= red ? " hot" : ""}${big ? " big" : ""}" d="M${at(d, R - 5)}L${at(d, R - (big ? 17 : 11))}"/>`;
        if (big) { const [x, y] = at(d, R - 29); s += `<text class="dial-num${v >= red ? " hot" : ""}" x="${x}" y="${y}">${v / 1000}</text>`; }
      }
      face.innerHTML = s; shown = -1;
    }
    const turn = rpm => `rotate(${deg(rpm).toFixed(1)}deg)`;
    // Called by the test drive as the revs change.
    window.dialTo = rpm => {
      const line = car().redline || 7000;
      if (line !== red) drawFace(line);
      const v = Math.round(rpm / 10) * 10; if (v === shown) return;
      shown = v; needle.style.transform = turn(v);
    };
    dialTo(0);
    // Starting the engine sweeps the needle round and back, like a real dashboard.
    el("engineBtn").addEventListener("click", () => {
      needle.getAnimations().forEach(a => a.cancel());
      if (drv.running && !calm.matches) needle.animate([{ transform: turn(0) }, { transform: turn(max), offset: .5 }, { transform: turn(900) }], { duration: 1100, easing: "ease-in-out" });
    });
  })();
})();
