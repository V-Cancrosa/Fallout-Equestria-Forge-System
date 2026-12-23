// Krótkie filmy Stajni. Dwa odtwarzacze: następny klip buforuje się w tle.
(function () {
  "use strict";
  var clips = { gate: "01-gate", tunnel: "02-tunnel", vestibule: "03-vestibule", decon: "04-decon", atrium: "05-atrium" };
  var active = null, muted = true;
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
    v.pause(); v.classList.remove("current");
    v.removeAttribute("src"); v.load();
  }
  function prepare(v, name) {
    clear(v);
    v.muted = muted; v.src = "img/sceny/intro/" + clips[name] + ".mp4"; v.load();
  }
  function finish(result) {
    var state = active;
    if (!state) return;
    active = null;
    clearTimeout(state.timer); videos.forEach(clear);
    dialog.close();
    if (state.focus && state.focus.isConnected) state.focus.focus({ preventScroll: true });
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
    play: function (names) {
      if (active) return Promise.resolve("cancelled");
      if (!dialog.showModal || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return Promise.resolve("skipped");
      names = names.filter(function (name) { return Object.prototype.hasOwnProperty.call(clips, name); });
      if (!names.length) return Promise.resolve("skipped");
      return new Promise(function (resolve) {
        active = { names: names, index: 0, focus: document.activeElement, resolve: resolve, timer: null };
        labels(); dialog.showModal(); skip.focus({ preventScroll: true });
        start(active, 0);
      });
    }
  };
})();
