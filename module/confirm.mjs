/**
 * Decyzja MG przed śmiertelnym albo nieodwracalnym skutkiem automatu (1000 radów, silne napromieniowanie, rany i zapaść
 * z odwodnienia, śmierć z głodu…). Zamiast działać od razu, system wysyła MG kartę „Rozegraj / Pomiń” (tylko MG ją
 * widzi). Rozegraj — wykonuje zarejestrowaną akcję; Pomiń — nic się nie dzieje (np. korekta wartości, scena fabularna).
 * Opcja świata „gmConfirm” wyłączona — akcje wykonują się od razu, jak wcześniej.
 */
import { t } from "./i18n.mjs";

const F = "foe-rpg";
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
const ACTIONS = new Map();

/** Warunek sprawdzamy także przy rozliczaniu starej karty, na bieżących ustawieniach. */
export function registerConfirmAction(kind, run, { enabled = () => true } = {}) {
  ACTIONS.set(kind, { run, enabled });
}

function ruleDisabled() {
  ui.notifications.warn(t("This rule is disabled. Skip the decision or leave it open until the rule is enabled again."));
  return null;
}

const confirmOn = () => { try { return game.settings.get(F, "gmConfirm") !== false; } catch { return true; } };

/**
 * Skutek dla postaci: od razu (opcja wyłączona) albo karta dla MG. title — co się stało, text — co zrobi „Rozegraj”.
 * Zwraca wynik akcji albo wiadomość z kartą.
 */
export async function deadly(actor, kind, data = {}, { title = "", text = "" } = {}) {
  const action = ACTIONS.get(kind);
  if (action && !action.enabled()) return null;
  if (!confirmOn()) return action?.run(actor, data);
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    whisper: game.users.filter(u => u.isGM).map(u => u.id),
    content: `<div class="foe-card wounds foe-confirm"><div class="fc-tag"><span>PIPBUCK // ${t("GM DECISION")}</span><span>${esc(actor.name)}</span></div>
      <h3>${esc(title)}</h3>${text ? `<div class="fc-meta">${esc(text)}</div>` : ""}
      <div class="fc-confirm"><button type="button" class="foe-luck" data-action="foeConfirmPlay"><i class="fa-solid fa-dice-d20"></i> ${t("Play it out")}</button>
      <button type="button" class="foe-luck" data-action="foeConfirmSkip"><i class="fa-solid fa-forward"></i> ${t("Skip")}</button></div></div>`,
    flags: { [F]: { confirm: { kind, actorUuid: actor.uuid, data, state: "open" } } }
  });
}

// Ta sama wiadomość może być jednocześnie wyrenderowana w panelu i w osobnym oknie czatu.
const pending = new Set();

/** Rozstrzygnięcie karty MG. Po rozpoczęciu akcji nie ponawiaj automatycznie częściowych skutków. */
export async function resolveConfirm(message, play) {
  const key = message?.uuid ?? message?.id ?? message;
  const c = message?.flags?.[F]?.confirm;
  const allowed = state => game.user?.isGM && message.flags?.[F]?.confirm?.state === state;
  if (!c || !allowed("open") || pending.has(key)) return null;
  pending.add(key);
  const original = String(message.content ?? "");
  const save = (state, note) => message.update({
    content: state === "open" ? original : original.replace(/<div class="fc-confirm">[\s\S]*$/, `<div class="fc-meta"><b>${esc(note)}</b></div></div>`),
    [`flags.${F}.confirm.state`]: state
  });
  try {
    if (!play) {
      await save("skipped", t("Skipped — nothing happens."));
      return null;
    }
    const action = ACTIONS.get(c.kind);
    if (action && !action.enabled()) return ruleDisabled();
    const actor = action && c.actorUuid && await fromUuid(c.actorUuid).catch(() => null);
    if (!allowed("open")) return null;
    if (!actor || (actor.documentName && actor.documentName !== "Actor")) {
      ui.notifications.warn(t("The actor or action is unavailable. The decision remains open."));
      return null;
    }
    if (!action.enabled()) return ruleDisabled();
    await save("busy", t("Resolution started. If interrupted, check the character and the chat log."));
    if (!allowed("busy")) return null;
    if (!action.enabled()) {
      // Zapis trwał podczas zmiany opcji. Akcja jeszcze się nie rozpoczęła.
      await save("open");
      return ruleDisabled();
    }
    let result;
    try { result = await action.run(actor, c.data ?? {}); }
    catch (err) {
      if (allowed("busy")) await save("incomplete", t("Resolution interrupted. Check the character and chat log before applying any remaining effects."));
      throw err;
    }
    if (allowed("busy")) await save("played", t("Played out."));
    return result;
  } finally { pending.delete(key); }
}

export function registerConfirmSettings() {
  game.settings.register(F, "gmConfirm", {
    name: "Deadly automatic outcomes wait for the GM",
    hint: "Reaching 1000 rads, severe radiation exposure, wounds and collapse from dehydration, death from starvation, dehydration or radiation poisoning: instead of happening at once, the GM gets a card “Play it out / Skip” (only the GM sees it). Off — they happen automatically.",
    scope: "world", config: true, type: Boolean, default: true
  });
}

export function registerConfirmHooks() {
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const c = message?.flags?.[F]?.confirm;
    if (!c) return;
    const root = html instanceof HTMLElement ? html : html?.[0];
    const box = root?.querySelector?.(".fc-confirm");
    if (!box) return;
    if (!game.user.isGM || c.state !== "open") { box.remove(); return; }
    for (const [action, play] of [["foeConfirmPlay", true], ["foeConfirmSkip", false]]) {
      const btn = box.querySelector(`[data-action=${action}]`);
      btn?.addEventListener("click", async ev => {
        ev.preventDefault();
        for (const b of box.querySelectorAll("button")) b.disabled = true;
        try { await resolveConfirm(message, play); }
        catch (err) {
          console.error(`${F} | confirm`, err);
          ui.notifications.error(t("The decision could not be completed. Check the character and chat log."));
        } finally {
          if (game.user.isGM && message.flags?.[F]?.confirm?.state === "open") {
            for (const b of box.querySelectorAll("button")) b.disabled = false;
          }
        }
      });
    }
  });
}
