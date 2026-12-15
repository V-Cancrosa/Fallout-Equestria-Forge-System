/**
 * Wybuch na mapie z karty ataku bronią obszarową (granaty, wyrzutnie): epicentrum na celu albo w punkcie wskazanym
 * na mapie, przy chybieniu rozrzut (1d4×5 ft na krok MFD, Big Guns 1d8×5 ft, kierunek k8), okrąg wybuchu na scenie,
 * tokeny w zasięgu same trafiają do pierścieni obrażeń (do 5 ft Splash, dalej −AOE Inc. co 5 ft; trafiony wprost —
 * obrażenia broni). Każdy pierścień dostaje swoją kartę obrażeń ze zwykłym „Nanieś obrażenia”.
 * Przyjaciele w zasięgu też obrywają; bariery Threshold między epicentrum a celem dają DT osłony (jak przy strzale).
 * Logika: blast-data.mjs.
 */
import { blastRings, assignRings, scatterDie, scatterOffset, feetToPx, parseDice } from "./blast-data.mjs";
import { missedSteps, DIR_NAMES } from "./trade-data.mjs";
import { MFD_STEPS } from "./data.mjs";
import { threshold, rollDamage } from "./rolls.mjs";
import { coverInfo } from "./cover.mjs";
import { radiusFt } from "./cover-data.mjs";
import { t } from "./i18n.mjs";

const F = "foe-rpg";
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
const warn = msg => { ui.notifications.warn(msg); return null; };

const centerOf = (td, size) => ({ x: td.x + ((td.width ?? 1) * size) / 2, y: td.y + ((td.height ?? 1) * size) / 2 });

/** O ile kroków MFD chybiono (z karty testu); trafienie — 0. */
export function missedOf(msg) {
  const tst = msg.flags?.[F]?.test ?? {};
  if (tst.result === "success" || tst.result === "crit-success") return 0;
  const target = Math.max(0, MFD_STEPS.findIndex(s => s.key === tst.step));
  const total = Number(msg.rolls?.[0]?.total);
  let ach = -1;
  if (tst.result !== "crit-fail" && Number.isFinite(total)) MFD_STEPS.forEach((s, i) => { if (total <= threshold(tst.baseTn, s, tst.mod ?? 0)) ach = i; });
  return missedSteps(target, ach);
}

/** Jeden klik na mapie → punkt (px); Esc albo prawy klik — null. */
function pickPoint() {
  return new Promise(resolve => {
    ui.notifications.info(t("Click the spot on the map where the explosive should land (right click or Esc cancels)."));
    const done = p => { canvas.stage.off("pointerdown", onDown); window.removeEventListener("keydown", onKey); resolve(p); };
    const onDown = ev => {
      if (ev.button === 2) return done(null);
      const p = ev.getLocalPosition?.(canvas.stage) ?? canvas.mousePosition;
      done(p ? { x: p.x, y: p.y } : null);
    };
    const onKey = ev => { if (ev.key === "Escape") done(null); };
    canvas.stage.on("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
  });
}

/** Okrąg wybuchu na scenie: szablon (jeśli wolno), inaczej rysunek; bez uprawnień — nic. */
async function drawBlast(scene, center, radiusFeet, grid) {
  const color = "#ff6a00";
  try {
    if (CONFIG.MeasuredTemplate?.documentClass && game.user.can("TEMPLATE_CREATE")) {
      const [doc] = await scene.createEmbeddedDocuments("MeasuredTemplate", [{ t: "circle", x: center.x, y: center.y, distance: radiusFeet, direction: 0, fillColor: color, borderColor: color, flags: { [F]: { blast: true } } }]);
      if (doc) return doc;
    }
  } catch (err) { console.warn(`${F} | blast template`, err); }
  try {
    if (game.user.can("DRAWING_CREATE")) {
      const r = feetToPx(radiusFeet, grid);
      const [doc] = await scene.createEmbeddedDocuments("Drawing", [{ x: center.x - r, y: center.y - r, shape: { type: "e", width: 2 * r, height: 2 * r },
        fillType: 1, fillColor: color, fillAlpha: 0.2, strokeColor: color, strokeWidth: 4, strokeAlpha: 0.9, flags: { [F]: { blast: true } } }]);
      return doc ?? null;
    }
  } catch (err) { console.warn(`${F} | blast drawing`, err); }
  return null;
}

/** Przycisk „Wybuch na mapie” z karty ataku. */
export async function explodeOnMap(message) {
  const test = message.getFlag(F, "test");
  const atk = test?.attack;
  const item = test?.itemUuid ? await fromUuid(test.itemUuid) : null;
  if (!item || !atk?.aoe) return warn(t("This weapon wasn't found."));
  if (!item.isOwner) return warn(t("You don't own this weapon."));
  if (message.getFlag(F, "blastDone") && !game.user.isGM) return warn(t("This explosion is already on the map."));
  const scene = canvas?.scene;
  if (!scene) return warn(t("Open the scene with the fight first."));
  const grid = { size: scene.grid?.size ?? 100, distance: scene.grid?.distance ?? 5 };
  const units = String(scene.grid?.units ?? "").trim().toLowerCase();
  if (units && !/^(ft|feet|foot|stóp|stopy|')$/.test(units)) ui.notifications.warn(t("This scene measures the grid in “{u}”, not in feet — the explosion counts one grid unit as one foot. Set the grid units to ft in the scene settings.", { u: scene.grid.units }));

  // cel: pierwszy token z karty ataku, inaczej punkt wskazany na mapie
  const targetDoc = (await Promise.all((atk.targets ?? []).map(u => fromUuid(u).catch(() => null)))).find(d => d?.parent === scene) ?? null;
  const aim = targetDoc ? centerOf(targetDoc, grid.size) : await pickPoint();
  if (!aim) return null;

  const w = item.system;
  const shooter = (atk.gunnerUuid ? await fromUuid(atk.gunnerUuid).catch(() => null) : null) ?? item.parent ?? item.actor;
  const missed = missedOf(message);
  const rolls = [];
  let center = aim, scatterLine = "";
  if (missed > 0) {
    const die = scatterDie(w.skill);
    const dist = await new Roll(`${missed}d${die}`).evaluate();
    const dir = await new Roll("1d8").evaluate();
    rolls.push(dist, dir);
    const feet = dist.total * 5;
    const off = scatterOffset(dir.total, feet);
    center = { x: aim.x + feetToPx(off.dx, grid), y: aim.y + feetToPx(off.dy, grid) };
    const rect = scene.dimensions?.sceneRect;
    if (rect) center = { x: Math.min(Math.max(center.x, rect.x), rect.x + rect.width), y: Math.min(Math.max(center.y, rect.y), rect.y + rect.height) };
    scatterLine = t("Missed by {n} MFD steps: {d}×5 = {ft} ft {dir} (d8: {k}).", { n: missed, d: `${missed}d${die} = ${dist.total}`, ft: feet, dir: DIR_NAMES[dir.total - 1], k: dir.total });
  }

  const radius = radiusFt(w.aoe?.radius) || 5;
  const rings = blastRings({ splash: w.aoe?.splash, damage: w.damage, inc: w.aoe?.inc, radius });
  const direct = missed === 0 && targetDoc ? targetDoc.id : null;
  const docs = scene.tokens.contents.filter(td => td.actor);
  const byRing = assignRings(center, docs.map(td => ({ id: td.id, ...centerOf(td, grid.size) })), rings, grid, direct);
  await drawBlast(scene, center, rings.length ? rings[rings.length - 1].to : radius, grid);
  await message.setFlag(F, "blastDone", true).catch(() => null);

  // osłona: bariery Threshold między epicentrum a każdym celem (DT osłony doliczane w oknie obrażeń)
  const point = { parent: scene, x: center.x - grid.size / 2, y: center.y - grid.size / 2, width: 1, height: 1 };
  const hitDocs = docs.filter(td => [...byRing.values()].some(ids => ids.includes(td.id)));
  const cov = coverInfo(point, hitDocs);
  const cover = cov ? Object.fromEntries(Object.entries(cov.targets).map(([u, c]) => [u, { dt: c.dt, blocked: null, names: c.names, thin: [] }])) : null;

  const nameOf = id => esc(scene.tokens.get(id)?.name ?? "?");
  const order = ["direct", ...rings.map(r => r.ring)].filter(k => byRing.has(k));
  const lines = order.map(k => {
    const r = k === "direct" ? null : rings[k];
    const label = r ? t("{a}–{b} ft ({f})", { a: r.from, b: r.to, f: r.formula || "—" }) : t("direct hit ({f})", { f: w.damage });
    return `<div><b>${label}:</b> ${byRing.get(k).map(nameOf).join(", ")}</div>`;
  });
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: shooter }),
    rolls,
    content: `<div class="foe-card damage">
      <div class="fc-tag"><span>PIPBUCK // ${t("EXPLOSION")}</span><span>${esc(item.name)}</span></div>
      <h3>${missed ? t("Off target") : t("On target")}</h3>
      ${scatterLine ? `<div class="fc-calc">${esc(scatterLine)}</div>` : ""}
      <div class="fc-hit">${lines.length ? lines.join("") : `<div>${t("Nobody within the blast radius.")}</div>`}</div>
      <div class="fc-meta">${t("Radius {r} ft; every 5 ft from the epicenter the damage drops (AOE Inc.). Friends in range get hit too. A damage card for each ring follows.", { r: rings.length ? rings[rings.length - 1].to : radius })}</div>
    </div>`
  });

  // karty obrażeń: osobno dla każdego pierścienia (procent z rangi Explosives liczy rollDamage)
  const noDamage = !parseDice(w.damage) && !parseDice(w.aoe?.splash);
  if (noDamage) return null;
  let first = true;
  for (const k of order) {
    const ids = byRing.get(k);
    const r = k === "direct" ? null : rings[k];
    const formula = r ? r.formula : w.damage;
    if (!formula) continue;
    await rollDamage(shooter, item, {
      crit: false,
      attack: { ...atk, msgId: message.id, formula, targets: ids.map(id => scene.tokens.get(id)?.uuid).filter(Boolean), cover,
        blast: { center, walls: first, label: r ? t("ring {a}–{b} ft", { a: r.from, b: r.to }) : t("direct hit") } }
    });
    first = false;
  }
  return null;
}
