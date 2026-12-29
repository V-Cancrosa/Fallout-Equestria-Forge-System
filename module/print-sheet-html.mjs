/**
 * Wydruk karty postaci — sam układ strony (bez Foundry, da się sprawdzić w Node i w przeglądarce).
 * Dwie strony jak „Character Sheet” z końca Core Rulebook 1.23 (s. 479–480): przód — atrybuty, umiejętności,
 * cechy, pancerz, kucyk z lokacjami, rany, SATS, broń, promieniowanie; tył — tymczasowe atrybuty, zaklęcia
 * i receptury, perki, ekwipunek, pieniądze i amunicja, obciążenie, magia (strain), skażenie. Trzecia strona —
 * notatki, jeśli są. Puste pola zostają liniami do wpisania ołówkiem.
 * Dane zbiera print-sheet.mjs (printData) z gotowych wartości postaci.
 */
import { BAT_PONY } from "./race-names.mjs";
import { t } from "./i18n.mjs";
import { raceStillSvg } from "./race-art.mjs";

export const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const val = v => (v === null || v === undefined || v === "" ? "" : esc(v));
const sgn = n => (Number(n) > 0 ? `+${n}` : Number(n) < 0 ? `−${-n}` : "");

/** Rasa z karty (dowolny zapis, także po polsku) → rysunek z Kreatora. */
export function raceArtKey(race) {
  const s = String(race ?? "").toLowerCase();
  const crystal = /kryszta|crystal/.test(s);
  if (/alikorn|alicorn/.test(s)) return "alicornUnity";
  if (/podmie|changeling/.test(s)) return "changeling";
  if (/gryf|griff/.test(s)) return "griffin";
  if (/zebr/.test(s)) return "zebra";
  if (BAT_PONY.test(s) || /nocny/.test(s)) return "bat";
  if (/osio|osł|donkey|mu[łl]|mule/.test(s)) return "donkey";
  if (/pegaz|pegas/.test(s)) return crystal ? "crystalPegasus" : "pegGround";
  if (/jednoro|unicorn/.test(s)) return crystal ? "crystalUnicorn" : "unicorn";
  if (crystal) return "crystal";
  if (/ziemsk|earth/.test(s)) return "earth";
  return "";
}

const CSS = `
@page { margin: 8mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #8a8a8a; }
body { font-family: Calibri, Carlito, "Segoe UI", Arial, sans-serif; color: #111; font-size: 9pt; line-height: 1.15;
  -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.bar { position: sticky; top: 0; z-index: 5; display: flex; gap: 10px; align-items: center; justify-content: center;
  padding: 8px; background: #222; color: #eee; font-size: 11pt; }
.bar button { font: inherit; padding: 4px 14px; cursor: pointer; }
.page { width: 194mm; min-height: 255mm; margin: 6mm auto; padding: 4mm; background: #fff; box-shadow: 0 0 8px #0006;
  position: relative; page-break-after: always; break-after: page; }
.page:last-child { page-break-after: auto; break-after: auto; }
@media print {
  html, body { background: #fff; }
  .bar { display: none; }
  .page { margin: 0; padding: 0; box-shadow: none; }
}
table { border-collapse: collapse; width: 100%; }
td, th { padding: 0 2px; height: 5.15mm; vertical-align: middle; }
th { font-weight: 700; text-align: left; white-space: nowrap; }
.box { border: 1px solid #444; }
.fill { color: #1b2a8a; font-family: "Segoe Print", "Bradley Hand", inherit; font-size: 9pt; }
.muted { color: #777; font-weight: 400; }
.c { text-align: center; }
.r { text-align: right; }
.line { border-bottom: 1px solid #444; min-height: 5mm; padding: 0 1mm; display: flex; align-items: flex-end; gap: 2mm; }
.line b { font-weight: 700; white-space: nowrap; }
.line .fill { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }

/* logo */
.logo { display: flex; align-items: baseline; gap: 2.5mm; white-space: nowrap; }
.logo .fo { font: italic 900 22pt "Arial Black", Impact, sans-serif; color: #e83e8c; letter-spacing: -1px; transform: skewX(-8deg);
  text-shadow: -1px -1px 0 #7a1747, 1px -1px 0 #7a1747, -1px 1px 0 #7a1747, 1px 1px 0 #7a1747, 2px 2px 0 #f7b6d2; }
.logo .eq { font: 800 14.5pt "Segoe UI", Arial, sans-serif; color: #e83e8c; }
.logo-sub { font: 700 8.5pt "Segoe UI", Arial, sans-serif; color: #e83e8c; margin: -1mm 0 0 30mm; }

/* front page */
.front { display: grid; grid-template-columns: 5mm 66mm 30mm minmax(0, 1fr) 18mm; grid-template-rows: auto auto auto auto auto; gap: 0 0; }
.ammo-col { grid-column: 1; grid-row: 2 / 6; display: flex; flex-direction: column; align-items: center; font-size: 9pt; color: #333; }
.ammo-col .lbl { writing-mode: vertical-rl; font-weight: 700; margin-bottom: 1mm; }
.ammo-col span { line-height: 4.4mm; }
.ammo-col span.on { color: #000; font-weight: 700; }
.hdr-logo { grid-column: 1 / 3; grid-row: 1; padding: 1mm 0 0 1mm; }
.hdr-id { grid-column: 3 / 5; grid-row: 1; display: grid; grid-template-columns: 62mm 1fr 1fr; align-self: start; }
.hdr-id .who { border: 1px solid #444; border-bottom: 0; }
.hdr-id .who .line { border-bottom: 1px solid #444; }
.hdr-id .karma { border: 1px solid #444; border-left: 0; font-weight: 700; color: #2a5c9a; }
.hdr-id .dmg { border: 1px solid #444; border-left: 0; font-weight: 700; color: #8a2b2b; }
.hdr-id .karma div, .hdr-id .dmg div { padding: .6mm 1mm; }
.attrs { grid-column: 2; grid-row: 2; border: 1px solid #444; border-right: 0; }
.attrs td, .skills td { border-left: 1px dotted #999; }
.attrs td, .attrs th { height: 6.2mm; }
.attrs tr:nth-child(even) td, .skills tbody tr:nth-child(odd) td { background: #efefef; }
.attrs td:first-child, .skills td:first-child { border-left: 0; }
.idcol { grid-column: 3; grid-row: 2; border: 1px solid #444; display: flex; flex-direction: column; }
.idcol .line { min-height: 5.6mm; }
.idcol .mv { border-bottom: 1px solid #444; text-align: center; padding: .3mm 0; flex: 1; display: flex; flex-direction: column; justify-content: center; }
.idcol .mv:last-child { border-bottom: 0; }
.idcol .mv b { font-size: 9pt; }
.idcol .mv .muted { font-size: 8.5pt; }
.skills { grid-column: 2 / 4; grid-row: 3; border: 1px solid #444; border-top: 0; }
.skills th { border-bottom: 1px solid #444; }
.skills .racial td:first-child { color: #7a3b2b; }
.skills .racial.magic td:first-child { color: #2e7d32; }
.skills .racial.flight td:first-child { color: #2a5c9a; }
.skills .unknown td { color: #aaa; }
.skills .tag { font-size: 7pt; color: #e83e8c; font-weight: 700; margin-left: 1mm; }
.mid { grid-column: 4; grid-row: 2 / 4; display: flex; flex-direction: column; padding-left: 1.5mm; }
.traits-h { text-align: center; font-weight: 700; margin: .5mm 0; }
.traits .line { min-height: 5.3mm; }
.armorbox { border: 1px solid #444; margin-top: 1.5mm; padding: .5mm 1mm 1mm; }
.armorbox .line { min-height: 5.3mm; }
.armorbox .dt { color: #555; font-size: 8pt; white-space: nowrap; }
.body { position: relative; flex: 1; min-height: 70mm; margin-top: 1mm; }
.body svg { position: absolute; left: 22mm; top: 6mm; width: 27mm; height: auto; }
.body .fl { fill: #e9e9e9; } .body .far { fill: #cfcfcf; } .body .ol { fill: #555; }
.body .ln { fill: none; stroke: #555; stroke-linecap: round; stroke-linejoin: round; }
.body .fc-lines { fill: none; stroke: #bbb; } .body .fc-lit { fill: #fff; } .body .fc-dim { fill: #0001; }
.body .st, .body .st-lines { fill: #999; stroke: #999; } .body .st-lines, .body .flst { fill: none; } .body .flst { stroke: #e9e9e9; }
.body .hole { fill: #fff; } .body .wx { fill: #ddd; } .body .spark { fill: #999; }
.body .bloc { position: absolute; font-size: 7pt; line-height: 1.12; width: 23mm; }
.body .bloc b { font-size: 7.2pt; }
.body .bloc .fill { font-size: 8pt; }
.body .bloc.off { color: #aaa; }
.rcol { grid-column: 5; grid-row: 1 / 6; display: flex; flex-direction: column; justify-content: space-between; min-width: 0; }
.wounds { padding-left: 1mm; font-size: 8pt; }
.wounds h4 { margin: 1mm 0 .5mm; text-align: center; text-decoration: underline; font-size: 9.5pt; }
.wounds .wl { margin: 0 0 1.2mm; line-height: 1.1; display: flex; flex-wrap: wrap; justify-content: space-between; column-gap: 1mm; border-bottom: 1px dotted #bbb; }
.wounds .wl .fill { margin-left: auto; text-align: right; }
.wounds .wl.bad .fill { color: #b00020; font-weight: 700; }
.wounds .sub { color: #888; font-size: 7.5pt; }
.sats { text-align: right; color: #2e7d32; font-size: 9.5pt; line-height: 4.15mm; padding-right: 1mm; }
.sats h4 { margin: 0; text-decoration: underline; font-size: 9pt; color: #111; }
.sats span { display: block; }
.sats span.max { font-weight: 800; color: #111; }
.sats span.cur { font-weight: 800; color: #fff; background: #2e7d32; border-radius: 2mm; margin-left: 8mm; padding-right: 1mm; }
.weapons { grid-column: 2 / 5; grid-row: 4; border: 1px solid #444; margin-top: 1mm; }
.weapons th { text-align: center; border-left: 1px solid #444; border-bottom: 1px solid #444; font-size: 8.5pt; line-height: 1; height: 8mm; }
.weapons th:first-child { border-left: 0; }
.weapons th small { display: block; color: #777; font-weight: 400; }
.weapons td { border-left: 1px solid #444; border-top: 1px dotted #999; height: 7.2mm; font-size: 8.5pt; }
.weapons td:first-child { border-left: 0; }
.weapons tr:nth-child(even) td { background: #f2f2f2; }
.weapons td.nt { font-size: 7.5pt; line-height: 1.05; }
.rads { grid-column: 2 / 5; grid-row: 5; display: grid; grid-template-columns: 24mm 1fr; align-items: center; margin-top: 1mm; }
.rads .lbl { font-weight: 700; font-size: 8.5pt; line-height: 1.9; }
.radbar { position: relative; height: 15mm; display: grid; grid-template-columns: 20fr 50fr 20fr 10fr; }
.radbar > div { border: 1px solid #888; position: relative; font-size: 7pt; text-align: center; padding-top: .5mm; color: #333; }
.radbar .g { background: #cfe8c3; } .radbar .y { background: #fbf59a; } .radbar .r { background: #ef9a9a; }
.radbar .z { background: #ef9a9a; }
.radbar .axis { position: absolute; left: 2%; right: 2%; top: 7mm; height: 1.5px; background: #333; border: 0; }
.radbar .mark { position: absolute; top: 4.2mm; width: 0; height: 0; border-left: 2mm solid transparent; border-right: 2mm solid transparent; border-top: 3mm solid #b00020; transform: translateX(-2mm); }
.radbar .fxl { position: absolute; bottom: .4mm; left: 0; right: 0; font-size: 6.6pt; line-height: 1; color: #222; }

/* back page */
.back { display: grid; grid-template-columns: 1fr 1fr 66mm 9mm; gap: 0; }
.b-top { grid-column: 1 / 5; display: grid; grid-template-columns: 52mm 36mm 1fr 1fr; border: 1px solid #444; }
.b-top > div { border-left: 1px solid #444; padding: .6mm 1mm; font-weight: 700; display: flex; gap: 2mm; align-items: baseline; }
.b-top > div:first-child { border-left: 0; }
.b-temp { grid-column: 1 / 2; border: 1px solid #444; border-top: 0; }
.b-temp th, .b-temp td { border-left: 1px dotted #999; }
.b-temp tr:nth-child(even) td { background: #efefef; }
.b-temp caption { font-weight: 700; padding: .5mm; }
.b-temp .foot { font-size: 6.5pt; color: #555; text-align: right; }
.b-spells { grid-column: 2 / 5; border: 1px solid #444; border-top: 0; border-left: 0; }
.b-spells th { font-weight: 400; border-left: 1px solid #444; }
.b-spells td { border-left: 1px solid #444; border-top: 1px dotted #999; font-size: 8pt; }
.b-spells th:first-child, .b-spells td:first-child { border-left: 0; }
.b-spells tr:nth-child(even) td { background: #efefef; }
.b-spells .d { color: #555; font-size: 7pt; }
.b-perks-h { grid-column: 1 / 3; font-weight: 700; padding: 1mm; }
.b-perks-h span { border: 1px dotted #999; padding: .5mm 8mm .5mm 1mm; }
.b-perks { grid-column: 1 / 3; display: grid; grid-template-columns: 1fr 1fr; gap: 0 5mm; padding: 0 2mm; align-content: start; }
.b-perks .pl { display: flex; gap: 2mm; align-items: flex-end; min-height: 9mm; border-bottom: 1px solid #444; }
.b-perks .pl i { font-style: normal; color: #444; width: 5mm; }
.b-perks .pl .fill { font-size: 8.5pt; line-height: 1.05; padding-bottom: .4mm; }
.b-gear { grid-column: 3; grid-row: 4 / 6; border: 1px solid #444; border-right: 0; margin-top: 1mm; display: flex; flex-direction: column; }
.b-gear h5 { margin: 0; padding: .6mm 1mm; display: flex; justify-content: space-between; font-size: 9pt; }
.b-gear .gl { display: grid; grid-template-columns: 1fr 12mm; border-bottom: 1px solid #555; min-height: 5.1mm; align-items: end; padding: 0 1mm; }
.b-gear .gl .fill { font-size: 8.3pt; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.b-gear .money { border-top: 1px solid #444; padding-top: .3mm; }
.b-load { border-top: 1px solid #444; padding: 1mm; font-size: 8pt; color: #444; }
.b-load div { display: flex; justify-content: space-between; border-bottom: 1px solid #bbb; }
.b-load div .fill { font-size: 8.5pt; }
.b-magic { grid-column: 4; grid-row: 3 / 6; text-align: center; color: #7b1fa2; font-size: 10pt; padding-top: 1mm; }
.b-magic .lbl { writing-mode: vertical-rl; font-weight: 700; color: #111; margin: 0 auto 1mm; }
.b-magic span { display: block; line-height: 4.3mm; }
.b-magic span.on { color: #fff; background: #7b1fa2; border-radius: 50%; width: 4.3mm; margin: 0 auto; }
.b-magic span.max { font-weight: 800; }
.b-magic span.off { color: #d1b3dc; }
.b-taint { grid-column: 1 / 3; padding: 2mm 1mm 0; }
.b-taint b { display: block; margin-bottom: 1mm; }
.taint { position: relative; height: 5mm; margin: 0 3mm; }
.taint .ax { position: absolute; left: 0; right: 0; top: 2.3mm; height: 1.6px; background: #222; }
.taint i { position: absolute; top: 0; transform: translateX(-50%); font-style: normal; font-size: 9pt; line-height: 5mm; color: #333; }
.taint i.d { font-size: 12pt; }
.taint i.on { color: #7b1fa2; }
.taint i.here { color: #b00020; font-size: 14pt; }

/* notes page */
.notes h2 { margin: 0 0 3mm; font-size: 13pt; border-bottom: 1px solid #444; }
.notes .txt { font-size: 10pt; line-height: 1.35; }
.notes img { max-width: 100%; }
`;

const ATTR_COLS = ["1", "3/4", "1/2", "1/4"];
const cell = v => `<td class="c fill">${val(v)}</td>`;

function frontPage(d) {
  const L = d.labels;
  const ammo = Array.from({ length: 46 }, (_, i) => `<span class="${i < d.ammoMarks ? "on" : ""}">⊕</span>`).join("");
  const attrs = d.attrs.map(a => `<tr>${cell(a.score)}<th>${esc(a.k)}</th>${a.mfd.map(cell).join("")}${cell(sgn(a.plus))}</tr>`).join("");
  const skills = d.skills.map(s => `<tr class="${s.racial ? `racial ${s.key}` : ""}${s.known ? "" : " unknown"}">
    <td>${esc(s.label)}${s.tag ? `<span class="tag">TAG</span>` : ""}</td><th class="c">${esc(s.att)}</th>
    ${s.known ? cell(s.rank) + s.mfd.map(cell).join("") + cell(sgn(s.plus)) : `<td class="c" colspan="6">—</td>`}</tr>`).join("");
  const traitLines = Array.from({ length: Math.max(12, d.traits.length) }, (_, i) => `<div class="line"><span class="fill">${val(d.traits[i])}</span></div>`).join("");
  const wounds = d.wounds.map(w => `<div class="wl${w.bad ? " bad" : ""}">${esc(w.label)}:<span class="fill">${w.text ? esc(w.text) : "&nbsp;"}</span></div>`).join("");
  const satsList = [];
  for (let v = 0; v <= 150; v += 5) {
    const cls = [v === d.sats.max ? "max" : "", d.sats.value === v && v !== 0 ? "cur" : ""].filter(Boolean).join(" ");
    satsList.push(`<span class="${cls}">${v}</span>`);
  }
  const wrows = Array.from({ length: Math.max(5, d.weapons.length) }, (_, i) => {
    const w = d.weapons[i] ?? {};
    return `<tr><td class="fill">${val(w.name)}</td>${cell(w.damage)}${cell(w.crit)}${cell(w.sats)}${cell(w.range)}${cell(w.ammo)}${cell(w.mag)}${cell(w.reload)}${cell(w.wt)}<td class="fill nt">${val(w.notes)}</td></tr>`;
  }).join("");
  const radPct = Math.max(0, Math.min(100, (Number(d.rads.value) || 0) / 10));
  const locs = d.locs.map(l => `<div class="bloc${l.off ? " off" : ""}" style="left:${l.x}mm;top:${l.y}mm"><b>${esc(l.label)}</b> – ${esc(L.tgtPen)}: <span class="fill">${esc(l.steps)}</span><br>
    ${esc(L.dt)}: <span class="fill">${val(l.dt)}</span>${l.armor ? ` <span class="muted">(${esc(l.armor)})</span>` : ""}</div>`).join("");
  return `<section class="page front">
  <div class="hdr-logo"><div class="logo"><span class="fo">Fallout</span><span class="eq">Equestria RPG</span></div></div>
  <div class="hdr-id">
    <div class="who">
      <div class="line"><b>${esc(L.name)}:</b><span class="fill">${val(d.name)}</span></div>
      <div class="line"><b>${esc(L.race)}:</b><span class="fill">${val(d.race)}</span><b>${esc(L.gender)}:</b><span class="fill"></span></div>
      <div class="line"><b>${esc(L.racial)}:</b><span class="fill">${val(d.racial)}</span></div>
    </div>
    <div class="karma"><div>${esc(L.netKarma)}: <span class="fill">${val(d.karma)}</span></div><div>${esc(L.totalKarma)}:</div></div>
    <div class="dmg"><div>${esc(L.dmgWound)}: <span class="fill">${val(d.dmgPerWound)}</span></div></div>
  </div>
  <div class="ammo-col"><span class="lbl">${esc(L.ammo)}</span>${ammo}</div>
  <table class="attrs"><tr><th>${esc(L.score)}</th><th>MFD</th>${ATTR_COLS.map(c => `<th class="c">${c}</th>`).join("")}<th class="c">+</th></tr>${attrs}</table>
  <div class="idcol">
    <div class="line"><b>${esc(L.level)}:</b><span class="fill">${val(d.level)}</span></div>
    <div class="line"><b>${esc(L.height)}:</b><span class="fill"></span></div>
    <div class="line"><b>${esc(L.weight)}:</b><span class="fill"></span></div>
    <div class="mv"><b>${esc(L.move)}: <span class="fill">${val(d.move.fly)}</span> ft</b><b>${esc(L.digFly)}</b><span class="muted">5× AGI</span></div>
    <div class="mv"><b>${esc(L.move)}: <span class="fill">${val(d.move.ground)}</span> ft</b><b>${esc(L.ground)}</b><span class="muted">5× (AGI/2)</span></div>
  </div>
  <table class="skills"><thead><tr><th>${esc(L.skills)}</th><th class="c">ATT</th><th class="c">${esc(L.rank)}</th><th class="c">MFD 1</th><th class="c">3/4</th><th class="c">1/2</th><th class="c">1/4</th><th class="c">+</th></tr></thead><tbody>${skills}</tbody></table>
  <div class="mid">
    <div class="traits-h">${esc(L.traits)}</div>
    <div class="traits">${traitLines}</div>
    <div class="armorbox">
      <div class="line"><b>${esc(L.helmet)}:</b><span class="fill">${val(d.helmet)}</span></div>
      <div class="line"><b>${esc(L.armors)}:</b><span class="fill">${val(d.armor)}</span></div>
      <div class="line"><b>${esc(L.armorFx)}:</b><span class="fill">${val(d.armorFx[0])}</span></div>
      <div class="line"><span class="fill">${val(d.armorFx[1])}</span></div>
      <div class="line"><span class="fill">${val(d.armorFx[2])}</span></div>
    </div>
    <div class="body">${d.art}${locs}</div>
  </div>
  <div class="rcol"><div class="wounds">
    <h4>${esc(L.wounds)}</h4>
    <div class="wl">${esc(L.crippled)}: <span class="fill">${val(d.cripple)}</span><span class="sub">(${esc(L.halfEnd)})</span></div>
    <div class="wl">${esc(L.maimed)}: <span class="fill">${val(d.maim)}</span><span class="sub">(${esc(L.endBase)})</span></div>
    ${wounds}
  </div>
  <div class="sats"><h4>SATS</h4>${satsList.join("")}</div></div>
  <table class="weapons"><tr><th>${esc(L.weapon)}</th><th>${esc(L.damage)}<small>${esc(L.direct)}</small></th><th>Crit<small>${esc(L.aoeInc)}</small></th><th>SATS</th><th>${esc(L.rangeInc)}</th><th>${esc(L.ammoType)}</th><th>${esc(L.mag)}</th><th>${esc(L.reload)}</th><th>${esc(L.wt)}</th><th>${esc(L.notes)}</th></tr>${wrows}</table>
  <div class="rads">
    <div class="lbl">${esc(L.radCount)}: <span class="fill">${val(d.rads.value)}</span><br>${esc(L.resist)}: <span class="fill">${val(d.rads.resist)}</span></div>
    <div class="radbar">
      <div class="g"><b>${esc(L.radiation)}</b> · 200 Rads<span class="fxl">−1 END</span></div>
      <div class="y">400 · 600 Rads<span class="fxl">400: −2 END −1 AGI · 600: −3 END −2 AGI −1 STR</span></div>
      <div class="r">800 Rads<span class="fxl">−3 END −2 AGI −2 STR</span></div>
      <div class="z">1000 ✕</div>
      <hr class="axis">
      ${d.rads.value ? `<span class="mark" style="left:${radPct}%"></span>` : ""}
    </div>
  </div>
</section>`;
}

function backPage(d) {
  const L = d.labels;
  const temp = d.attrs.map(a => {
    const tmp = d.temp.find(x => x.k === a.k);
    return `<tr>${tmp ? cell(tmp.score) : "<td></td>"}<th>${esc(a.k)}</th>${tmp ? tmp.mfd.map(cell).join("") + cell(tmp.lsp) : "<td></td>".repeat(5)}</tr>`;
  }).join("");
  const spells = Array.from({ length: Math.max(10, d.spells.length) }, (_, i) => {
    const s = d.spells[i] ?? {};
    return `<tr><td class="fill">${val(s.name)}${s.desc ? ` <span class="d">— ${esc(s.desc)}</span>` : ""}</td>${cell(s.pct)}${cell(s.mfd)}${cell(s.sats)}${cell(s.cost)}</tr>`;
  }).join("");
  const nPerks = Math.max(29, d.perks.length);
  const perkLine = i => `<div class="pl"><i>${i + 2}.</i><span class="fill">${val(d.perks[i])}</span></div>`;
  const half = Math.ceil(nPerks / 2);
  const perks = Array.from({ length: half }, (_, i) => perkLine(i) + (i + half < nPerks ? perkLine(i + half) : "<div></div>")).join("");
  const gear = Array.from({ length: Math.max(24, d.gear.length) }, (_, i) => {
    const g = d.gear[i] ?? {};
    return `<div class="gl"><span class="fill">${val(g.name)}</span><span class="fill r">${val(g.wt)}</span></div>`;
  }).join("");
  const money = Array.from({ length: Math.max(4, d.money.length) }, (_, i) => `<div class="gl"><span class="fill">${val(d.money[i])}</span><span></span></div>`).join("");
  const magic = [];
  for (let v = 0; v <= Math.max(20, d.strain.max); v++) {
    const cls = !d.strain.caster ? "" : v > d.strain.max ? "off" : v === d.strain.value && v > 0 ? "on" : v === d.strain.max ? "max" : "";
    magic.push(`<span class="${cls}">${v}</span>`);
  }
  const taint = Array.from({ length: 9 }, (_, i) => {
    const pos = d.taint ?? -1;
    const cls = [i % 2 === 0 ? "d" : "", pos > 0 && i < pos ? "on" : "", pos > 0 && i === pos ? "here" : ""].filter(Boolean).join(" ");
    return `<i class="${cls}" style="left:${i * 12.5}%">${i % 2 === 0 ? "◆" : "┼"}</i>`;
  }).join("");
  return `<section class="page back">
  <div class="b-top">
    <div>${esc(L.sneak)}: <span class="fill">${val(d.sneak)}</span> (ft)</div>
    <div>${esc(L.xp)}: <span class="fill">${val(d.xp)}</span></div>
    <div>${esc(L.next)}: <span class="fill">${val(d.next)}</span></div>
    <div>${esc(L.occupation)}:</div>
  </div>
  <table class="b-temp"><caption>${esc(L.tempAttrs)}</caption><tr><th>${esc(L.score)}</th><th>MFD</th>${ATTR_COLS.map(c => `<th class="c">${c}</th>`).join("")}<th class="c">LSP*</th></tr>${temp}
    <tr><td colspan="8" class="foot">* ${esc(L.lsp)}</td></tr></table>
  <table class="b-spells"><tr><th>${esc(L.spells)}</th><th class="c">%</th><th class="c">MFD</th><th class="c">SATS</th><th class="c">${esc(L.cost)}</th></tr>${spells}</table>
  <div class="b-perks-h"><span>${esc(L.perks)}</span></div>
  <div class="b-perks">${perks}</div>
  <div class="b-gear">
    <h5><span>${esc(L.gear)}</span><span>${esc(L.wt)}</span></h5>${gear}
    <div class="money"><h5><span>${esc(L.money)}: <span class="fill">${val(d.caps)}</span></span></h5>${money}</div>
    <div class="b-load">
      <div>${esc(L.wtCarried)}: <span class="fill">${val(d.load.carried)}</span></div>
      <div>${esc(L.wtLimit)}: <span class="fill">${val(d.load.limit)}</span></div>
      <div>${esc(L.wtDrag)}: <span class="fill">${val(d.load.drag)}</span></div>
      <div>${esc(L.sneakPen)}: <span class="fill">${val(d.load.sneakPen)}</span></div>
      <div>${esc(L.speedRed)}: <span class="fill">${val(d.load.speedRed)}</span></div>
    </div>
  </div>
  <div class="b-magic"><div class="lbl">${esc(L.magic)}</div>${magic.join("")}</div>
  <div class="b-taint"><b>${esc(L.taint)}</b><div class="taint"><span class="ax"></span>${taint}</div></div>
</section>`;
}

/** Cały dokument wydruku. d — wynik printData() (print-sheet.mjs). */
export function printSheetHTML(d, { autoPrint = true } = {}) {
  const L = d.labels;
  const notes = d.notesHTML?.replace(/<[^>]*>/g, "").trim()
    ? `<section class="page notes"><h2>${esc(L.notesTitle)} — ${esc(d.name)}</h2><div class="txt">${d.notesHTML}</div></section>` : "";
  return `<!DOCTYPE html><html lang="${esc(d.lang)}"><head><meta charset="utf-8"><title>${esc(d.name)} — ${esc(L.title)}</title><style>${CSS}</style></head>
<body><div class="bar"><span>${esc(L.hint)}</span><button type="button" onclick="window.print()">🖨 ${esc(L.print)}</button></div>
${frontPage(d)}${backPage(d)}${notes}
${autoPrint ? `<script>addEventListener("load", () => setTimeout(() => window.print(), 300));</script>` : ""}
</body></html>`;
}

/** Napisy na wydruku — w języku gracza (słownik lang/pl.mjs). */
export function printLabels() {
  return {
    title: t("Character sheet"), print: t("Print / save as PDF"),
    hint: t("Set the paper size in the print window; “Save as PDF” gives a file."),
    name: t("Name"), race: t("Race"), gender: t("Gender"), racial: t("Racial abilities"), netKarma: t("Net Karma"), totalKarma: t("Total Karma"),
    dmgWound: t("Damage/Wound"), ammo: t("Ammo"), score: t("Score"), level: t("Level"), height: t("Height"), weight: t("Weight"),
    move: t("Move"), digFly: t("Dig / Fly"), ground: t("print|Ground"), skills: t("Skills"), rank: t("Rank"),
    traits: t("Traits and Hindrances"), helmet: t("Helmet/Headgear"), armors: t("Armor(s)"), armorFx: t("Armor Effects"),
    tgtPen: t("Tgt Penalty"), dt: "DT", wounds: t("Wounds"), crippled: t("print|Crippled"), maimed: t("print|Maimed"),
    halfEnd: t("1/2 END base"), endBase: t("END base"),
    weapon: t("Weapon Name"), damage: t("Damage"), direct: t("Direct / 5' radius"), aoeInc: t("AOE inc."), rangeInc: t("Range Inc."),
    ammoType: t("Ammo Type"), mag: t("Mag Sz"), reload: t("Reload"), wt: t("Wt"), notes: t("Effects/Notes"),
    radCount: t("Rad Count"), resist: t("print|Resistance"), radiation: t("Radiation"),
    sneak: t("Sneak Speed"), xp: t("Experience"), next: t("Next Level at"), occupation: t("Occupation"),
    tempAttrs: t("Temporary Attribute Scores"), lsp: t("Penalty to skills this attribute governs"),
    spells: t("Spells/Recipes Known (Name & Description)"), cost: t("print|Cost"), perks: t("Perks"),
    gear: t("Gear, Food and Drink"), money: t("Money and Ammo"),
    wtCarried: t("Wt. Carried"), wtLimit: t("Wt. Limit (Carried)"), wtDrag: t("Wt. Limit (Pulled or Dragged)"),
    sneakPen: t("Sneak Penalty (due to wt.)"), speedRed: t("Max Speed Reduction"), magic: t("print|Magic"), taint: t("Taint"),
    notesTitle: t("Notes")
  };
}

export { raceStillSvg };
