// Reaktor: dyspozytornia MG z ekranami do okna „Ekran PipBucka” w Foundry.
// Zamek jest tylko fabularny — przeglądarka porównuje skrót SHA-256 wpisanego kodu. Kod strony jest publiczny,
// więc to kurtyna przed przypadkowym wejściem graczy, nie zabezpieczenie.
(function () {
  "use strict";
  var sec = document.getElementById("reaktor");
  if (!sec) return;
  var HASH = "fdab7c5368bbf0ef1dad0bfdcdb32dd02721c28b1ebbce48573691ede336732d";
  var KEY = "foe-reactor";
  var lock = sec.querySelector(".r-lock"), ops = sec.querySelector(".r-ops"), err = sec.querySelector(".r-err");
  var pass = lock.querySelector("input"), panel = sec.querySelector(".r-panel"), out = sec.querySelector(".r-url"), view = sec.querySelector(".r-frame-view");

  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, "0"); }).join(""); }
  function open(yes) {
    lock.hidden = yes; ops.hidden = !yes;
    try { if (yes) sessionStorage.setItem(KEY, "1"); else sessionStorage.removeItem(KEY); } catch (e) {}
    if (yes) build(); else { pass.value = ""; view.removeAttribute("src"); }
  }

  lock.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = pass.value.trim();
    if (!v || !window.crypto || !crypto.subtle) return;
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)).then(function (h) {
      if (hex(h) === HASH) { err.hidden = true; open(true); }
      else { err.hidden = false; lock.classList.remove("shake"); void lock.offsetWidth; lock.classList.add("shake"); pass.select(); }
    });
  });
  sec.querySelector(".r-relock").addEventListener("click", function () { open(false); });

  // adres ekranu „Komunikat” z formularza
  var base = new URL("ekrany/komunikat.html", location.href.split("#")[0]).href;
  var t;
  function build() {
    var q = new URLSearchParams(), f = function (n) { return panel.querySelector('[name="' + n + '"]'); };
    ["t", "m", "s"].forEach(function (n) { var v = f(n).value.trim(); if (v) q.set(n, v); });
    var c = panel.querySelector('[name="c"]:checked'); if (c && c.value !== "green") q.set("c", c.value);
    var url = base + (q.toString() ? "?" + q.toString() : "");
    out.textContent = url;
    foundryOut(url);
    clearTimeout(t); t = setTimeout(function () { if (!ops.hidden) view.src = url; }, 500);
  }
  panel.addEventListener("input", build);
  sec.querySelector(".r-copy").addEventListener("click", function (e) {
    var b = e.currentTarget;
    if (navigator.clipboard) navigator.clipboard.writeText(out.textContent).then(function () { b.classList.add("done"); setTimeout(function () { b.classList.remove("done"); }, 1500); });
  });

  // lista zapisanych ekranów — w localStorage tej przeglądarki; makro przenosi ją do listy Ekranu PipBucka w Foundry
  var LIST = "foe-reactor-screens";
  var items = sec.querySelector(".r-items"), empty = sec.querySelector(".r-empty"), tools = sec.querySelector(".r-tools");
  var COLORS = { green: "#4dff8a", amber: "#ffb547", blue: "#5fd8ff", white: "#e4f2e8", red: "#ff5a48" };
  function load() { try { var v = JSON.parse(localStorage.getItem(LIST) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function store(list) { try { localStorage.setItem(LIST, JSON.stringify(list)); } catch (e) {} render(); }
  function pl() { return document.documentElement.lang === "pl"; }
  function flash(b) { b.classList.add("done"); setTimeout(function () { b.classList.remove("done"); }, 1500); }
  function copy(text, b) { if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { flash(b); }); }
  function btn(cls, en, plText) { var b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = pl() ? plText : en; return b; }
  function render() {
    var list = load();
    items.textContent = "";
    empty.hidden = list.length > 0; tools.hidden = list.length === 0;
    list.forEach(function (it, i) {
      var li = document.createElement("li"), nm = document.createElement("span");
      var c = new URL(it.url).searchParams.get("c") || "green";
      li.style.setProperty("--c", COLORS[c] || COLORS.green);
      nm.className = "nm"; nm.textContent = it.title; nm.title = it.url; li.appendChild(nm);
      var ed = btn("edit", "Edit", "Edytuj"), cp = btn("cp", "Copy", "Kopiuj"), del = btn("del", "Delete", "Usuń");
      ed.addEventListener("click", function () { fill(it.url); });
      cp.addEventListener("click", function () { copy(it.url, cp); });
      del.addEventListener("click", function () { var l = load(); l.splice(i, 1); store(l); });
      li.appendChild(ed); li.appendChild(cp); li.appendChild(del);
      items.appendChild(li);
    });
  }
  // wczytaj zapisany ekran z powrotem do formularza
  function fill(url) {
    var q = new URL(url).searchParams, f = function (n) { return panel.querySelector('[name="' + n + '"]'); };
    f("t").value = q.get("t") || ""; f("m").value = q.get("m") || ""; f("s").value = q.get("s") || "";
    var c = panel.querySelector('[name="c"][value="' + (q.get("c") || "green") + '"]'); if (c) c.checked = true;
    var it = load().filter(function (x) { return x.url === url; })[0]; f("n").value = it ? it.title : "";
    build(); panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  sec.querySelector(".r-add").addEventListener("click", function (e) {
    var b = e.currentTarget, url = out.textContent, f = function (n) { return panel.querySelector('[name="' + n + '"]').value.trim(); };
    var title = f("n") || [f("t") || "STABLE-TEC", f("m").split("\n")[0].slice(0, 40)].filter(Boolean).join(" · ");
    var list = load().filter(function (x) { return x.url !== url && x.title !== title; });
    list.push({ title: title, url: url });
    store(list); flash(b);
  });
  sec.querySelector(".r-macro").addEventListener("click", function (e) {
    var add = load().map(function (x) { return { url: x.url, title: x.title }; });
    var code = "// Reaktor → Ekran PipBucka: dopisuje zapisane ekrany do listy świata (foe-rpg.webScreens)\n" +
      "const add = " + JSON.stringify(add, null, 1) + ";\n" +
      "if (!game.user.isGM) return ui.notifications.warn(\"Tylko MG / GM only\");\n" +
      "const cur = game.settings.get(\"foe-rpg\", \"webScreens\") ?? [];\n" +
      "const list = cur.filter(s => !add.some(a => a.url === s.url)).concat(add);\n" +
      "await game.settings.set(\"foe-rpg\", \"webScreens\", list);\n" +
      "ui.notifications.info(`Ekran PipBucka: ${add.length} ekranów na liście / screens on the list`);\n";
    copy(code, e.currentTarget);
  });
  render();
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  // gotowe wartości do okna „Send url” modułu Inline Webviewer i kod Source HTML do dziennika
  function nameNow() {
    var f = function (n) { return panel.querySelector('[name="' + n + '"]').value.trim(); };
    return f("n") || [f("t") || "STABLE-TEC", f("m").split("\n")[0].slice(0, 40)].filter(Boolean).join(" · ");
  }
  function htmlFor(url, name) {
    var a = url.replace(/&/g, "&amp;").replace(/"/g, "&quot;"), n = name.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    return '<div style="position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden;border:6px solid #3a4350">\n' +
      '  <iframe src="' + a + '" title="' + n + '" width="100%" height="100%" style="position:absolute;inset:0;width:100%;height:100%;border:0" loading="lazy"></iframe>\n</div>';
  }
  function wvMacro(url, name) {
    return "// Inline Webviewer: pokaż ekran wszystkim graczom / show the screen to every player\n" +
      "const wv = window.Ardittristan?.InlineViewer;\n" +
      "if (!wv?.sendUrl) return ui.notifications.warn(\"Inline Webviewer: moduł wyłączony / module is off\");\n" +
      "wv.sendUrl(" + JSON.stringify(url) + ", false, 800, 450, " + JSON.stringify(name) + ", \"\", []);\n";
  }
  function foundryOut(url) {
    var name = nameNow();
    sec.querySelector(".o-name").textContent = name;
    sec.querySelector(".o-url").textContent = url;
    sec.querySelector(".o-html").textContent = htmlFor(url, name);
  }
  sec.querySelectorAll("[data-cp]").forEach(function (b) {
    b.addEventListener("click", function () { copy(sec.querySelector("." + b.dataset.cp).textContent, b); });
  });
  sec.querySelector(".r-wv").addEventListener("click", function (e) { copy(wvMacro(out.textContent, nameNow()), e.currentTarget); });

  // po odplombowaniu reaktor zostaje otwarty do zamknięcia karty
  var was = false; try { was = sessionStorage.getItem(KEY) === "1"; } catch (e) {}
  open(was);
})();
