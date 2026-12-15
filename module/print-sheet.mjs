/**
 * Wydruk karty postaci (przycisk z drukarką w nagłówku karty): zbiera gotowe wartości postaci, NPC albo stwora
 * i otwiera osobne okno z kartą ułożoną jak w podręczniku (print-sheet-html.mjs). Przeglądarka sama proponuje
 * drukowanie albo zapis do PDF. Progi MFD są „czyste” jak na papierowej karcie, a stałe premie stoją w kolumnie „+”.
 */
import { ATTRS, SKILLS, LOCATIONS } from "./data.mjs";
import { rangeIncrement, specialList, SPECIALS, CALLED_SHOTS, hitTableFor, tableLocations } from "./combat.mjs";
import { xpFor, xpProgression } from "./perks.mjs";
import { MFD_STEPS } from "./data.mjs";
import { t, tn, lang } from "./i18n.mjs";
import { printSheetHTML, printLabels, raceArtKey, raceStillSvg } from "./print-sheet-html.mjs";

const FR = [1, 0.75, 0.5, 0.25];
const fr = tn => FR.map(f => Math.max(0, Math.floor((Number(tn) || 0) * f)));
const strip = (html, n = 0) => {
  const s = String(html ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  return n && s.length > n ? `${s.slice(0, n - 1)}…` : s;
};
const round1 = n => Math.round((Number(n) || 0) * 10) / 10;

/** Dane do wydruku z dokumentu aktora (po prepareDerivedData). */
export function printData(actor) {
  const sys = actor.system;
  const items = [...actor.items];
  const A = sys.attributes;
  const ed123 = sys.edition === "1.23";
  const L = sys.locations;

  const attrs = Object.keys(ATTRS).map(k => ({
    k: k.toUpperCase(), score: A[k].total, mfd: fr(A[k].tn), plus: Number(A[k].fxRoll) || 0
  }));
  // tymczasowe zmiany: 1.22 — inna wartość atrybutu (LSP = kara ×5 dla umiejętności), 1.23 — premia do rzutu
  const temp = Object.keys(ATTRS).flatMap(k => {
    const a = A[k];
    if (ed123 && a.tempBonus) return [{ k: k.toUpperCase(), score: a.total, mfd: fr(a.tn).map(v => Math.max(0, v + a.tempBonus)), lsp: (a.tempBonus > 0 ? "+" : "") + a.tempBonus }];
    if (!ed123 && a.temp) return [{ k: k.toUpperCase(), score: a.total, mfd: fr(a.tn), lsp: (a.temp > 0 ? "+" : "") + a.temp * 5 }];
    return [];
  });

  const skills = Object.entries(SKILLS).map(([k, def]) => {
    const s = sys.skills[k];
    return {
      key: k, label: def.label, att: String(s.attr || def.attr).toUpperCase(), racial: !!def.racial, known: s.known !== false,
      tag: !!s.tag, rank: s.rank, mfd: fr(s.tn), plus: Number(s.rollMod ?? s.mod) || 0
    };
  });

  const feats = items.filter(i => i.type === "feature");
  const traits = feats.filter(i => i.system.kind !== "perk")
    .map(i => `${i.name}${i.system.kind === "hindrance" ? ` (${t("Hindrance")})` : ""}${i.system.active === false ? ` — ${t("inactive")}` : ""}`);
  const perks = feats.filter(i => i.system.kind === "perk").map(i => i.name);

  // pancerz: założone warstwy, hełm osobno
  const worn = items.filter(i => i.type === "armor" && i.system.equipped);
  const helm = worn.filter(i => i.system.category === "helmet");
  const body = worn.filter(i => i.system.category !== "helmet");
  const armorFx = worn.filter(i => (i.system.effects ?? []).length || i.system.powered)
    .map(i => `${i.name}: ${strip(i.system.description, 70) || (i.system.powered ? t("power armor") : "")}`);

  // lokacje przy kucyku (jak na karcie z podręcznika): kara za celowanie w krokach MFD i DT
  const tbl = new Set(tableLocations(hitTableFor(sys.race)));
  const dt = k => (L[k] ? L[k].dtTotal : "");
  const steps = k => { const s = CALLED_SHOTS[k]?.steps ?? 0; return s ? tn(-s, "{n} step", "{n} steps") : t("none"); };
  const ln = k => LOCATIONS[k];
  const locs = [
    { key: "horn", label: ln("horn"), steps: steps("horn"), dt: dt("horn"), x: 0, y: 0, off: !tbl.has("horn") },
    { key: "head", label: ln("head"), steps: steps("head"), dt: dt("head"), x: 0, y: 15, off: false },
    { key: "wings", label: ln("wings"), steps: `${steps("wings")} / ${t("spread")}: ${t("none")}`, dt: dt("wings"), x: 50, y: 0, off: !tbl.has("wings") },
    { key: "torso", label: ln("torso"), steps: t("none"), dt: dt("torso"), x: 50, y: 26, off: false },
    { key: "fore", label: t("Forelegs"), steps: steps("flLeg"), dt: `L ${dt("flLeg")} · R ${dt("frLeg")}`, x: 0, y: 36, off: false },
    { key: "hind", label: t("Hind legs"), steps: steps("rlLeg"), dt: `L ${dt("rlLeg")} · R ${dt("rrLeg")}`, x: 0, y: 52, off: false }
  ].map(l => ({ ...l, armor: l.key === "torso" ? L.torso?.armorName ?? "" : l.key === "head" ? L.head?.armorName ?? "" : "" }));

  const wounds = Object.keys(LOCATIONS).filter(k => L[k] && (k !== "horn" && k !== "wings" ? true : tbl.has(k))).map(k => {
    const l = L[k];
    const state = l.status === "dead" ? t("dead") : l.status === "maimed" ? t("maimed") : l.isCrippled ? t("crippled") : "";
    return { label: ln(k), text: l.wounds ? `${l.wounds} / ${l.limit}${state ? ` · ${state}` : ""}` : state, bad: !!state };
  });

  const str = A.str.total;
  const weapons = items.filter(i => i.type === "weapon").map(i => {
    const w = i.system;
    const inc = rangeIncrement(w, str);
    const sp = specialList(w.specials).map(k => SPECIALS[k].label);
    if (w.aoe?.enabled) sp.unshift(t("AOE {r}", { r: w.aoe.radius || w.aoe.splash || "" }).trim());
    if (w.ignoreDT) sp.push(t("ignores {n} DT", { n: w.ignoreDT }));
    if (w.mounted) sp.push(t("battle saddle"));
    return {
      name: `${i.name}${w.consumable && w.qty > 1 ? ` ×${w.qty}` : ""}`, damage: w.damage + (w.shots > 1 ? ` /${w.shots}` : ""), crit: w.crit,
      sats: w.satsCost, range: inc ? `${inc} ft` : w.range || "—", ammo: w.ammoType || "", mag: w.ammo?.max || "",
      reload: w.reload || "", wt: w.weight ? round1(w.weight) : "", notes: sp.join(", ")
    };
  });

  // zaklęcia, receptury i manewry: % = próg umiejętności przy MFD zaklęcia (bez premii sytuacyjnych)
  const spells = items.filter(i => i.type === "spell").map(i => {
    const s = i.system;
    const skill = s.tradition === "flight" ? sys.skills.flight : sys.skills.magic;
    const step = MFD_STEPS.find(m => m.key === String(s.mfd || "1")) ?? MFD_STEPS.find(m => m.key === "1");
    return {
      name: i.name, desc: strip(s.description, 90), pct: skill ? Math.max(0, Math.floor(skill.tn * step.f)) : "",
      mfd: s.mfd || "1", sats: s.satsCost || "", cost: s.costText || (s.cost ? s.cost : "")
    };
  });

  const gearItems = items.filter(i => i.type === "gear" || i.type === "armor" && !i.system.equipped);
  const gear = gearItems.filter(i => i.system.category !== "ammo").map(i => {
    const qty = i.type === "gear" ? Number(i.system.qty) || 0 : 1;
    return { name: `${i.name}${qty > 1 ? ` ×${qty}` : ""}`, wt: i.system.weight ? round1(i.system.weight * Math.max(1, qty)) : "" };
  });
  const ammoItems = items.filter(i => i.type === "gear" && i.system.category === "ammo");
  const money = ammoItems.map(i => `${i.name} ×${i.system.qty ?? 0}`);
  const ammoMarks = 0;

  const prog = xpProgression();
  const fly = sys.flier ? sys.flySpeed : sys.skills.dig?.known !== false ? sys.speed : "";
  const strainMax = sys.strainMax ?? 0;
  return {
    lang: lang(), labels: printLabels(),
    name: actor.name, race: sys.race, level: sys.level,
    racial: Object.entries(SKILLS).filter(([k, d]) => d.racial && sys.skills[k]?.known !== false).map(([, d]) => d.label).join(", "),
    karma: sys.karma ?? "", dmgPerWound: sys.dmgPerWound,
    cripple: L.torso?.crippleAt ?? "", maim: L.torso?.limit ?? "",
    attrs, temp, skills, traits, perks,
    helmet: helm.map(i => `${i.name} (DT ${i.system.dt})`).join(", "),
    armor: body.map(i => `${i.name} (DT ${i.system.dt})`).join(", "),
    armorFx, locs, wounds, art: raceStillSvg(raceArtKey(sys.race), 6),
    move: { fly, ground: sys.speed },
    sats: { value: sys.resources.sats.value, max: sys.resources.sats.max },
    weapons, ammoMarks,
    rads: { value: sys.resources.rads.value, resist: sys.radResistTotal ?? sys.radResist ?? "" },
    sneak: sys.sneakSpeed, xp: prog === "none" ? "" : sys.xp ?? 0, next: prog === "none" ? "" : xpFor(sys.level + 1, prog) ?? "",
    spells, gear, money, caps: tn(sys.caps ?? 0, "{n} cap", "{n} caps"),
    load: {
      carried: `${sys.weight ?? 0} lb`, limit: `${sys.carry ?? 0} lb`, drag: "",
      sneakPen: sys.sneakPenalty ? `−${sys.sneakPenalty}` : "0",
      speedRed: sys.loadNote || "—"
    },
    strain: { caster: !!sys.caster, value: sys.resources.strain.value ?? 0, max: strainMax },
    taint: actor.type === "character" ? Number(actor.getFlag?.("foe-rpg", "taint")?.pos) || 0 : null,
    notesHTML: sys.notes ?? ""
  };
}

/** Otwiera okno wydruku; gdy przeglądarka blokuje nowe okna — drukuje z ukrytej ramki. */
export async function printCharacterSheet(actor) {
  const d = printData(actor);
  try {
    d.notesHTML = await foundry.applications.ux.TextEditor.implementation.enrichHTML(d.notesHTML, { relativeTo: actor });
  } catch { /* zostaje surowy tekst notatek */ }
  const html = printSheetHTML(d);
  const win = window.open("", "_blank", "width=900,height=1000");
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    return;
  }
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  frame.srcdoc = printSheetHTML(d, { autoPrint: false });
  frame.addEventListener("load", () => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => frame.remove(), 60_000);
  });
  document.body.append(frame);
  ui.notifications?.info(t("Pop-up blocked: the print dialog opens without the preview window."));
}
