/**
 * Wyposażenie NPC z kreatora (zasada domowa — podręcznik daje gotowe bloki tylko części frakcji).
 * Czysta logika bez Foundry: wybiera nazwy z katalogu (data/catalog.json), zaklęć (data/spells.json)
 * i manewrów (data/maneuvers.json) według archetypu, poziomu i umiejętności NPC.
 *
 * Progi poziomu: 1–4, 5–10, 11–17, 18+ (jak „Level of Difficulty” bloków frakcji w Core II).
 */

export const tierOf = level => (level <= 4 ? 0 : level <= 10 ? 1 : level <= 17 ? 2 : 3);

// [broń[], pancerz[]] na każdy próg; nazwy dokładnie jak w data/catalog.json
export const NPC_GEAR = {
  raider: [
    [[".32 Pistol", "Tire Iron"], ["Raider Barding", "Raider Helmet"]],
    [["Sawed Off Shotgun", "Sledgehammer"], ["Raider Commando Barding", "Raider Helmet"]],
    [["IFR-9 Assault Rifle", "Machete", "Frag Grenade"], ["Leather Barding, Armored and Reinforced", "Metal Helmet"]],
    [["Minigun", "Super Sledge", "Frag Grenade"], ["Equestrian Combat Barding, Reinforced", "Metal Helmet, Reinforced"]]
  ],
  mercenary: [
    [["9mm Pistol", "Combat Knife"], ["Leather Barding", "Metal Helmet"]],
    [["IFR-9 Assault Rifle", "Combat Knife", "Frag Grenade"], ["Mercenary/Slaver Barding", "Metal Helmet"]],
    [["Battle Rifle", "Combat Knife", "Frag Grenade"], ["Caravan Scout Barding", "Metal Helmet, Reinforced"]],
    [["Light MG (Pony Assault Weapon) (PAW)", "Combat Knife", "Plasma Grenade"], ["Talon Combat Barding", "Talon Combat Helmet"]]   // pl-ok (nazwa z katalogu)
  ],
  guard: [
    [["Varmint Rifle", "Police Baton"], ["Leather Vest, Armored", "Construction Helmet"]],
    [["Service Rifle", "Police Baton"], ["Settlement Security Barding", "Metal Helmet"]],
    [["Caravan Shotgun", "Shock Baton"], ["Friendship City Security Barding", "Metal Helmet"]],
    [["Battle Rifle", "Shock Baton", "Frag Grenade"], ["Security Armor (Casino, Reinforced)", "Security Helmet (Casino, Reinforced)"]]
  ],
  ranger: [
    [["FIP-7 Magical Beam Pistol", "Combat Knife"], ["Armored Robe (Ranger)", "Hood"]],
    [["FIR-9 Magical Beam Rifle", "Combat Knife"], ["Salvaged Ranger Barding", "Salvaged Ranger Helmet"]],
    [["Minigun", "FIR-9 Magical Beam Rifle"], ["Ranger Powered armor (P-45d)", "Ranger Powered Helmet (P-45d)"]],
    [["AER-20 Magical Gatling Laser", "Super Sledge"], ["Ranger Powered armor (P-51b)", "Ranger Powered Helmet (P-51b)"]]
  ],
  sniper: [
    [["Varmint Rifle", "Knife"], ["Leather Barding", "Hood"]],
    [[".32 Hunting Rifle", "9mm Pistol", "Combat Knife"], ["Leather Barding, Armored", "Hood"]],
    [["High Powered Hunting Rifle", "FS-4 10mm Pistol", "Combat Knife"], ["Equestrian Reconnaissance Barding", "Equestrian Recon Armor Helmet"]],
    [["IFD-501 Sniper Rifle", "FS-4 10mm Pistol", "Combat Knife"], ["Equestrian Stealth Suit Mk II", "Equestrian Recon Armor Helmet"]]
  ],
  trader: [
    [[".32 Pistol"], ["Armored Duster", "Roving Trader Hat"]],
    [["9mm Pistol"], ["Armored Duster", "Roving Trader Hat"]],
    [["Caravan Shotgun", "9mm Pistol"], ["Caravan Scout Barding", "Roving Trader Hat"]],
    [[".44 Magnum", "Caravan Shotgun"], ["Caravan Scout Barding", "Cowboy Hat (Stetson or Otherwise)"]]
  ],
  doctor: [
    [[".22 Pistol"], ["Leather Vest, Armored"]],
    [["9mm Pistol"], ["Leather Barding"]],
    [["FS-4 10mm Pistol"], ["Equestrian Combat Barding, Medical"]],
    [["FIP-7 Magical Beam Pistol"], ["Equestrian Combat Barding, Medical"]]
  ],
  scientist: [
    [[".22 Pistol"], ["Radiation Suit"]],
    [["FIP-7 Magical Beam Pistol"], ["Armored Jumpsuit (Stable Utility)"]],
    [["Magical Pulse Pistol"], ["All-Purpose Science Suit"]],
    [["FIP-31 Disintegration Pistol"], ["All-Purpose Science Suit"]]
  ],
  mage: [
    [["Knife"], ["Leather Barding"]],
    [["Combat Knife"], ["Leather Barding, Armored"]],
    [["Combat Knife"], ["Leather Barding, Armored and Reinforced"]],
    [["Combat Knife"], ["Equestrian Combat Barding, Reinforced"]]
  ],
  scavver: [
    [[".32 Pistol", "Lead Pipe"], ["Leather Barding"]],
    [["Single Shotgun", "Hatchet"], ["Leather Barding, Armored", "Construction Helmet"]],
    [["Lever Action Rifle", "Machete"], ["Metal Barding", "Metal Helmet"]],
    [["Hunting Shotgun", "Machete", "Frag Grenade"], ["Metal Barding, Reinforced", "Metal Helmet, Reinforced"]]
  ],
  // łowcy niewolników chcą łapać żywcem: pałki elektryczne, granaty ogłuszające
  slaver: [
    [["9mm Pistol", "Police Baton"], ["Mercenary/Slaver Barding"]],
    [["Varmint Rifle", "Cattle Prod"], ["Slaver Trooper Barding", "Metal Helmet"]],
    [["Caravan Shotgun", "Shock Baton", "Stun Grenades"], ["Slaver Patrol Barding", "Metal Helmet"]],
    [["Battle Rifle", "Shock Baton", "Stun Grenades"], ["Bombshell Slaver Barding", "Metal Helmet, Reinforced"]]
  ],
  civilian: [
    [["Knife"], []],
    [[".22 Pistol"], []],
    [["9mm Pistol"], ["Leather Vest, Armored"]],
    [["9mm Pistol"], ["Leather Vest, Armored"]]
  ]
};

// Zaklęcia jednorożców w kolejności wyboru (Telekineza zawsze, jak u gracza)
const SPELLS_COMBAT = ["Magical Arrow", "Zap", "Shield", "Pyre", "Magical Beam II", "Telekinetic Bullet II", "Sonic Scream", "Gatling Beam"];
export const NPC_SPELLS = {
  mage: ["Magical Arrow", "Shield", "Magical Beam I", "Zap", "Magical Beam II", "Pyre", "Telekinetic Bullet II", "Icebolt", "Electrify", "Sonic Scream", "Gatling Beam", "Solar Wrath"],
  doctor: ["Minor Healing", "Painkiller", "Heal", "Cleanse Poison", "Shield", "Regenerate", "Restore", "Good as New!"],
  scientist: ["Spark", "Magical Beam I", "Repair", "Mend", "Zap", "Electrify", "Disruptor Beam"],
  trader: ["Lie Detector", "Shield", "Zap", "Mind Read"],
  slaver: ["Magical Arrow", "Zap", "Nerve Pinch", "Induce Sleep", "Telepathic Stunner", "Knock Out", "Dominate"],
  civilian: ["Light", "Minor Healing", "Shield"]
};
// Manewry lotu w kolejności wyboru (poziom 0 zawsze, jak u gracza)
const MANEUVERS_COMBAT = ["Aerial Dash", "Hover", "Zig-Zag", "Aerial Charge", "Dive-Bomb", "Barrel Roll", "Stay On Target", "Dust in the Eyes", "Juke", "Aerial Ace", "Recoil Manipulation", "Falcon Punch", "Shadowbolt Blitz", "Seismic Toss"];
export const NPC_MANEUVERS = {
  sniper: ["Hover", "Stay On Target", "Aerial Dash", "Zig-Zag", "Recoil Manipulation", "Juke", "Aerial Ace", "Barrel Roll"],
  doctor: ["Hover", "Aerial Dash", "Zig-Zag", "Second Wind", "Barrel Roll", "Juke"],
  civilian: ["Hover", "Aerial Dash", "Zig-Zag"]
};

// próg rangi na poziom zaklęcia/manewru (jak RANK_FOR_LEVEL w flight.mjs)
const RANK_FOR = [0, 25, 50, 75, 100];
const maxLevelFor = rank => [4, 3, 2, 1, 0].find(l => rank >= RANK_FOR[l]);

/**
 * Plan wyposażenia: { weapons, armor, spells, maneuvers } — nazwy. Brakujące w danych pomija (find… zwraca null).
 * opts: { archetype, level, raceKey, attrs, magicRank, flightRank, caster, flier, natural } (naturalna broń rasy — zwykle natural-weapons.mjs)
 * spellLevels / maneuverLevels: Map nazwa → poziom (z data/), żeby nie dawać zaklęć ponad rangę.
 */
export function npcLoadout(opts, { spellLevels = new Map(), maneuverLevels = new Map() } = {}) {
  const { archetype = "raider", level = 1, attrs = {}, magicRank = 0, flightRank = 0, caster = false, flier = false, natural = [] } = opts;
  const tier = tierOf(level);
  const [weapons, armor] = (NPC_GEAR[archetype] ?? NPC_GEAR.raider)[tier];
  const out = { tier, weapons: [...natural, ...weapons], armor: [...armor], spells: [], maneuvers: [] };

  if (caster) {
    // jak u gracza: Telekineza + co najmniej zaklęcie 1. poziomu, wyżej według rangi Magic
    const max = Math.max(1, maxLevelFor(magicRank));
    const int = Number(attrs.int) || 0;
    const cap = { 2: int, 3: Math.floor(int / 3), 4: 1 };          // limity znanych zaklęć (s. 246)
    const used = { 2: 0, 3: 0, 4: 0 };
    const n = archetype === "mage" ? 2 + Math.floor(level / 3) : Math.min(4, 1 + Math.floor(level / 6));
    out.spells.push("Telekinesis");
    for (const name of NPC_SPELLS[archetype] ?? SPELLS_COMBAT) {
      if (out.spells.length > n) break;
      const l = spellLevels.get(name);
      if (l === undefined || l > max) continue;
      if (cap[l] !== undefined && used[l] >= cap[l]) continue;
      if (cap[l] !== undefined) used[l]++;
      out.spells.push(name);
    }
  }

  if (flier) {
    const max = maxLevelFor(flightRank);
    const agi = Number(attrs.agi) || 0;
    const cap = { 2: agi, 3: Math.floor(agi / 3), 4: 1 };          // limity manewrów (s. 379)
    const used = { 2: 0, 3: 0, 4: 0 };
    for (const [name, l] of maneuverLevels) if (l === 0) out.maneuvers.push(name);
    let n = Math.floor(flightRank / 10);                            // ogółem ranga/10
    for (const name of NPC_MANEUVERS[archetype] ?? MANEUVERS_COMBAT) {
      if (n <= 0) break;
      const l = maneuverLevels.get(name);
      if (!l || l > max) continue;
      if (cap[l] !== undefined && used[l] >= cap[l]) continue;
      if (cap[l] !== undefined) used[l]++;
      out.maneuvers.push(name);
      n--;
    }
  }
  return out;
}
