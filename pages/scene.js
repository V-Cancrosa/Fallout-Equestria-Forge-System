// Sceny Stajni: Przed Wrotami → Przedsionek → Atrium → pomieszczenia. Adres (#atrium, #korytarz…) wybiera scenę, więc działa
// przycisk „wstecz” w przeglądarce i można podać link prosto do pomieszczenia.
(function () {
  "use strict";
  var root = document.documentElement, body = document.body;
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- język ----------
  var pick = function (l) { root.dataset.lang = l; root.lang = l; try { localStorage.setItem("foe-lang", l); } catch (e) {} label(); };
  document.querySelectorAll("[data-set-lang]").forEach(function (b) { b.addEventListener("click", function () { pick(b.dataset.setLang); }); });

  // ---------- kopiowanie Manifest URL ----------
  document.querySelectorAll("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = document.getElementById(b.dataset.copy).textContent;
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { b.classList.add("done"); setTimeout(function () { b.classList.remove("done"); }, 1500); });
    });
  });

  // ---------- sceny ----------
  var scenes = {};
  document.querySelectorAll(".scene").forEach(function (s) { scenes[s.id] = s; });
  // stare kotwice z przewijanej strony
  var alias = { "": "gate", top: "gate", door: "gate", map: "atrium", install: "terminal", features: "korytarz", credits: "galeria", office: "biuro", screens: "biuro" };
  // dokąd prowadzi „wstecz”: wrota ← przedsionek ← atrium ← pomieszczenia
  var up = { terminal: "gate", atrium: "terminal" };
  var current = null, pinOrigin = null, lastRoom = null;
  var loc = document.querySelector(".hud-loc"), back = document.querySelector("[data-back]"), backT = back.querySelector(".hud-back-t");
  var cinematicBusy = false;
  ["vestibule-arrival.webp", "atrium-arrival.webp"].forEach(function (file) { var im = new Image(); im.src = "img/sceny/intro/" + file; });
  var dived = false;   // przejście „w głąb” obrazu już zagrane, scena tylko się podmienia

  function label() {
    if (!current) return;
    var l = root.dataset.lang === "pl" ? "pl" : "en";
    var nm = function (sc) { return sc ? sc.dataset["name" + (l === "pl" ? "Pl" : "En")] || "" : ""; };
    loc.textContent = nm(current);
    backT.textContent = nm(scenes[up[current.id] || "atrium"]);
    document.title = (current.id === "gate" ? "" : loc.textContent + " · ") + "Fallout: Equestria Role-Playing Game for Foundry VTT";
  }

  function idFromHash() {
    var h = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (alias[h] !== undefined) h = alias[h];
    return scenes[h] ? h : "gate";
  }

  function show(id) {
    var next = scenes[id];
    if (!next || next === current) return;
    var prev = current;
    current = next;
    body.dataset.scene = id;
    back.setAttribute("href", "#" + (up[id] || "atrium"));
    label();
    Object.keys(scenes).forEach(function (k) { scenes[k].inert = scenes[k] !== next; });
    if (id === "gate") scenes.gate.classList.remove("opening");

    if (prev && dived) {
      dived = false;
      var held = window.StableIntro && window.StableIntro.isHolding();
      if (held) { prev.classList.add("cinema-arrival"); next.classList.add("cinema-arrival"); }
      prev.classList.remove("on", "diving"); next.classList.add("on");
      if (held) { void next.offsetWidth; window.StableIntro.release(); requestAnimationFrame(function () { prev.classList.remove("cinema-arrival"); next.classList.remove("cinema-arrival"); }); }
      prev.querySelectorAll(".pic").forEach(function (p) { p.style.transformOrigin = ""; });
    } else if (prev && !still) {
      var toRoom = prev.id === "atrium" && id !== "gate" && id !== "terminal";
      if (toRoom && pinOrigin) prev.style.transformOrigin = pinOrigin;
      prev.classList.add(toRoom ? "leave-in" : "leave-out");
      prev.classList.remove("on");
      setTimeout(function () { prev.classList.remove("leave-in", "leave-out"); prev.style.transformOrigin = ""; }, 650);
      if (id === "atrium" && scenes[prev.id].classList.contains("room") && pinOrigin) next.style.transformOrigin = pinOrigin;
      next.classList.add("enter");
      if (id === "atrium" && next.style.transformOrigin) next.style.transform = "scale(2.2)";
      void next.offsetWidth;
      next.classList.add("on");
      requestAnimationFrame(function () { requestAnimationFrame(function () { next.classList.remove("enter"); next.style.transform = ""; }); });
      setTimeout(function () { next.style.transformOrigin = ""; }, 700);
    } else {
      if (prev) prev.classList.remove("on");
      next.classList.add("on");
    }
    if (next.classList.contains("room")) lastRoom = id;
    if (next.classList.contains("room")) drawRoom(next);
    if (next.classList.contains("pic-scene")) aim(next);
    if (id === "korytarz") corridor.start(); else corridor.stop();
    var focusEl = next.querySelector(id === "gate" ? ".door" : id === "terminal" ? ".v-screen" : id === "atrium" ? ".spot" : "h1, h2, .c-nav button");
    if (focusEl && prev && !(held && id === "atrium")) { focusEl.setAttribute("tabindex", focusEl.getAttribute("tabindex") || "-1"); try { focusEl.focus({ preventScroll: true }); } catch (e) {} }
  }

  window.addEventListener("hashchange", function () { show(idFromHash()); });

  // punkt, w który „wjeżdża” kamera z mapy
  document.querySelectorAll(".room-pin").forEach(function (a) {
    a.addEventListener("click", function () {
      if (a.closest(".pic-scene")) return;
      var r = a.getBoundingClientRect();
      pinOrigin = (r.left + r.width / 2) + "px " + (r.top + r.height / 2) + "px";
    });
  });

  // ---------- sceny z obrazem: punkty na obrazie, „wejście w głąb” ----------
  // Obraz ma stałe proporcje 16:9 i wypełnia ekran (część się przycina, środek w --fx/--fy).
  // Na ekranie pionowym obraz ma wysokość ekranu i przewija się w bok palcem.
  var tall = window.matchMedia ? matchMedia("(max-aspect-ratio: 1/1)") : { matches: false };
  function aim(sc) {
    var w = sc.querySelector(".pic-wrap"), p = sc.querySelector(".pic");
    if (!w || !p) return;
    var fx = parseFloat(getComputedStyle(p).getPropertyValue("--fx")) || 0.5;
    w.scrollLeft = tall.matches ? Math.max(0, p.offsetWidth * fx - w.clientWidth / 2) : 0;
  }
  window.addEventListener("resize", function () { if (current && current.classList.contains("pic-scene")) aim(current); });

  function dive(spot, href) {
    var sc = spot.closest(".scene"), p = sc.querySelector(".pic");
    if (cinematicBusy) return;
    if (sc.id === "terminal" && href === "#atrium" && !sc.classList.contains("cleared")) { sc.querySelector("[data-to-screen]").click(); return; }
    if (still || dived) { location.hash = href; return; }
    var clips = sc.id === "gate" && href === "#terminal" ? ["gate", "tunnel", "vestibule"] : sc.id === "terminal" && href === "#atrium" ? ["atrium"] : null;
    if (clips && window.StableIntro) {
      var startHash = location.hash;
      cinematicBusy = true;
      window.StableIntro.play(clips, { hold: true }).then(function (result) {
        cinematicBusy = false;
        if (result === "cancelled" || location.hash !== startHash) { window.StableIntro.release(); return; }
        dived = true; location.hash = href;
      });
      return;
    }
    var r = spot.getBoundingClientRect(), pr = p.getBoundingClientRect();
    p.style.transformOrigin = (r.left + r.width / 2 - pr.left) + "px " + (r.top + r.height / 2 - pr.top) + "px";
    pinOrigin = (r.left + r.width / 2) + "px " + (r.top + r.height / 2) + "px";
    sc.classList.add("diving", sc.id === "gate" ? "opening" : "walking");
    dived = true;
    setTimeout(function () { sc.classList.remove("opening", "walking"); location.hash = href; }, sc.id === "gate" ? 1500 : 800);
  }
  document.querySelectorAll(".pic-scene a.spot").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); if (!dived) dive(a, a.getAttribute("href")); });
  });
  // Wydruk mieszkańca i wejście przez wewnętrzne wrota uruchamiają tę samą animację.
  document.querySelectorAll("#terminal .v-go").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); if (!dived) dive(scenes.terminal.querySelector(".spot-door"), a.getAttribute("href")); });
  });
  // W pionie małe punkty są dodatkowo dostępne jako kompaktowa lista.
  var directory = scenes.atrium.querySelector(".atrium-directory");
  var namesPL = { biuro:"Biuro Nadzorcy", korytarz:"Korytarz", galeria:"Galeria Założycieli", warsztat:"Warsztat", archiwum:"Archiwum", lacznosc:"Łączność", reaktor:"Reaktor", terminal:"Przedsionek" };
  if (directory) scenes.atrium.querySelectorAll("a.room-pin").forEach(function (spot) {
    var a = document.createElement("a"); a.href = spot.getAttribute("href");
    ["en", "pl"].forEach(function (l) { var t = document.createElement("span"); t.dataset.l = l; t.textContent = l === "en" ? spot.querySelector("b").textContent : namesPL[a.hash.slice(1)]; a.appendChild(t); });
    a.addEventListener("click", function(e) { e.preventDefault(); dive(spot, a.getAttribute("href")); });
    directory.appendChild(a);
  });
  // pukanie: terminal przy wrotach otwiera te same wrota
  var gate = scenes.gate, door = gate.querySelector(".door");
  gate.querySelectorAll("[data-knock]").forEach(function (k) { k.addEventListener("click", function (e) { e.preventDefault(); e.stopImmediatePropagation(); if (!dived) dive(door, "#terminal"); }); });

  // Esc: z pomieszczenia do atrium
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("#biuro dialog[open]")) return;
    if (corridor.closeupOpen()) { corridor.closeup(false); return; }
    if (current && current.classList.contains("room")) location.hash = "#atrium";
  });

  // ---------- pokoje: rama w perspektywie ----------
  var NS = "http://www.w3.org/2000/svg";
  function drawRoom(room) {
    if (room.id === "biuro") return; // illustrated office has its own responsive layout
    var W = innerWidth, H = room.clientHeight || innerHeight, narrow = W < 700;
    var l = Math.round(W * (narrow ? 0.035 : 0.11)), r = l;
    var t = Math.round(Math.max(52, H * (narrow ? 0.075 : 0.1)));
    var b = Math.round(Math.max(56, H * (room.id === "warsztat" ? 0.24 : narrow ? 0.09 : 0.17)));
    var deep = room.id === "terminal";            // przedsionek: długi korytarz, tylna ściana daleko
    if (deep) { l = r = Math.round(W * (narrow ? 0.3 : 0.38)); t = Math.round(H * 0.3); b = Math.round(H * 0.36); }
    var bk = room.querySelector(".back");
    if (!deep) { bk.style.left = l + "px"; bk.style.right = r + "px"; bk.style.top = t + "px"; bk.style.bottom = b + "px"; }
    var x0 = l, x1 = W - r, y0 = t, y1 = H - b, p = [];
    var lerp = function (a, c, k) { return a + (c - a) * k; };
    var line = function (ax, ay, bx, by, cls) { p.push('<line x1="' + ax.toFixed(1) + '" y1="' + ay.toFixed(1) + '" x2="' + bx.toFixed(1) + '" y2="' + by.toFixed(1) + '"' + (cls ? ' class="' + cls + '"' : "") + "/>"); };
    var poly = function (pts, cls) { p.push('<polygon class="' + cls + '" points="' + pts.map(function (v) { return Math.round(v); }).join(" ") + '"/>'); };
    // płaszczyzny: sufit, ściany boczne, podłoga
    poly([0, 0, W, 0, x1, y0, x0, y0], "ceil");
    poly([0, 0, x0, y0, x0, y1, 0, H], "wall-l");
    poly([W, 0, x1, y0, x1, y1, W, H], "wall-r");
    poly([0, H, W, H, x1, y1, x0, y1], "flr");
    // narożniki
    line(0, 0, x0, y0); line(W, 0, x1, y0); line(0, H, x0, y1); line(W, H, x1, y1);
    // głębokość: kolejne „ramy” coraz gęściej ku tylnej ścianie
    var ks = [0.3, 0.52, 0.68, 0.8, 0.89];
    ks.forEach(function (k, i) {
      var lx = lerp(0, x0, k), rx = lerp(W, x1, k), ty = lerp(0, y0, k), by = lerp(H, y1, k);
      line(lx, ty, lx, by, "d"); line(rx, ty, rx, by, "d");          // kolumny na ścianach
      line(lx, by, rx, by, "f");                                     // płyty podłogi
      if (i % 2 === 0) {                                             // lampy na suficie
        var k2 = Math.min(0.97, k + 0.07), cx = W / 2, w1 = (rx - lx) * 0.12, w2 = (lerp(W, x1, k2) - lerp(0, x0, k2)) * 0.12;
        p.push('<polygon class="lamp" points="' + [cx - w1, ty, cx + w1, ty, cx + w2, lerp(0, y0, k2), cx - w2, lerp(0, y0, k2)].map(function (v) { return v.toFixed(1); }).join(" ") + '"/>');
      }
    });
    // podłużne linie podłogi i rury na ścianach
    for (var i = 1; i < 6; i++) line(W * i / 6, H, lerp(x0, x1, i / 6), y1, "f");
    [0.22, 0.27].forEach(function (h) { line(0, H * h, x0, lerp(y0, y1, h), "pipe"); line(W, H * h, x1, lerp(y0, y1, h), "pipe"); });
    if (deep) {
      // żółta linia na podłodze i wewnętrzne wrota na końcu korytarza
      poly([W / 2 - W * 0.035, H, W / 2 + W * 0.035, H, W / 2 + 4, y1, W / 2 - 4, y1], "yline");
    }
    p.push('<rect class="bw" x="' + x0 + '" y="' + y0 + '" width="' + (x1 - x0) + '" height="' + (y1 - y0) + '"/>');
    // światło lamp na tylnej ścianie
    p.push('<rect class="glow" x="' + x0 + '" y="' + y0 + '" width="' + (x1 - x0) + '" height="' + (y1 - y0) + '"/>');
    var svg = '<svg xmlns="' + NS + '" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" aria-hidden="true"><defs><radialGradient id="roomglow" cx=".5" cy="0" r=".8"><stop offset="0" stop-color="#fff3c4" stop-opacity=".35"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient></defs><g fill="none" stroke="currentColor" stroke-width="2">' + p.join("") + "</g></svg>";
    if (deep) {
      var cx = W / 2, cy = (y0 + y1) / 2, rr = Math.min(x1 - x0, y1 - y0) * 0.38;
      svg = svg.replace("</g></svg>", '<circle class="idoor" cx="' + cx + '" cy="' + cy + '" r="' + rr.toFixed(1) + '"/><circle class="idoor-in" cx="' + cx + '" cy="' + cy + '" r="' + (rr * 0.7).toFixed(1) + '"/><path class="idoor-in" d="M' + (cx - rr * 0.45) + " " + cy + " h" + rr * 0.9 + " M" + cx + " " + (cy - rr * 0.45) + " v" + rr * 0.9 + '"/></g></svg>');
    }
    room.querySelector(".room-frame").innerHTML = svg;
  }
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { if (current && current.classList.contains("room")) drawRoom(current); corridor.layout(); }, 120); });

  // ---------- korytarz ----------
  var corridor = (function () {
    var sec = scenes.korytarz, stage = sec.querySelector(".c-stage"), world = sec.querySelector(".c-world");
    var left = sec.querySelector(".c-left"), right = sec.querySelector(".c-right");
    var src = Array.prototype.slice.call(sec.querySelectorAll(".c-posters .poster"));
    var nav = sec.querySelector(".c-nav"), box = sec.querySelector(".closeup"), card = sec.querySelector(".closeup-card");
    var L = 4200, P = 900, START = 450, GAP = 520, FIRST = 1100;
    var cam = 0, target = 0, raf = 0, running = false, wall = [], btns = [];
    var depth = function (i) { return FIRST + i * GAP; };
    L = Math.max(L, depth(src.length - 1) + 700);

    src.forEach(function (art, i) {
      var w = document.createElement("div");
      w.className = "wposter";
      var h = art.querySelector("h3").cloneNode(true), para = art.querySelector("p:not(.aside)");
      w.appendChild(h);
      if (para) w.appendChild(para.cloneNode(true));
      w.style[i % 2 ? "right" : "left"] = depth(i) + "px";
      w.addEventListener("click", function () { visit(i); });
      (i % 2 ? right : left).appendChild(w);
      wall.push(w);
      var b = document.createElement("button");
      b.type = "button"; b.innerHTML = art.querySelector("h3").innerHTML;
      b.addEventListener("click", function () { visit(i); });
      nav.appendChild(b); btns.push(b);
    });

    // telefon / wąski ekran: zamiast korytarza 3D (zbyt ściśnięty, migał) klatka schodowa w dół,
    // przewijana zwykłym palcem; plakaty wiszą płasko na podestach, czytelne bez przybliżania
    var narrowQ = window.matchMedia ? matchMedia("(max-width: 760px), (max-aspect-ratio: 4/5)") : { matches: false };
    var stairs = document.createElement("div"), landings = [];
    stairs.className = "c-stairs";
    var NS = "http://www.w3.org/2000/svg";
    function flight(k) {
      var f = document.createElement("div"); f.className = "st-flight" + (k % 2 ? " st-r" : ""); f.setAttribute("aria-hidden", "true");
      var d = "M0 0", n = 9, i;
      for (i = 0; i < n; i++) d += " h" + (300 / n).toFixed(2) + " v" + (110 / n).toFixed(2);
      var posts = ""; for (i = 1; i < n; i += 2) { var x = (i + 0.5) * 300 / n, y = (i + 1) * 110 / n; posts += '<line x1="' + x.toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + (y - 30).toFixed(1) + '"/>'; }
      f.innerHTML = '<svg xmlns="' + NS + '" viewBox="0 -34 300 146" preserveAspectRatio="none"><path class="st-mass" d="' + d + ' L300 112 L0 112 Z"/><path class="st-edge" d="' + d + '"/><g class="st-rail">' + posts + '<line x1="0" y1="-30" x2="300" y2="80"/></g></svg>';
      return f;
    }
    var head = document.createElement("p"); head.className = "st-head";
    head.innerHTML = '<span data-l="en">Stairwell B · down to the Hall of Founders</span><span data-l="pl">Klatka schodowa B · w dół do Galerii Założycieli</span>';
    stairs.appendChild(head);
    src.forEach(function (art, i) {
      stairs.appendChild(flight(i));
      var land = document.createElement("section"); land.className = "st-landing";
      var lvl = document.createElement("span"); lvl.className = "st-lvl"; lvl.textContent = "−" + (i + 1);
      land.appendChild(lvl); land.appendChild(art.cloneNode(true));
      stairs.appendChild(land); landings.push(land);
    });
    stairs.appendChild(flight(src.length));
    var exit = sec.querySelector(".c-door").cloneNode(true); exit.className = "st-door"; exit.removeAttribute("tabindex");
    stairs.appendChild(exit);
    sec.appendChild(stairs);
    function stairMode() { return narrowQ.matches; }
    function setMode() {
      sec.classList.toggle("stairs", stairMode());
      if (running) { if (stairMode()) { if (raf) cancelAnimationFrame(raf); raf = 0; } else if (!still && !raf) raf = requestAnimationFrame(tick); }
    }
    if (narrowQ.addEventListener) narrowQ.addEventListener("change", setMode); else if (narrowQ.addListener) narrowQ.addListener(setMode);
    setMode();

    function layout() {
      var W = innerWidth, H = sec.clientHeight || innerHeight;
      P = Math.round(Math.max(650, H * 1.05));
      var cw = Math.round(Math.min(W, H * 1.35));
      sec.style.setProperty("--P", P + "px"); sec.style.setProperty("--cw", cw + "px"); sec.style.setProperty("--L", L + "px");
      START = Math.round(P * 0.55);
      clamp(); apply();
    }
    function max() { return L - P * 0.9; }
    function clamp() { target = Math.max(START, Math.min(max(), target)); }
    function apply() {
      world.style.setProperty("--cam", cam.toFixed(1) + "px");
      // im dalej, tym ciemniej; najbliższy plakat przed nami podświetlony w spisie
      var best = -1, bestD = 1e9;
      wall.forEach(function (w, i) {
        var ahead = depth(i) - cam;
        w.style.visibility = ahead < -260 ? "hidden" : "";
        w.style.filter = "brightness(" + Math.max(0.35, Math.min(1, 1.2 - ahead / 3000)).toFixed(2) + ")";
        if (ahead > -100 && ahead < bestD) { bestD = ahead; best = i; }
      });
      btns.forEach(function (b, i) { b.classList.toggle("near", i === best); });
    }
    function tick() {
      var d = target - cam;
      cam += Math.abs(d) < 0.5 ? d : d * 0.12;
      apply();
      raf = running ? requestAnimationFrame(tick) : 0;
    }
    function walk(dz) { target += dz; clamp(); if (still) { cam = target; apply(); } }
    function visit(i) {
      if (stairMode()) { landings[i].scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" }); return; }
      target = depth(i) - P * 0.75; clamp();
      if (still) { cam = target; apply(); }
      setTimeout(function () { closeup(true, i); }, still ? 0 : 650);
    }
    function closeup(open, i) {
      if (open) {
        card.innerHTML = ""; card.appendChild(src[i].cloneNode(true));
        box.hidden = false; box.querySelector(".closeup-x").focus({ preventScroll: true });
      } else if (!box.hidden) { box.hidden = true; if (btns.length) btns[0].parentNode.querySelector(".near") && btns[0].parentNode.querySelector(".near").focus({ preventScroll: true }); }
    }
    box.addEventListener("click", function (e) { if (e.target === box || e.target.closest(".closeup-x")) closeup(false); });
    sec.querySelectorAll("[data-walk]").forEach(function (b) { b.addEventListener("click", function () { walk(+b.dataset.walk * 450); }); });
    sec.addEventListener("wheel", function (e) { if (!box.hidden || stairMode()) return; e.preventDefault(); walk(e.deltaY * (e.deltaMode ? 40 : 1.4)); }, { passive: false });
    var ty = null;
    sec.addEventListener("touchstart", function (e) { ty = e.touches[0].clientY; }, { passive: true });
    sec.addEventListener("touchmove", function (e) { if (ty === null || !box.hidden || stairMode()) return; var y = e.touches[0].clientY; walk((ty - y) * 3); ty = y; }, { passive: true });
    document.addEventListener("keydown", function (e) {
      if (!running || !box.hidden || stairMode()) return;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "PageDown") { walk(350); e.preventDefault(); }
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "PageUp") { walk(-350); e.preventDefault(); }
    });

    return {
      layout: layout,
      start: function () { if (running) return; running = true; layout(); if (cam < START) { cam = still ? START : 0; target = START; } apply(); if (!still && !stairMode()) raf = requestAnimationFrame(tick); },
      stop: function () { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; closeup(false); },
      closeup: closeup,
      closeupOpen: function () { return !box.hidden; }
    };
  })();

  // ---------- start ----------
  var saved = null; try { saved = localStorage.getItem("foe-lang"); } catch (e) {}
  pick(saved === "pl" ? "pl" : "en");   // domyślnie po angielsku; polski tylko z wyboru (przycisk PL)
  show(idFromHash());
})();
