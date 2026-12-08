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
    clearTimeout(t); t = setTimeout(function () { if (!ops.hidden) view.src = url; }, 500);
  }
  panel.addEventListener("input", build);
  sec.querySelector(".r-copy").addEventListener("click", function (e) {
    var b = e.currentTarget;
    if (navigator.clipboard) navigator.clipboard.writeText(out.textContent).then(function () { b.classList.add("done"); setTimeout(function () { b.classList.remove("done"); }, 1500); });
  });

  // po odplombowaniu reaktor zostaje otwarty do zamknięcia karty
  var was = false; try { was = sessionStorage.getItem(KEY) === "1"; } catch (e) {}
  open(was);
})();
