// „Biurko zmian” — worker Cloudflare foe-zmiany.
// Strona-zaproszenie dla autorów i współtwórców podręcznika Fallout: Equestria RPG: formularz zgłoszeń (bez konta),
// publiczna lista zgłoszeń ze statusami i panel opiekunów. Dane w D1 (binding DB, schemat w schema.sql).
// Zmienne: TURNSTILE_SITEKEY (jawna). Sekrety: ADMIN_PASSWORD, TURNSTILE_SECRET, IP_SALT.
// Bez Turnstile (brak sekretu) formularz działa, chroni go tylko limit zgłoszeń z jednego adresu.

const REPO = "https://github.com/V-Cancrosa/Fallout-of-Equestria-Forge-System";
const SITE = "https://v-cancrosa.github.io/Fallout-of-Equestria-Forge-System/";
const FONTS = SITE + "fonts/";
const LIMIT_PER_HOUR = 5;

const BOOKS = {
  core1: ["Core Rulebook I", "Podręcznik główny I"],
  core2: ["Core Rulebook II – GM's Guide", "Podręcznik główny II – poradnik MG"],
  book2: ["Book 2 – Races, Relics and Rituals", "Księga 2 – Rasy, relikty i rytuały"],
  system: ["The Foundry system itself", "Sam system w Foundry"],
  other: ["Other", "Inne"],
};
const KINDS = {
  errata: ["Errata / typo", "Errata / literówka"],
  rule: ["New or changed rule", "Nowa lub zmieniona zasada"],
  balance: ["Balance (numbers)", "Balans (liczby)"],
  item: ["Weapon, armor, gear", "Broń, pancerz, sprzęt"],
  creature: ["Creature, race, NPC", "Stwór, rasa, BN"],
  changelog: ["Whole changelog", "Cała lista zmian"],
  other: ["Other", "Inne"],
};
const STATUSES = {
  new: ["New", "Nowe"],
  accepted: ["Accepted – waiting", "Przyjęte – czeka"],
  in_system: ["In the system", "W systemie"],
  rejected: ["Not taken", "Nieprzyjęte"],
};
const MAX = { version: 20, location: 120, title: 160, before_text: 6000, after_text: 6000, details: 20000, link: 500, author: 80, contact: 160, note: 2000 };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const t = (en, pl) => `<span data-l="en">${en}</span><span data-l="pl">${pl}</span>`;
const pair = (map, key) => (map[key] ? t(esc(map[key][0]), esc(map[key][1])) : esc(key));

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function headers(extra = {}) {
  return {
    "content-type": "text/html; charset=utf-8",
    "x-content-type-options": "nosniff",
    "referrer-policy": "same-origin",
    "x-frame-options": "DENY",
    "content-security-policy":
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' https://challenges.cloudflare.com; " +
      "frame-src https://challenges.cloudflare.com; connect-src https://challenges.cloudflare.com; " +
      `font-src ${new URL(FONTS).origin}; img-src 'self' data:; form-action 'self'; base-uri 'none'`,
    ...extra,
  };
}

const CSS = `
@font-face{font-family:"FoE VT323";src:url("${FONTS}VT323-Regular.ttf") format("truetype");font-display:swap}
@font-face{font-family:"FoE Plex Mono";src:url("${FONTS}IBMPlexMono-Regular.ttf") format("truetype");font-display:swap}
:root{--crt:"FoE VT323","VT323",monospace;--mono:"FoE Plex Mono","IBM Plex Mono",ui-monospace,monospace;--serif:Georgia,"DejaVu Serif",serif;
--pip:#3cff7a;--pip-dim:#1f8f45;--pip-ink:#031a0b;--brass:#c9a85a;--steel:#5c6672;--steel-dk:#2b3138;--bg:#1b1f24;--card:#23282f;--text:#e8e2d4;--muted:#a9a395;--bad:#ff8a7a}
*{box-sizing:border-box}
html{background:var(--bg)}
body{margin:0;color:var(--text);font:16px/1.6 var(--serif);background:linear-gradient(180deg,#2a2038 0,#3a2a33 160px,var(--bg) 420px)}
html[data-lang="en"] [data-l="pl"],html[data-lang="pl"] [data-l="en"]{display:none}
a{color:var(--brass)}
.wrap{max-width:860px;margin:0 auto;padding:0 16px 64px}
.langs{position:fixed;top:.6rem;right:.6rem;z-index:5;display:flex;border:1px solid #ffffff55;border-radius:4px;overflow:hidden}
.langs button{font:1rem var(--crt);letter-spacing:.08em;color:#f4ecd8;background:#0008;border:0;padding:.2rem .6rem;cursor:pointer}
.langs button[aria-pressed="true"]{background:var(--brass);color:#1a1408}
header{padding:56px 0 8px}
.kicker{font:1.1rem var(--crt);letter-spacing:.15em;color:var(--pip);text-transform:uppercase}
h1{font:2.6rem/1.05 var(--crt);margin:.2rem 0 .6rem;color:#f4ecd8;letter-spacing:.02em}
h2{font:1.8rem var(--crt);color:var(--pip);margin:2.2rem 0 .6rem;border-bottom:1px solid var(--pip-dim);padding-bottom:.2rem}
.lead{font-size:1.1rem}
.card{background:var(--card);border:1px solid #ffffff1a;border-radius:8px;padding:16px 18px;margin:12px 0}
.note{border-left:3px solid var(--brass);padding:.4rem .9rem;background:#c9a85a14;margin:14px 0}
ul.help{padding-left:1.2rem}
ul.help li{margin:.25rem 0}
form .row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media (max-width:640px){form .row{grid-template-columns:1fr}h1{font-size:2.1rem}}
label{display:block;font:1.15rem var(--crt);letter-spacing:.04em;color:var(--pip);margin:12px 0 4px}
label small{font:.8rem var(--mono);color:var(--muted);letter-spacing:0}
input,select,textarea{width:100%;font:15px/1.45 var(--mono);color:var(--text);background:#12161a;border:1px solid var(--steel);border-radius:4px;padding:.5rem .6rem}
textarea{min-height:110px;resize:vertical}
input:focus,select:focus,textarea:focus{outline:2px solid var(--pip-dim);border-color:var(--pip)}
button.send{margin-top:16px;font:1.4rem var(--crt);letter-spacing:.1em;color:var(--pip-ink);background:var(--pip);border:0;border-radius:4px;padding:.4rem 1.4rem;cursor:pointer}
button.send:hover{filter:brightness(1.1)}
.hp{position:absolute;left:-10000px}
.msg{padding:.6rem .9rem;border-radius:4px;margin:12px 0}
.msg.ok{background:#3cff7a1f;border:1px solid var(--pip-dim)}
.msg.err{background:#ff8a7a1f;border:1px solid var(--bad)}
.item{background:var(--card);border:1px solid #ffffff1a;border-radius:8px;padding:12px 16px;margin:10px 0}
.item h3{margin:0;font:1.3rem var(--crt);color:#f4ecd8;letter-spacing:.02em}
.meta{font:.82rem var(--mono);color:var(--muted)}
.badge{display:inline-block;font:.95rem var(--crt);letter-spacing:.06em;padding:0 .45rem;border-radius:3px;border:1px solid}
.s-new{color:#f4ecd8;border-color:#f4ecd8}.s-accepted{color:var(--brass);border-color:var(--brass)}
.s-in_system{color:var(--pip);border-color:var(--pip)}.s-rejected{color:var(--muted);border-color:var(--muted)}
details{margin-top:6px}summary{cursor:pointer;color:var(--brass);font:.9rem var(--mono)}
pre{white-space:pre-wrap;word-break:break-word;font:13px/1.45 var(--mono);background:#12161a;border-radius:4px;padding:.5rem .6rem;margin:.3rem 0}
.reply{border-left:3px solid var(--pip-dim);padding-left:.7rem;margin-top:6px}
.filters{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
.filters a{font:1rem var(--crt);text-decoration:none;border:1px solid var(--steel);border-radius:3px;padding:0 .5rem;color:var(--text)}
.filters a[aria-current]{background:var(--steel);color:#fff}
footer{margin-top:48px;font:.85rem var(--mono);color:var(--muted)}
.admin form{display:grid;grid-template-columns:200px 1fr auto;gap:8px;align-items:start;margin-top:8px}
@media (max-width:640px){.admin form{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

const LANG_JS = `
(function(){var h=document.documentElement,k="foe-zmiany-lang",l;
try{l=localStorage.getItem(k)}catch(e){}
if(!l)l=(navigator.language||"en").toLowerCase().indexOf("pl")===0?"pl":"en";
function set(x){h.dataset.lang=x;h.lang=x;try{localStorage.setItem(k,x)}catch(e){}
document.querySelectorAll(".langs button").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.set===x)});
document.querySelectorAll("[data-ph-"+x+"]").forEach(function(e){e.placeholder=e.getAttribute("data-ph-"+x)});
document.querySelectorAll("option[data-"+x+"]").forEach(function(o){o.textContent=o.getAttribute("data-"+x)});}
document.querySelectorAll(".langs button").forEach(function(b){b.onclick=function(){set(b.dataset.set)}});set(l);})();`;

function page(title, body, { turnstile = false } = {}) {
  return `<!doctype html><html lang="en" data-lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<meta name="description" content="Send rule changes from the Fallout: Equestria RPG rulebooks to the fan-made Foundry VTT system.">
<meta name="robots" content="noindex"><style>${CSS}</style>
${turnstile ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : ""}
</head><body><div class="langs" role="group" aria-label="Language"><button type="button" data-set="en">EN</button><button type="button" data-set="pl">PL</button></div>
<div class="wrap">${body}</div><script>${LANG_JS}</script></body></html>`;
}

const options = (map, selected) =>
  Object.entries(map).map(([k, [en, pl]]) => `<option value="${k}"${k === selected ? " selected" : ""} data-en="${esc(en)}" data-pl="${esc(pl)}">${esc(en)} / ${esc(pl)}</option>`).join("");

function field(name, en, pl, v, { type = "text", area = false, req = false, hintEn = "", hintPl = "", phEn = "", phPl = "" } = {}) {
  const hint = hintEn ? ` <small>${t(hintEn, hintPl)}</small>` : "";
  const attrs = `id="f-${name}" name="${name}" maxlength="${MAX[name] || 200}"${req ? " required" : ""} data-ph-en="${esc(phEn)}" data-ph-pl="${esc(phPl)}"`;
  const input = area ? `<textarea ${attrs}>${esc(v[name])}</textarea>` : `<input type="${type}" ${attrs} value="${esc(v[name])}">`;
  return `<label for="f-${name}">${t(en, pl)}${req ? " *" : ""}${hint}</label>${input}`;
}

function itemHtml(r, admin = false) {
  const who = r.author ? esc(r.author) : t("anonymous", "anonimowo");
  const texts = [
    r.before_text && `<div class="meta">${t("Before", "Przed")}</div><pre>${esc(r.before_text)}</pre>`,
    r.after_text && `<div class="meta">${t("After", "Po")}</div><pre>${esc(r.after_text)}</pre>`,
    r.details && `<div class="meta">${t("Details", "Szczegóły")}</div><pre>${esc(r.details)}</pre>`,
    r.link && `<div class="meta">${t("Link", "Link")}: <a href="${esc(r.link)}" rel="nofollow noopener" target="_blank">${esc(r.link)}</a></div>`,
  ].filter(Boolean).join("");
  return `<article class="item" id="z${r.id}">
<h3>#${r.id} · ${esc(r.title)}</h3>
<div class="meta"><span class="badge s-${esc(r.status)}">${pair(STATUSES, r.status)}</span>
· ${pair(BOOKS, r.book)}${r.version ? " v" + esc(r.version) : ""}${r.location ? " · " + esc(r.location) : ""}
· ${pair(KINDS, r.kind)} · ${who} · ${esc(r.created_at.slice(0, 10))}</div>
${r.note ? `<div class="reply"><span class="meta">${t("Maintainers", "Opiekunowie")}:</span> ${esc(r.note)}</div>` : ""}
${texts ? `<details${admin ? " open" : ""}><summary>${t("Show the change", "Pokaż zmianę")}</summary>${texts}</details>` : ""}
${admin ? adminForm(r) : ""}
</article>`;
}

function adminForm(r) {
  const st = Object.entries(STATUSES).map(([k, [en, pl]]) => `<option value="${k}"${k === r.status ? " selected" : ""}>${pl} / ${en}</option>`).join("");
  return `<div class="meta">IP#: ${esc(r.ip_hash.slice(0, 10))} · ${r.contact ? "kontakt: " + esc(r.contact) : "bez kontaktu"} · zmienione ${esc(r.updated_at)}</div>
<form method="post" action="/admin/update"><input type="hidden" name="id" value="${r.id}">
<select name="status">${st}</select><textarea name="note" maxlength="${MAX.note}" placeholder="Publiczna odpowiedź (np. numer PR)">${esc(r.note)}</textarea>
<button class="send" type="submit">Zapisz</button></form>`;
}

async function listRows(env, status) {
  const q = status && STATUSES[status]
    ? env.DB.prepare("SELECT * FROM submissions WHERE status = ? ORDER BY id DESC LIMIT 200").bind(status)
    : env.DB.prepare("SELECT * FROM submissions ORDER BY id DESC LIMIT 200");
  return (await q.all()).results || [];
}

async function home(env, url, { values = {}, error = "", status = 200 } = {}) {
  const v = { book: "core1", kind: "rule", version: "1.23", ...values };
  const filter = url.searchParams.get("status") || "";
  const rows = await listRows(env, filter);
  const sent = url.searchParams.get("sent");
  const sitekey = env.TURNSTILE_SITEKEY && env.TURNSTILE_SECRET ? env.TURNSTILE_SITEKEY : "";
  const filters = [["", ["All", "Wszystkie"]], ...Object.entries(STATUSES)]
    .map(([k, [en, pl]]) => `<a href="?status=${k}#list"${k === filter ? ' aria-current="true"' : ""}>${t(esc(en), esc(pl))}</a>`).join("");

  const body = `
<header>
<div class="kicker">${t("Stable-Tec terminal · rule changes desk", "Terminal Stable-Tec · biurko zmian")}</div>
<h1>Fallout: Equestria RPG<br>${t("→ Foundry VTT", "→ Foundry VTT")}</h1>
<p class="lead">${t(
    `We are turning the <em>Fallout: Equestria RPG</em> rulebooks into a fan-made system for Foundry VTT, so groups can play online with sheets, rolls, S.A.T.S. and the whole catalog of gear. <a href="${SITE}">See what has been done so far</a>.`,
    `Przenosimy podręczniki <em>Fallout: Equestria RPG</em> na fanowski system do Foundry VTT, żeby dało się grać przez sieć: z kartami, rzutami, S.A.T.S. i całym katalogiem sprzętu. <a href="${SITE}">Zobacz, co już zrobiliśmy</a>.`)}</p>
<p>${t(
    "The rulebooks keep growing — v1.23 split the core into two books and <em>Races, Relics and Rituals</em> is on the way. If you write the rulebooks, help with them, or simply found where our system says something different, this is the place to tell us. We carry the changes into Foundry, so every table using the system gets them.",
    "Podręczniki wciąż rosną: w v1.23 główna księga podzieliła się na dwie, a w drodze jest <em>Races, Relics and Rituals</em>. Jeśli piszesz podręczniki, pomagasz przy nich albo po prostu zauważysz, że nasz system mówi coś innego, tu nam o tym powiesz. Zmiany przenosimy do Foundry, więc dostaje je każdy stół, który z niego korzysta.")}</p>
<div class="note">${t(
    "The rulebooks belong to their authors — Alex Georges (RoruArcher) and contributors. We do not edit the books here; this desk only feeds the Foundry adaptation. Nothing from it goes into the books without the authors' say.",
    "Podręczniki należą do ich autorów: Alexa Georgesa (RoruArcher) i współtwórców. Nie poprawiamy tu książek; to biurko zasila tylko adaptację na Foundry. Nic stąd nie trafia do podręczników bez zgody autorów.")}</div>
</header>

<h2>${t("What helps us most", "Co nam najbardziej pomaga")}</h2>
<ul class="help">
<li>${t("A short list of what changed in each version — even a few lines.", "Krótka lista zmian w każdej wersji — nawet kilka linijek.")}</li>
<li>${t("The page or section, so we can find it in the PDF.", "Strona albo rozdział, żebyśmy znaleźli to w PDF-ie.")}</li>
<li>${t("Old value and new value side by side (damage, cost, weight, DR…).", "Stara i nowa wartość obok siebie (obrażenia, cena, waga, DR…).")}</li>
<li>${t("A note when something is a draft and may still change.", "Znak, że coś jest szkicem i może się jeszcze zmienić.")}</li>
</ul>
<p>${t(
    "None of it is required. Prefer not to fill fields? Pick “Whole changelog” and paste everything into <em>Details</em>, or just leave a link to a document — we will sort it out.",
    "Nic z tego nie jest obowiązkowe. Nie chcesz wypełniać pól? Wybierz „Cała lista zmian” i wklej wszystko w <em>Szczegóły</em> albo zostaw link do dokumentu — resztę ogarniemy.")}</p>

<h2 id="send">${t("Send a change", "Wyślij zmianę")}</h2>
${sent ? `<div class="msg ok" role="status">${t(`Thank you! Your submission is <a href="#z${esc(sent)}">#${esc(sent)}</a>. You can follow its status below.`, `Dziękujemy! Twoje zgłoszenie ma numer <a href="#z${esc(sent)}">#${esc(sent)}</a>. Jego status zobaczysz niżej.`)}</div>` : ""}
${error ? `<div class="msg err" role="alert">${error}</div>` : ""}
<form class="card" method="post" action="/submit#send">
<div class="row"><div><label for="f-book">${t("Book", "Książka")} *</label><select id="f-book" name="book">${options(BOOKS, v.book)}</select></div>
<div>${field("version", "Version", "Wersja", v, { phEn: "1.23", phPl: "1.23" })}</div></div>
<div class="row"><div><label for="f-kind">${t("Kind of change", "Rodzaj zmiany")} *</label><select id="f-kind" name="kind">${options(KINDS, v.kind)}</select></div>
<div>${field("location", "Chapter / page", "Rozdział / strona", v, { phEn: "ch. 4, p. 212", phPl: "rozdz. 4, s. 212" })}</div></div>
${field("title", "In one line", "W jednym zdaniu", v, { req: true, phEn: "e.g. Laser pistol damage 2d10 → 2d8", phPl: "np. Pistolet laserowy: obrażenia 2d10 → 2d8" })}
<div class="row"><div>${field("before_text", "Before", "Przed", v, { area: true, hintEn: "old text or value", hintPl: "stary tekst lub wartość" })}</div>
<div>${field("after_text", "After", "Po", v, { area: true, hintEn: "new text or value", hintPl: "nowy tekst lub wartość" })}</div></div>
${field("details", "Details", "Szczegóły", v, { area: true, hintEn: "why, context, or a whole changelog", hintPl: "dlaczego, kontekst albo cała lista zmian" })}
${field("link", "Link", "Link", v, { type: "url", hintEn: "document, PDF, post — optional", hintPl: "dokument, PDF, wpis — opcjonalnie", phEn: "https://", phPl: "https://" })}
<div class="row"><div>${field("author", "Your name or nick", "Imię lub nick", v, { hintEn: "shown publicly, optional", hintPl: "widoczne publicznie, opcjonalnie" })}</div>
<div>${field("contact", "Contact", "Kontakt", v, { hintEn: "e-mail or Discord, only maintainers see it", hintPl: "e-mail lub Discord, widzą go tylko opiekunowie" })}</div></div>
<div class="hp" aria-hidden="true"><label for="f-website">Website</label><input id="f-website" name="website" tabindex="-1" autocomplete="off"></div>
${sitekey ? `<div class="cf-turnstile" data-sitekey="${esc(sitekey)}" data-theme="dark" style="margin-top:14px"></div>` : ""}
<p class="meta">${t(
    "Everything except the contact field will be shown publicly in the list below. Contact is used only to ask about your submission.",
    "Wszystko poza kontaktem będzie widoczne publicznie na liście niżej. Kontakt służy tylko do dopytania o zgłoszenie.")}</p>
<button class="send" type="submit">${t("Send", "Wyślij")}</button>
</form>

<h2 id="list">${t("Submissions", "Zgłoszenia")}</h2>
<p class="meta">${t(
    "New → Accepted (waiting to be built) → In the system (with a link to the change) — or Not taken, with a reason.",
    "Nowe → Przyjęte (czeka na wdrożenie) → W systemie (z linkiem do zmiany) — albo Nieprzyjęte, z uzasadnieniem.")}</p>
<nav class="filters">${filters}</nav>
${rows.length ? rows.map((r) => itemHtml(r)).join("") : `<p>${t("Nothing here yet.", "Na razie pusto.")}</p>`}

<footer>${t(
    `Unofficial fan project, not affiliated with Bethesda Softworks or Hasbro. Code: <a href="${REPO}">GitHub</a>.`,
    `Nieoficjalny projekt fanowski, niezwiązany z Bethesda Softworks ani Hasbro. Kod: <a href="${REPO}">GitHub</a>.`)}</footer>`;
  return new Response(page("Rule changes desk · Fallout: Equestria RPG", body, { turnstile: !!sitekey }), { status, headers: headers() });
}

async function submit(request, env, url) {
  const form = await request.formData();
  const v = {};
  for (const k of ["book", "kind", ...Object.keys(MAX)]) v[k] = String(form.get(k) ?? "").trim();
  const bad = (en, pl) => home(env, url, { values: v, error: t(en, pl), status: 400 });

  if (form.get("website")) return Response.redirect(url.origin + "/?sent=0#send", 303); // pułapka na boty
  if (!BOOKS[v.book] || !KINDS[v.kind]) return bad("Pick a book and a kind of change.", "Wybierz książkę i rodzaj zmiany.");
  if (!v.title) return bad("Please describe the change in one line.", "Opisz zmianę jednym zdaniem.");
  if (!v.before_text && !v.after_text && !v.details && !v.link)
    return bad("Add the change itself — Before/After, Details or a link.", "Dodaj samą zmianę — Przed/Po, Szczegóły albo link.");
  for (const [k, n] of Object.entries(MAX)) if (k !== "note" && v[k].length > n) return bad(`The field “${k}” is too long.`, `Pole „${k}” jest za długie.`);
  if (v.link && !/^https?:\/\//i.test(v.link)) return bad("The link must start with http:// or https://.", "Link musi zaczynać się od http:// lub https://.");

  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (env.TURNSTILE_SECRET) {
    const body = new FormData();
    body.append("secret", env.TURNSTILE_SECRET);
    body.append("response", String(form.get("cf-turnstile-response") || ""));
    body.append("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const out = await res.json().catch(() => ({}));
    if (!out.success) return bad("The anti-bot check failed — please try again.", "Sprawdzenie antybotowe nie przeszło — spróbuj jeszcze raz.");
  }

  const ipHash = await sha256((env.IP_SALT || "foe") + ip);
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM submissions WHERE ip_hash = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 hour')"
  ).bind(ipHash).first();
  if ((recent?.n || 0) >= LIMIT_PER_HOUR)
    return bad("Too many submissions in an hour — try later, or put everything into one “Whole changelog”.", "Za dużo zgłoszeń w godzinę — spróbuj później albo wrzuć wszystko jako jedną „Całą listę zmian”.");

  const r = await env.DB.prepare(
    `INSERT INTO submissions (book, version, kind, location, title, before_text, after_text, details, link, author, contact, ip_hash)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`
  ).bind(v.book, v.version, v.kind, v.location, v.title, v.before_text, v.after_text, v.details, v.link, v.author, v.contact, ipHash).first();
  return Response.redirect(`${url.origin}/?sent=${r.id}#send`, 303);
}

function authorized(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const h = request.headers.get("authorization") || "";
  if (!h.startsWith("Basic ")) return false;
  let decoded = "";
  try { decoded = atob(h.slice(6)); } catch { return false; }
  const pass = decoded.slice(decoded.indexOf(":") + 1);
  if (pass.length !== env.ADMIN_PASSWORD.length) return false;
  let diff = 0;
  for (let i = 0; i < pass.length; i++) diff |= pass.charCodeAt(i) ^ env.ADMIN_PASSWORD.charCodeAt(i);
  return diff === 0;
}
const askLogin = () => new Response("Login required", { status: 401, headers: { "www-authenticate": 'Basic realm="foe-zmiany", charset="UTF-8"' } });

async function admin(env, url) {
  const filter = url.searchParams.get("status") || "";
  const rows = await listRows(env, filter);
  const counts = (await env.DB.prepare("SELECT status, COUNT(*) AS n FROM submissions GROUP BY status").all()).results || [];
  const c = Object.fromEntries(counts.map((x) => [x.status, x.n]));
  const filters = [["", "Wszystkie"], ...Object.entries(STATUSES).map(([k, [, pl]]) => [k, `${pl} (${c[k] || 0})`])]
    .map(([k, label]) => `<a href="/admin?status=${k}"${k === filter ? ' aria-current="true"' : ""}>${esc(label)}</a>`).join("");
  const body = `<header><div class="kicker">Panel opiekunów</div><h1>Biurko zmian</h1>
<p><a href="/">← strona publiczna</a> · <a href="/api/submissions">JSON</a></p></header>
<nav class="filters">${filters}</nav><div class="admin">${rows.map((r) => itemHtml(r, true)).join("") || "<p>Pusto.</p>"}</div>`;
  return new Response(page("Panel · biurko zmian", body), { headers: headers({ "cache-control": "no-store" }) });
}

async function adminUpdate(request, env, url) {
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return new Response("Bad origin", { status: 403 });
  const f = await request.formData();
  const id = Number(f.get("id"));
  const status = String(f.get("status") || "");
  const note = String(f.get("note") || "").trim().slice(0, MAX.note);
  if (!Number.isInteger(id) || !STATUSES[status]) return new Response("Bad request", { status: 400 });
  await env.DB.prepare("UPDATE submissions SET status = ?, note = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?")
    .bind(status, note, id).run();
  return Response.redirect(`${url.origin}/admin#z${id}`, 303);
}

async function api(env, url) {
  const rows = (await listRows(env, url.searchParams.get("status"))).map(({ contact, ip_hash, ...pub }) => pub);
  return new Response(JSON.stringify(rows, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "x-content-type-options": "nosniff" },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname: p } = url;
    const m = request.method;
    try {
      if (m === "GET" && p === "/") return await home(env, url);
      if (m === "POST" && p === "/submit") return await submit(request, env, url);
      if (m === "GET" && p === "/api/submissions") return await api(env, url);
      if (p === "/admin" || p === "/admin/update") {
        if (!authorized(request, env)) return askLogin();
        if (m === "GET" && p === "/admin") return await admin(env, url);
        if (m === "POST" && p === "/admin/update") return await adminUpdate(request, env, url);
      }
      if (m === "GET" && p === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
      return new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } });
    } catch (e) {
      console.error(e);
      return new Response("Server error", { status: 500, headers: { "content-type": "text/plain" } });
    }
  },
};
