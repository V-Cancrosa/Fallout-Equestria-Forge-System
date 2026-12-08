// Sylwetki ras do Kreatora: assets/races/<plik>.svg — własne, rysowane od zera (bez cudzych grafik).
// Jedna sylwetka = jeden kształt; kolor nadaje motyw PipBucka (CSS mask), więc działa w każdym kolorze ekranu.
// Rasa bez wpisu nie pokazuje nic — sylwetki dochodzą po jednej.
const ART = {
  earth: "earth"
};

export function raceArt(key) {
  const file = ART[key];
  if (!file) return null;
  const path = `systems/foe-rpg/assets/races/${file}.svg`;
  try { return foundry.utils.getRoute(path); } catch { return `/${path}`; }
}
