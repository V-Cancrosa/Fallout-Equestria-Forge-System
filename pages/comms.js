// Łącznościówka: terminal tłumacza. Teksty z tlumaczenia/zrodlo.json (budowane z lang/pl.mjs przy publikacji),
// propozycje i głosy idą do serwera na Cloudflare (cloudflare/lacznosc). Raz w tygodniu zbiorczy PR do repo.
(function () {
  "use strict";
  var room = document.getElementById("lacznosc");
  if (!room) return;
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = (local && new URLSearchParams(location.search).get("api")) || "https://foe-lacznosc.vulpescancrosa.workers.dev";
  var SITEKEY = "0x4AAAAAAG2u6mdTjJpepGSa";
  var NAMES = { de: "Deutsch", es: "Español", fr: "Français", pt: "Português", cs: "Čeština", ru: "Русский", uk: "Українська", ja: "日本語", zh: "中文", ko: "한국어" };
  var $ = function (id) { return document.getElementById(id); };
  var status = $("tr-status"), form = $("tr-work"), pickBox = $("tr-pick"), msg = $("tr-msg"), input = $("tr-in");
  var src = null, srcLoading = null, lang = null, queue = [], cur = null, token = null, widget = null, started = false;

  function bi(en, pl) { return '<span data-l="en">' + en + '</span><span data-l="pl">' + pl + "</span>"; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function say(en, pl, bad) { msg.innerHTML = bi(en, pl); msg.classList.toggle("bad", !!bad); }
  function online(ok) { status.textContent = ok ? "ONLINE" : "OFFLINE"; status.classList.toggle("tr-off", !ok); status.classList.toggle("tr-on", ok); }

  function api(path, body) {
    return fetch(API + path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {})
      .then(function (r) { return r.json().then(function (j) { j._status = r.status; return j; }); });
  }
  function loadSource() {
    if (!srcLoading) srcLoading = fetch("tlumaczenia/zrodlo.json").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) { src = j; return j; });
    return srcLoading;
  }

  // tablica częstotliwości: ile tekstów ma już propozycję w danym języku
  function board() {
    var lis = room.querySelectorAll(".tr-langs li.wait");
    lis.forEach(function (li) { li.dataset.code = li.querySelector("code").textContent.trim(); });
    Promise.all([api("/api/stats"), loadSource()]).then(function (res) {
      online(true);
      var by = {};
      (res[0].stats || []).forEach(function (s) { by[s.lang] = s.keys; });
      lis.forEach(function (li) {
        var n = by[li.dataset.code] || 0, pct = Math.min(100, n / src.n * 100);
        li.querySelector(".bar i").style.width = (n && pct < 1 ? 1 : pct) + "%";
        li.querySelector("small").innerHTML = n ? (pct < 1 ? "<1%" : Math.floor(pct) + "%") : bi("open", "otwarta");
        li.classList.toggle("live", n > 0);
      });
    }).catch(function () { online(false); });
  }

  // Turnstile: ładowany dopiero przy pierwszym wyborze języka
  function turnstileReady() {
    if (window.turnstile) return Promise.resolve();
    return new Promise(function (ok, no) {
      var s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true; s.onload = ok; s.onerror = no;
      document.head.appendChild(s);
    });
  }
  function renderWidget() {
    return turnstileReady().then(function () {
      if (widget !== null) return;
      widget = window.turnstile.render("#tr-ts", {
        sitekey: SITEKEY, theme: "dark", size: "flexible", appearance: "interaction-only",
        callback: function (t) { token = t; }, "expired-callback": function () { token = null; }, "error-callback": function () { token = null; }
      });
    }).catch(function () { if (local && API.indexOf("localhost") > -1) return; say("Bot check could not load. Try reloading the page.", "Nie wczytała się weryfikacja. Odśwież stronę.", true); });
  }
  function freshToken() { token = null; if (window.turnstile && widget !== null) window.turnstile.reset(widget); }
  function waitToken() {
    if (local && API.indexOf("localhost") > -1) return Promise.resolve("local-test");   // test z lokalnym serwerem bez Turnstile
    return new Promise(function (ok, no) {
      var t0 = Date.now();
      (function poll() { if (token) return ok(token); if (Date.now() - t0 > 15000) return no(new Error("ts")); setTimeout(poll, 200); })();
    });
  }

  function choose(code) {
    lang = code;
    room.querySelectorAll(".tr-langs li").forEach(function (li) { li.classList.toggle("on", li.dataset.code === code); });
    pickBox.hidden = true; form.hidden = false;
    $("tr-lang").textContent = "→ " + NAMES[code] + " (" + code + ")";
    say("Tuning in…", "Strojenie…");
    renderWidget();
    Promise.all([loadSource(), api("/api/done?lang=" + code)]).then(function (res) {
      online(true);
      var done = {};
      (res[1].keys || []).forEach(function (k) { done[k] = 1; });
      // najpierw krótkie teksty interfejsu, w losowej kolejności w obrębie paczki
      var open = src.items.filter(function (i) { return !done[i[0]]; }).sort(function (a, b) { return a[0].length - b[0].length; });
      var head = open.slice(0, 400), rest = open.slice(400);
      for (var i = head.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = head[i]; head[i] = head[j]; head[j] = t; }
      queue = head.concat(rest);
      if (!queue.length) queue = src.items.slice();   // wszystko ma propozycję: można głosować
      next();
    }).catch(function () { online(false); say("No signal from the server. Try again later.", "Brak sygnału z serwera. Spróbuj później.", true); });
  }

  function next() {
    cur = queue.shift();
    if (!cur) return;
    var k = cur[0], shown = cur[3] === 2 ? k.replace(/^[a-z]+\|/, "") : k;
    $("tr-src").textContent = shown;
    var file = src.files[cur[2]] || "";
    var hint = bi("Where: ", "Gdzie: ") + "<code>" + esc(file) + "</code>";
    if (cur[3] === 1) hint += " · " + bi("plural: write every form your language needs, separated by |", "liczba mnoga: wpisz wszystkie formy Twojego języka, oddzielone |");
    if (cur[3] === 2) hint += " · " + bi("context: ", "kontekst: ") + "<code>" + esc(k.split("|")[0]) + "</code>";
    if (/\{[a-zA-Z0-9_]+\}/.test(k)) hint += " · " + bi("keep the {…} markers as they are", "zostaw znaczniki {…} bez zmian");
    $("tr-hint").innerHTML = hint;
    $("tr-pl").textContent = cur[1];
    input.value = ""; msg.innerHTML = "";
    $("tr-others").hidden = true; $("tr-list").innerHTML = "";
    api("/api/key?lang=" + lang + "&key=" + encodeURIComponent(k)).then(function (j) {
      if (cur[0] !== k || !j.items || !j.items.length) return;
      $("tr-list").innerHTML = j.items.map(function (s) {
        return '<li><span class="tr-v">' + esc(s.text) + '</span> <button type="button" data-vote="' + s.id + '">[ +1 ]</button> <small>' + s.votes + "</small></li>";
      }).join("");
      $("tr-others").hidden = false;
    }).catch(function () {});
    input.focus({ preventScroll: true });
  }

  var ERR = {
    placeholders: ["The {…} markers must match the original.", "Znaczniki {…} muszą być takie jak w oryginale."],
    length: ["Too long or empty.", "Za długie albo puste."],
    quota: ["Daily limit reached. Thank you! Come back tomorrow.", "Dzienny limit wyczerpany. Dziękujemy! Wróć jutro."],
    turnstile: ["Bot check failed. Try again.", "Weryfikacja nie przeszła. Spróbuj jeszcze raz."],
    own: ["You can't vote for your own version.", "Nie można głosować na własną wersję."],
    key: ["This text is no longer in the system. Skipping.", "Tego tekstu nie ma już w systemie. Pomijam."]
  };
  function fail(j) { var e = ERR[j.error] || ["Something went wrong.", "Coś poszło nie tak."]; say(e[0], e[1], true); }

  function send(path, body) {
    say("Sending…", "Nadaję…");
    return waitToken().then(function (t) { body.ts = t; return api(path, body); })
      .then(function (j) { freshToken(); return j; }, function (e) { freshToken(); throw e; });
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var text = input.value.trim();
    if (!text || !cur) return;
    send("/api/suggest", { lang: lang, key: cur[0], text: text, hp: form.elements.website.value }).then(function (j) {
      if (!j.ok) { fail(j); if (j.error === "key") setTimeout(next, 1200); return; }
      say(j.dup ? "Someone already sent exactly that. Next one…" : "Received. Next one…",
        j.dup ? "Ktoś wysłał już dokładnie to samo. Następny…" : "Odebrano. Następny…");
      setTimeout(next, 900);
    }).catch(function () { say("No answer. Check the bot check above and try again.", "Brak odpowiedzi. Sprawdź weryfikację wyżej i spróbuj ponownie.", true); });
  });
  form.addEventListener("click", function (ev) {
    var b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.tr === "skip") next();
    else if (b.dataset.tr === "lang") { form.hidden = true; pickBox.hidden = false; lang = null; room.querySelectorAll(".tr-langs li").forEach(function (li) { li.classList.remove("on"); }); }
    else if (b.dataset.vote) {
      b.disabled = true;
      send("/api/vote", { id: Number(b.dataset.vote) }).then(function (j) {
        if (!j.ok) { fail(j); b.disabled = false; return; }
        if (j.counted) { var sm = b.nextElementSibling; sm.textContent = String(Number(sm.textContent) + 1); }
        say("Vote counted.", "Głos policzony.");
      }).catch(function () { b.disabled = false; say("No answer.", "Brak odpowiedzi.", true); });
    }
  });
  input.addEventListener("keydown", function (ev) { if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); form.requestSubmit(); } });

  room.querySelector(".tr-langs").addEventListener("click", function (ev) {
    var li = ev.target.closest("li.wait"); if (li && li.dataset.code) choose(li.dataset.code);
  });
  room.querySelector(".tr-langs").addEventListener("keydown", function (ev) {
    var li = ev.target.closest("li.wait"); if (li && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); choose(li.dataset.code); }
  });

  // start dopiero po wejściu do pokoju: strona główna nie ciągnie 160 KB tekstów ani serwera
  function check() { if (!started && document.body.dataset.scene === "lacznosc") { started = true; board(); } }
  window.addEventListener("hashchange", function () { setTimeout(check, 50); });
  setTimeout(check, 300);
})();
