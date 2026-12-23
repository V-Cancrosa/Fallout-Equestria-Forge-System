// Przedsionek: korytarz dekontaminacyjny. Stable-Buck na ekranie i strażnik pytają o imię i rasę,
// po dekontaminacji terminal drukuje kartę mieszkańca z instrukcją instalacji. Kartę można pobrać (.txt),
// udostępnić albo wydrukować. Rasy pochodzą z danych systemu (races.json budowany z module/creation-data.mjs).
(function () {
  "use strict";
  var root = document.documentElement, body = document.body;
  var sec = document.getElementById("terminal");
  if (!sec) return;
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var buckSay = sec.querySelector("#buck-say"), guardSay = sec.querySelector("#guard-say");
  var input = sec.querySelector(".v-input"), bar = sec.querySelector(".v-bar"), paper = sec.querySelector(".v-paper");
  var printout = sec.querySelector("#printout"), actions = sec.querySelector(".v-actions"), plaque = sec.querySelector(".v-plaque");
  var art = sec.querySelector(".pic > img"), cleanArt = new Image();
  cleanArt.src = "img/sceny/intro/vestibule-clean.webp";
  var consoleToggle = sec.querySelector("[data-console-toggle]");
  function collapse(value) { sec.classList.toggle("console-collapsed", value); consoleToggle.setAttribute("aria-expanded", String(!value)); consoleToggle.querySelector("span").textContent = value ? "▴" : "▾"; }
  consoleToggle.addEventListener("click", function () { collapse(!sec.classList.contains("console-collapsed")); });
  var KEY = "foe-resident";
  var races = null, state = {}, timers = [], typing = 0, deconRun = 0;

  var L = function () { return root.dataset.lang === "pl" ? "pl" : "en"; };
  var TXT = {
    en: {
      hello: "Welcome to Stable-Tec! I'm Stable-Buck, your friendly entry assistant. Before the inner door opens, please state your name.",
      g_hello: "Nice and slow. Stay on the yellow line.",
      name_ph: "your name", ok: "Confirm",
      ask_race: "{n}! A splendid name. And what kind of creature are you?",
      g_race: "No hiding wings under that coat. I'm checking.",
      decon: "Starting decontamination. Please hold your breath in three… two… one…",
      g_decon: "Hold still.",
      done: "Squeaky clean! Printing your resident papers now.",
      g_done: "Papers. Keep them on you at all times, {n}.",
      back: "Our records say this terminal knows you. Is that you, {n}?",
      g_back: "Hooves where I can see them. Well?",
      reprint: "Yes, it's me", someone: "No, someone else",
      g_weird: "A {r}? Weird. But okay.",
      poke: ["Eyes on the terminal, not on me.", "Don't tap the glass.", "The door opens when Stable-Buck says so.", "Move along. Yellow line."],
      copied: "COPIED ✓", tear: "click to tear off and copy",
      noraces: "Records unavailable. The race register could not be loaded.",
      shared: "Copied to clipboard.",
      card: "STABLE-TEC · RESIDENT PAPERS", no: "No.", name: "Name", race: "Race", date: "Date",
      notes: "Notes", inst: "How to get in (Foundry VTT)", stamp: "DECONTAMINATED",
      foot: "Unofficial fan system · free · non-commercial"
    },
    pl: {
      hello: "Witaj w Stable-Tec! Jestem Stable-Buck, twój przyjazny asystent wejścia. Zanim otworzą się wewnętrzne drzwi, podaj swoje imię.",
      g_hello: "Powoli. Trzymaj się żółtej linii.",
      name_ph: "twoje imię", ok: "Zatwierdź",
      ask_race: "{n}! Wspaniałe imię. A jakim stworzeniem jesteś?",
      g_race: "I bez chowania skrzydeł pod płaszczem. Sprawdzam.",
      decon: "Rozpoczynam dekontaminację. Proszę wstrzymać oddech za trzy… dwa… jeden…",
      g_decon: "Nie ruszaj się.",
      done: "Czyściutko! Drukuję twoje papiery mieszkańca.",
      g_done: "Papiery. Noś je zawsze przy sobie, {n}.",
      back: "W kartotece tego terminala już ktoś jest. Czy to ty, {n}?",
      g_back: "Kopyta tak, żebym je widział. No i?",
      reprint: "Tak, to ja", someone: "Nie, ktoś inny",
      g_weird: "{r}? Dziwne. Ale okej.",
      poke: ["Patrz na terminal, nie na mnie.", "Nie stukaj w szybę.", "Wrota otwierają się, kiedy Stable-Buck tak powie.", "Przejdź dalej. Żółta linia."],
      copied: "SKOPIOWANO ✓", tear: "kliknij, by oderwać i skopiować",
      noraces: "Brak dostępu do kartoteki. Nie udało się wczytać rejestru ras.",
      shared: "Skopiowano do schowka.",
      card: "STABLE-TEC · PAPIERY MIESZKAŃCA", no: "Nr", name: "Imię", race: "Rasa", date: "Data",
      notes: "Uwagi", inst: "Jak wejść (Foundry VTT)", stamp: "ODKAŻONO",
      foot: "Nieoficjalny system fanowski · darmowy · niekomercyjny"
    }
  };
  var tr = function (k, n) { return (TXT[L()][k] || k).replace("{n}", n || "").replace("{r}", n || ""); };
  // kucyki (z alikornami i nietoperzami), gryfy, psy piaskowe, bawoły i osły to dla ochrony codzienność
  var USUAL = /^(earth|unicorn|peg|bat|alicorn|griffin|sanddog|buffalo|donkey)/;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var later = function (fn, ms) { timers.push(setTimeout(fn, still ? 0 : ms)); };
  var clear = function () { timers.forEach(clearTimeout); timers = []; clearInterval(typing); };

  function say(el, text, done) {
    clearInterval(typing);
    if (still) { el.textContent = text; if (done) done(); return; }
    var i = 0; el.textContent = "";
    typing = setInterval(function () {
      i += 2; el.textContent = text.slice(0, i);
      if (i >= text.length) { clearInterval(typing); if (done) done(); }
    }, 22);
    sec.classList.add("talking"); later(function () { sec.classList.remove("talking"); }, text.length * 11 + 200);
  }
  function guard(text) {
    sec.classList.remove("talking-g"); void sec.offsetWidth; sec.classList.add("talking-g");
    sec.querySelectorAll("[data-guard-say]").forEach(function (el) { el.textContent = text; });
    guardSay.classList.remove("pop"); void guardSay.offsetWidth; guardSay.classList.add("pop");
  }

  function loadRaces() {
    if (races) return Promise.resolve(races);
    return fetch("races.json").then(function (r) { if (!r.ok) throw r; return r.json(); }).then(function (d) { races = d.races; return races; });
  }

  function reset() {
    deconRun++; clear(); input.innerHTML = ""; bar.hidden = true; paper.hidden = true; actions.hidden = true;
    sec.classList.remove("deconning", "printing", "cleared");
    art.src = "img/sceny/intro/vestibule-arrival.webp";
    actions.querySelector("[data-act=paper]").setAttribute("aria-expanded", "false");
  }

  function askName() {
    reset(); collapse(false);
    say(buckSay, tr("hello"), function () {
      input.innerHTML = '<form class="v-name"><input type="text" maxlength="40" autocomplete="nickname" required placeholder="' + esc(tr("name_ph")) + '"><button type="submit">' + esc(tr("ok")) + "</button></form>";
      var f = input.querySelector("form"), i = f.querySelector("input");
      // Nie wysuwaj klawiatury automatycznie po filmie.
      f.addEventListener("submit", function (e) { e.preventDefault(); var v = i.value.trim(); if (!v) return; state.name = v; askRace(); });
    });
    guard(tr("g_hello"));
  }

  function askRace() {
    input.innerHTML = "";
    say(buckSay, tr("ask_race", state.name), function () {
      loadRaces().then(function (rs) {
        input.innerHTML = '<div class="v-races">' + rs.map(function (r, k) { return '<button type="button" data-k="' + k + '" title="' + esc(r[L()].desc) + '">' + esc(r[L()].label) + "</button>"; }).join("") + "</div>";
        input.querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { var r = rs[+b.dataset.k]; state.race = r.key; decon(USUAL.test(r.key) ? "" : r[L()].label.replace(/\s*[—(].*$/, "")); }); });
      }).catch(function () { input.innerHTML = '<p class="v-err">' + esc(tr("noraces")) + "</p>"; });
    });
    later(function () { guard(tr("g_race")); }, 600);
  }

  function decon(weird) {
    input.innerHTML = "";
    guard(weird ? tr("g_weird", weird) : tr("g_decon"));
    say(buckSay, tr("decon"));
    sec.classList.add("deconning"); bar.hidden = false;
    bar.firstElementChild.style.animation = "none"; void bar.offsetWidth; bar.firstElementChild.style.animation = "";
    var run = ++deconRun;
    function complete() {
      if (run !== deconRun || body.dataset.scene !== "terminal") { if (window.StableIntro) window.StableIntro.release(); return; }
      sec.classList.remove("deconning"); bar.hidden = true;
      try { localStorage.setItem(KEY, JSON.stringify({ name: state.name, race: state.race, no: serial(state.name), date: new Date().toISOString().slice(0, 10) })); } catch (e) {}
      print();
      if (window.StableIntro) window.StableIntro.release();
    }
    if (!still && window.StableIntro) window.StableIntro.play(["decon"], { hold: true }).then(function (result) { if (result !== "cancelled") complete(); });
    else later(complete, 3200);
  }

  function serial(n) { var h = 7; for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 100000; return "ST-" + String(h).padStart(5, "0"); }

  function saved() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }

  // treść karty: wspólna dla wydruku na ekranie i pliku .txt
  function card() {
    var s = saved() || {}, r = (races || []).filter(function (x) { return x.key === s.race; })[0], l = L();
    var tpl = document.getElementById("install-tpl").content;
    var steps = Array.prototype.map.call(tpl.querySelectorAll("ol > li"), function (li) {
      var c = li.cloneNode(true); c.querySelectorAll("[data-l]").forEach(function (x) { if (x.dataset.l !== l) x.remove(); });
      c.querySelectorAll("button, .copy").forEach(function (x) { x.remove(); });
      return c.textContent.replace(/\s+/g, " ").trim();
    });
    return { s: s, r: r ? r[l] : null, steps: steps, manifest: tpl.querySelector("#manifest").textContent.trim() };
  }

  function print() {
    var c = card(), s = c.s, r = c.r;
    say(buckSay, tr("done"));
    guard(tr("g_done", s.name));
    printout.innerHTML =
      '<header><svg aria-hidden="true"><use href="#stabletec"/></svg><b>' + esc(tr("card")) + "</b></header>" +
      "<dl><dt>" + tr("no") + "</dt><dd>" + esc(s.no || "") + "</dd><dt>" + tr("name") + "</dt><dd>" + esc(s.name || "") + "</dd>" +
      "<dt>" + tr("race") + "</dt><dd>" + esc(r ? r.label : "—") + "</dd><dt>" + tr("date") + "</dt><dd>" + esc(s.date || "") + "</dd></dl>" +
      (r ? "<p>" + esc(r.desc) + "</p>" + (r.notes.length ? "<h4>" + tr("notes") + "</h4><ul>" + r.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>" : "") : "") +
      '<p class="p-stamp">' + tr("stamp") + "</p><footer>" + tr("foot") + "</footer>";
    art.src = cleanArt.src; sec.classList.add("cleared");
    paper.hidden = true; actions.hidden = false;
  }

  function text() {
    var c = card(), s = c.s, r = c.r, line = "=".repeat(44);
    var out = [line, tr("card"), line, tr("no") + ": " + (s.no || ""), tr("name") + ": " + (s.name || ""), tr("race") + ": " + (r ? r.label : "-"), tr("date") + ": " + (s.date || ""), ""];
    if (r) { out.push(r.desc, ""); if (r.notes.length) { out.push(tr("notes") + ":"); r.notes.forEach(function (n) { out.push(" - " + n); }); out.push(""); } }
    out.push(tr("inst") + ":"); c.steps.forEach(function (x, i) { out.push(" " + (i + 1) + ". " + x); if (i === 1) out.push("    " + c.manifest); });
    out.push("", "[ " + tr("stamp") + " ]", tr("foot"), location.href.split("#")[0]);
    return out.join("\n");
  }

  // kupon z Manifest URL: kliknięcie odrywa wierzchnią warstwę i kopiuje adres
  plaque.addEventListener("click", function (e) {
    var top = e.target.closest(".c-top, .c-under"); if (!top) return;
    var cp = top.closest(".coupon"), url = card().manifest;
    if (navigator.clipboard) navigator.clipboard.writeText(url).catch(function () {});
    cp.classList.remove("torn"); void cp.offsetWidth; cp.classList.add("torn");
  });

  actions.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"); if (!b) return;
    var act = b.dataset.act, t = text(), s = saved() || {};
    if (act === "paper") { paper.hidden = !paper.hidden; b.setAttribute("aria-expanded", String(!paper.hidden)); if (!paper.hidden) paper.scrollIntoView({block:"nearest"}); }
    else if (act === "txt") {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([t], { type: "text/plain;charset=utf-8" }));
      a.download = "stable-tec-" + (s.no || "papers") + ".txt"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    } else if (act === "share") {
      if (navigator.share) navigator.share({ title: tr("card"), text: t }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { guard(tr("shared")); });
    } else if (act === "print") { var wasHidden = paper.hidden; paper.hidden = false; window.print(); paper.hidden = wasHidden; }
  });

  // tabliczka na prawej ścianie: miniatura w perspektywie, po kliknięciu przybliżona w okienku
  var modal = sec.querySelector(".plq-modal"), opener = null;
  function plaqueOpen(b) { opener = b; modal.hidden = false; sec.classList.add("plq-open"); var x = modal.querySelector(".plq-x"); if (x) x.focus({ preventScroll: true }); }
  function plaqueClose() { if (modal.hidden) return; modal.hidden = true; sec.classList.remove("plq-open"); if (opener) opener.focus({ preventScroll: true }); }
  sec.querySelectorAll("[data-plaque]").forEach(function (b) { b.addEventListener("click", function () { plaqueOpen(b); }); });
  modal.addEventListener("click", function (e) { if (e.target === modal || e.target.closest("[data-plaque-close]")) plaqueClose(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !modal.hidden) { e.stopImmediatePropagation(); plaqueClose(); } }, true);
  // kiosk przed wrotami prowadzi wzrok do ekranu nad wrotami; budka ochrony odpowiada zaczepiona
  var screen = sec.querySelector(".v-screen");
  sec.querySelectorAll("[data-to-screen]").forEach(function (b) { b.addEventListener("click", function () {
    collapse(false);
    screen.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "nearest", inline: "center" });
    screen.classList.remove("ping"); void screen.offsetWidth; screen.classList.add("ping");
    var f = input.querySelector("input, button"); if (f && f.tagName !== "INPUT") f.focus({ preventScroll: true });
  }); });
  var pokes = 0;
  sec.querySelectorAll("[data-guard-poke]").forEach(function (b) { b.addEventListener("click", function () { guard(TXT[L()].poke[pokes++ % TXT[L()].poke.length]); }); });

  function start() {
    var s = saved();
    collapse(false);
    plaque.querySelector("[data-tear]").title = tr("tear");
    loadRaces().catch(function () {});
    if (!s || !s.name) { askName(); return; }
    reset(); state = { name: s.name, race: s.race };
    guard(tr("g_back"));
    say(buckSay, tr("back", s.name), function () {
      input.innerHTML = '<div class="v-races"><button type="button" data-a="re">' + esc(tr("reprint")) + '</button><button type="button" data-a="new">' + esc(tr("someone")) + "</button></div>";
      input.querySelector('[data-a="re"]').addEventListener("click", function () { input.innerHTML = ""; loadRaces().then(print, print); });
      input.querySelector('[data-a="new"]').addEventListener("click", function () { try { localStorage.removeItem(KEY); } catch (e) {} askName(); });
    });
  }

  // start przy wejściu do przedsionka, sprzątanie przy wyjściu; zmiana języka zaczyna rozmowę od nowa
  var on = false;
  new MutationObserver(function () {
    var now = body.dataset.scene === "terminal";
    if (now && !on) start(); else if (!now && on) { deconRun++; clear(); plaqueClose(); }
    on = now;
  }).observe(body, { attributes: true, attributeFilter: ["data-scene"] });
  new MutationObserver(function () { if (on) start(); }).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
  if (body.dataset.scene === "terminal") { on = true; start(); }
})();
