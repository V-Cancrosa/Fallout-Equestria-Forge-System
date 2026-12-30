/** Foundry nie czeka na zakończenie poprzedniego updateWorldTime przed kolejnym. */
export const isActiveGM = () => !!game.user?.isGM && !!game.users?.activeGM?.isSelf;

/** Lokalna kolejka. Błąd dostaje wywołujący, a następne zadanie nadal może wystartować. */
export function serialQueue() {
  let tail = Promise.resolve();
  return task => {
    const run = tail.then(task);
    tail = run.catch(() => {});
    return run;
  };
}

/** Osobne kolejki dla niezależnych operacji. Po zmianie MG nie rozpoczynaj oczekujących zapisów. */
export function onWorldTime(label, process, enqueue = serialQueue()) {
  Hooks.on("updateWorldTime", (now, dt) => {
    if (!isActiveGM()) return;
    return enqueue(() => isActiveGM() ? process(now, dt) : undefined)
      .catch(err => console.error(`foe-rpg | ${label}`, err));
  });
}
