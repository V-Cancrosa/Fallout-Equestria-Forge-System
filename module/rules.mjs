/**
 * Linki „?” do zasad (okno PipBucka, rules-reader.mjs; treść z packs-src/rules/ → tools/build-rules.mjs).
 * {{rule "combat/sats"}} w szablonie albo ruleLink("combat/sats") w kodzie wstawia mały znak zapytania; kliknięcie
 * otwiera okno zasad na tej stronie — działa na kartach, w oknach rzutów i na czacie.
 */
import { t } from "./i18n.mjs";
import { openRulesReader, registerRulesReader } from "./rules-reader.mjs";

/** HTML linku „?” do strony zasad („combat/sats”). */
export const ruleLink = key =>
  `<a class="foe-rule" data-foe-rule="${key}" data-tooltip="${t("Rules: open this page of the rules")}" aria-label="${t("Rules")}"><i class="fa-solid fa-circle-question"></i></a>`;

/** Otwiera okno zasad na stronie („combat/sats”) albo na ostatnio czytanej. */
export const openRule = key => openRulesReader(key || null);

export function registerRuleLinks() {
  registerRulesReader();
  Handlebars.registerHelper("rule", key => new Handlebars.SafeString(ruleLink(String(key))));
  // przechwycenie przed obsługą akcji kart i okien: „?” bywa w nagłówkach z innymi przyciskami
  document.addEventListener("click", ev => {
    const a = ev.target.closest?.("[data-foe-rule]");
    if (!a) return;
    ev.preventDefault();
    ev.stopPropagation();
    openRule(a.dataset.foeRule);
  }, true);
}
