/**
 * Ruch w walce (podręcznik 1.23, Core I s. 445):
 *   - przeciąganie tokena: linijka Foundry koloruje pola — zielone do prędkości z karty (1 akcja),
 *     żółte do 3× (bieg, 2 akcje), czerwone poza zasięgiem; przy punkcie linijki dopisany koszt w akcjach,
 *   - po upuszczeniu koszt trafia do licznika akcji w trackerze (kropki), razem z przebytymi stopami w tej rundzie,
 *   - liczy się tylko ruch walczącego, który właśnie działa (jego tura albo ta sama dziesiątka inicjatywy
 *     przy akcjach jednoczesnych) — MG może poza turą przestawiać tokeny bez kosztu.
 * Logika kosztu: movement-data.mjs.
 */
import { moveCharge, BANDS } from "./movement-data.mjs";
import { maxActions, actsNow } from "./tracker.mjs";
import { t } from "./i18n.mjs";

const F = "foe-rpg";
const on = () => { try { return game.settings.get(F, "combatMovement") !== false; } catch { return true; } };
const CHARGED = new Set(["dragging", "keyboard"]);

/** Prędkość aktora dla danego sposobu ruchu (lot — prędkość lotu; w powietrzu ponad ziemią też). */
export function actorSpeed(actor, action = "walk") {
  const s = actor?.system;
  if (!s || actor.type === "vehicle" || !Number.isFinite(Number(s.speed))) return null;
  const flying = (action === "fly" || (Number(s.altitude) || 0) > 0) && s.canFly !== false && Number(s.flySpeed) > 0;
  const speed = flying ? Number(s.flySpeed) : Number(s.speed);
  // 1.23: z ≤ 1 sprawną nogą czołga się 5 ft za dwie akcje (speedNotes z data.mjs)
  const crawl = !flying && speed <= 0 && !s.dead;
  return { speed: Math.max(0, speed), crawl, flying };
}

/** Walczący tego tokena w bieżącej walce, jeśli jego ruch teraz kosztuje akcje. */
export function movingCombatant(tokenDoc) {
  if (!on() || !tokenDoc) return null;
  const combat = game.combat;
  if (!combat?.started) return null;
  const c = combat.combatants.find(x => x.tokenId === tokenDoc.id && (!x.sceneId || x.sceneId === tokenDoc.parent?.id));
  if (!c || c.isDefeated || !actsNow(combat, c)) return null;
  return c;
}

/** Stan ruchu walczącego w tej rundzie. */
export function moveState(combat, c) {
  return {
    max: maxActions(combat, c),
    used: Number(c.getFlag(F, "used")) || 0,
    moved: Number(c.getFlag(F, "moved")) || 0,
    moveSpent: Number(c.getFlag(F, "moveSpent")) || 0
  };
}

/** Napis przy punkcie linijki: ile akcji dojdzie za ten ruch (już wydane na ruch w tej rundzie się nie liczą). */
export function costLabel(cost, moveSpent = 0) {
  if (cost.over) return t("out of reach");
  const extra = Math.max(0, cost.actions - moveSpent);
  if (!extra) return t("no extra action");
  if (cost.band === "yellow") return extra >= 2 ? t("2 actions (run)") : t("+1 action (run)");
  return t("1 action");
}

/** Linijka tokena z kosztem ruchu w akcjach. */
function makeRuler(Base) {
  return class FoeTokenRuler extends Base {
    refresh(rulerData) {
      this._foeMove = null;
      try {
        const c = movingCombatant(this.token?.document);
        if (c) this._foeMove = { c, state: moveState(c.combat, c) };
      } catch (err) { console.warn(`${F} | ruler`, err); }
      return super.refresh(rulerData);
    }

    /** Koszt ruchu do tego punktu linijki (null — bez kosztu: poza walką, poza turą, przebyta część). */
    _foeCost(waypoint) {
      const m = this._foeMove;
      if (!m || !waypoint || waypoint.stage === "passed") return null;
      const sp = actorSpeed(this.token?.actor, waypoint.action);
      if (!sp) return null;
      // przebyta już droga (historia ruchu w tej turze) jest w liczniku „moved” — liczymy tylko nową część
      let passed = 0;
      for (let w = waypoint.previous; w; w = w.previous) {
        if (w.stage === "passed") { passed = Number(w.measurement?.cost) || 0; break; }
      }
      const cost = Number(waypoint.measurement?.cost);
      const add = Number.isFinite(cost) ? (cost >= passed ? cost - passed : cost) : Infinity;
      if (!Number.isFinite(add)) return { band: "red", actions: 2, over: true, limit: 0 };
      return moveCharge({ ...m.state, add, speed: sp.speed, crawl: sp.crawl }).cost;
    }

    _getGridHighlightStyle(waypoint, offset) {
      const style = super._getGridHighlightStyle(waypoint, offset);
      const cost = this._foeCost(waypoint);
      if (!cost || !style || style.alpha === 0) return style;
      return { ...style, color: BANDS[cost.band], alpha: Math.max(0.35, style.alpha ?? 0.5) };
    }

    _getSegmentStyle(waypoint) {
      const style = super._getSegmentStyle(waypoint);
      const cost = this._foeCost(waypoint);
      if (!cost || !style?.width) return style;
      return { ...style, color: BANDS[cost.band] };
    }

    _getWaypointLabelContext(waypoint, state) {
      const ctx = super._getWaypointLabelContext(waypoint, state);
      const cost = ctx && this._foeCost(waypoint);
      if (!cost) return ctx;
      const label = costLabel(cost, this._foeMove?.state.moveSpent ?? 0);
      ctx.units = `${ctx.units ?? ""} · ${label}`;
      ctx.cssClass = `${ctx.cssClass ?? ""} foe-move-${cost.band}`.trim();
      return ctx;
    }
  };
}

/** Po ruchu: dopisanie stóp i akcji walczącemu (u tego, kto przesunął token). */
async function chargeMove(tokenDoc, movement, user) {
  if (user?.id !== game.user.id || !CHARGED.has(movement?.method)) return;
  const c = movingCombatant(tokenDoc);
  if (!c?.isOwner) return;
  const section = movement.passed ?? {};
  const add = Number.isFinite(Number(section.cost)) ? Number(section.cost) : Number(section.distance) || 0;
  if (add <= 0) return;
  const sp = actorSpeed(tokenDoc.actor, movement.passed?.waypoints?.at(-1)?.action);
  if (!sp) return;
  const state = moveState(c.combat, c);
  const res = moveCharge({ ...state, add, speed: sp.speed, crawl: sp.crawl });
  const spent = Math.max(state.moveSpent, res.cost.actions);
  await c.update({
    [`flags.${F}.moved`]: res.moved,
    [`flags.${F}.moveSpent`]: spent,
    [`flags.${F}.used`]: Math.min(state.max, state.used + res.charge)
  });
  if (res.cost.over) {
    ui.notifications.warn(t("{name}: moved {d} ft this round — over the reach of {limit} ft (run = 3× speed, both actions).", {
      name: c.name, d: Math.round(res.moved), limit: res.cost.limit
    }));
  }
}

export function registerMovement() {
  game.settings.register(F, "combatMovement", {
    name: "Movement costs actions in combat",
    hint: "While dragging a token in its turn: green squares — up to the speed from the sheet (1 action), yellow — run up to 3× (2 actions), red — out of reach. After the drop the cost is ticked off in the combat tracker (p. 445).",
    scope: "world", config: true, type: Boolean, default: true,
    onChange: () => ui.combat?.render()
  });
  const Base = CONFIG.Token.rulerClass ?? foundry.canvas?.placeables?.tokens?.TokenRuler;
  if (typeof Base === "function") CONFIG.Token.rulerClass = makeRuler(Base);
  Hooks.on("moveToken", (doc, movement, operation, user) => {
    chargeMove(doc, movement, user).catch(err => console.warn(`${F} | movement cost`, err));
  });
}

