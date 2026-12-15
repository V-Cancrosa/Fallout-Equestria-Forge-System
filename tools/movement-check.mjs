#!/usr/bin/env node
/**
 * Sprawdzenie kosztu ruchu w walce (module/movement-data.mjs, podręcznik 1.23 s. 445). Nie trafia do paczki systemu.
 * Użycie: node tools/movement-check.mjs
 */
import { moveCost, moveCharge, moveSlots, tensGroups, groupOf } from "../module/movement-data.mjs";

let fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { fail++; console.log(`✗ ${name}: ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`); }
};

// prędkość 25 ft: do 25 — 1 akcja (zielone), do 75 — bieg 2 akcje (żółte), dalej — poza zasięgiem
eq("0 ft", moveCost(0, { speed: 25 }).actions, 0);
eq("25 ft", [moveCost(25, { speed: 25 }).actions, moveCost(25, { speed: 25 }).band], [1, "green"]);
eq("30 ft", [moveCost(30, { speed: 25 }).actions, moveCost(30, { speed: 25 }).band], [2, "yellow"]);
eq("75 ft", [moveCost(75, { speed: 25 }).actions, moveCost(75, { speed: 25 }).band], [2, "yellow"]);
eq("80 ft", [moveCost(80, { speed: 25 }).band, moveCost(80, { speed: 25 }).over, moveCost(80, { speed: 25 }).limit], ["red", true, 75]);
// po strzale zostaje jedna akcja na ruch — bez biegu
eq("slots after shot", moveSlots({ max: 2, used: 1, moveSpent: 0 }), 1);
eq("30 ft after shot", [moveCost(30, { speed: 25, moveSlots: 1 }).band, moveCost(30, { speed: 25, moveSlots: 1 }).limit], ["red", 25]);
// ruch w kawałkach: 15 ft (1 akcja), potem jeszcze 10 → razem 25, bez dopłaty; potem 20 → 45, bieg: +1
let st = moveCharge({ moved: 0, add: 15, speed: 25 });
eq("first 15", [st.moved, st.charge], [15, 1]);
st = moveCharge({ moved: 15, add: 10, moveSpent: 1, used: 1, speed: 25 });
eq("then 10", [st.moved, st.charge, st.cost.actions], [25, 0, 1]);
st = moveCharge({ moved: 25, add: 20, moveSpent: 1, used: 1, speed: 25 });
eq("then 20", [st.moved, st.charge, st.cost.band], [45, 1, "yellow"]);
// ruch + strzał: 20 ft (1 akcja), strzał (used 2), dalszy ruch — poza zasięgiem
st = moveCharge({ moved: 20, add: 10, moveSpent: 1, used: 2, speed: 25 });
eq("move after shot", [st.cost.over, st.charge], [true, 0]);
// runda zaskoczenia: 1 akcja
eq("surprise", moveCost(40, { speed: 25, moveSlots: moveSlots({ max: 1 }) }).over, true);
// 1.23: czołganie — 5 ft za dwie akcje
eq("crawl 5", [moveCost(5, { speed: 0, crawl: true }).actions, moveCost(5, { speed: 0, crawl: true }).over], [2, false]);
eq("crawl 10", moveCost(10, { speed: 0, crawl: true }).over, true);
eq("no crawl", moveCost(5, { speed: 0 }).over, true);

// akcje jednoczesne: 41, 47 i 45 — jedna grupa; 12 sama; 80 i 89 — druga grupa
const g = tensGroups([41, 47, 12, 80, 89, 45, null].map(initiative => ({ initiative })));
eq("groups", [...g.keys()], [4, 8]);
eq("group 4", groupOf(g, 47), { index: 0, size: 3, from: 40, to: 49 });
eq("lonely", groupOf(g, 12), null);
eq("same group object", groupOf(g, 41) === groupOf(g, 45), true);

console.log(fail ? `movement-check: ${fail} błędów` : "movement-check: OK");
process.exit(fail ? 1 : 0);
