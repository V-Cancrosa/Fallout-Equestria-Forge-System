// Krótkie filmy Stajni. Dwa odtwarzacze: następny klip buforuje się w tle.
(function () {
  "use strict";
  var clips = { gate: "01-gate", tunnel: "02-tunnel", vestibule: "03-vestibule", decon: "04-decon", atrium: "05-atrium" };
  var active = null, held = null, muted = true;
  var dialog = document.createElement("dialog");
  dialog.className = "stable-cinema";
  dialog.setAttribute("aria-label", "Stable-Tec");
  var videos = [0, 1].map(function () {
    var v = document.createElement("video");
    v.playsInline = true; v.setAttribute("playsinline", "");
    v.preload = "auto"; v.muted = true; v.setAttribute("aria-hidden", "true");
    dialog.appendChild(v); return v;
  });
  var controls = document.createElement("div");
  controls.className = "cinema-controls";
  var sound = document.createElement("button"), skip = document.createElement("button");
  sound.type = skip.type = "button";
  controls.append(sound, skip); dialog.appendChild(controls); document.body.appendChild(dialog);

  function labels() {
    var pl = document.documentElement.dataset.lang === "pl";
    sound.textContent = muted ? (pl ? "Dźwięk: wył." : "Sound: off") : (pl ? "Dźwięk: wł." : "Sound: on");
    sound.setAttribute("aria-pressed", String(!muted));
    skip.textContent = pl ? "Pomiń ▸" : "Skip ▸";
  }
  function clear(v) {
    v.onended = v.onerror = v.onplaying = v.ontimeupdate = null;
    v.pause(); v.classList.remove("current", "from-poster"); v.style.filter = "";
    v.removeAttribute("src"); v.load();
  }
  function prepare(v, name) {
    clear(v);
    v.muted = muted; v.src = "img/sceny/intro/" + clips[name] + ".mp4"; v.load();
  }
  // Spadki napięcia poprzedzają jedno dłuższe wygaszenie na styku ujęć.
  var dips = { gate: [[4.7, 5.0, .66]], tunnel: [[1.05, 1.35, .63], [2.65, 2.98, .5], [4.55, 5.05, .09]], vestibule: [[0, .40, .09]] };
  function light(name, t) {
    var intervals = dips[name] || [];
    for (var i = 0; i < intervals.length; i++) {
      var d = intervals[i];
      if (t >= d[0] && t <= d[1]) {
        var f = (t-d[0])/(d[1]-d[0]);
        if (name === "vestibule" && i === 0) return d[2] + (1-d[2])*f;
        if (name === "tunnel" && i === 2) return 1-(1-d[2])*Math.min(1,f*2.5);
        return 1-(1-d[2])*Math.sin(Math.PI*f);
      }
    }
    return 1;
  }
  function tick(state) {
    if (active !== state) return;
    var v = videos[state.index % 2];
    v.style.filter = "brightness(" + light(state.names[state.index], v.currentTime || 0) + ")";
    state.raf = requestAnimationFrame(function () { tick(state); });
  }
  function release(restore) {
    var state = held; held = null;
    videos.forEach(clear); if (dialog.open) dialog.close();
    dialog.style.backgroundImage = "";
    if (restore && state && state.focus && state.focus.isConnected) state.focus.focus({ preventScroll: true });
  }
  function finish(result) {
    var state = active;
    if (!state) return;
    active = null;
    clearTimeout(state.timer); cancelAnimationFrame(state.raf);
    held = state;
    if (result !== "completed" || !state.hold) release(true);
    else controls.hidden = true;
    state.resolve(result);
  }
  function watchdog(state, index) {
    clearTimeout(state.timer);
    state.timer = setTimeout(function () { advance(state, index); }, 12000);
  }
  function advance(state, index) {
    if (active !== state || state.index !== index) return;
    clearTimeout(state.timer);
    videos[index % 2].pause();
    if (index + 1 >= state.names.length) { finish("completed"); return; }
    start(state, index + 1);
  }
  function start(state, index) {
    if (active !== state) return;
    state.index = index;
    var v = videos[index % 2], old = videos[(index + 1) % 2];
    if (v.getAttribute("src") !== "img/sceny/intro/" + clips[state.names[index]] + ".mp4") prepare(v, state.names[index]);
    var shown = false;
    v.muted = muted;
    v.onended = v.onerror = function () { advance(state, index); };
    v.ontimeupdate = function () { if (active === state && state.index === index) watchdog(state, index); };
    v.onplaying = function () {
      if (shown || active !== state || state.index !== index) return;
      shown = true;
      v.style.filter = "brightness(" + light(state.names[index], v.currentTime || 0) + ")";
      if (index === 0 && (state.names[index] === "decon" || state.names[index] === "atrium")) v.classList.add("from-poster");
      v.classList.add("current"); clear(old);
      if (index + 1 < state.names.length) prepare(old, state.names[index + 1]);
    };
    watchdog(state, index);
    function failed() {
      if (active !== state || state.index !== index) return;
      if (!v.muted) {
        muted = true; labels(); v.muted = true;
        Promise.resolve(v.play()).catch(function () { advance(state, index); });
      } else advance(state, index);
    }
    try { Promise.resolve(v.play()).catch(failed); } catch (e) { failed(); }
  }
  sound.addEventListener("click", function () {
    muted = !muted; videos.forEach(function (v) { v.muted = muted; }); labels();
  });
  skip.addEventListener("click", function () { finish("skipped"); });
  dialog.addEventListener("cancel", function (e) { e.preventDefault(); finish("skipped"); });
  window.addEventListener("hashchange", function () { finish("cancelled"); });
  window.StableIntro = {
    release: function () { if (held) release(false); },
    isHolding: function () { return !!held; },
    play: function (names, options) {
      if (active || held) return Promise.resolve("cancelled");
      if (!dialog.showModal || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return Promise.resolve("skipped");
      names = names.filter(function (name) { return Object.prototype.hasOwnProperty.call(clips, name); });
      if (!names.length) return Promise.resolve("skipped");
      return new Promise(function (resolve) {
        active = { names: names, index: 0, focus: document.activeElement, resolve: resolve, timer: null, hold: !!(options && options.hold) };
        controls.hidden = false;
        var poster = names[0] === "gate" ? "gate-landscape.webp" : names[0] === "atrium" ? "vestibule-clean.webp" : "vestibule-arrival.webp";
        dialog.style.backgroundImage = "url(img/sceny/intro/" + poster + ")";
        labels(); dialog.showModal(); skip.focus({ preventScroll: true });
        start(active, 0); tick(active);
      });
    }
  };
})();
