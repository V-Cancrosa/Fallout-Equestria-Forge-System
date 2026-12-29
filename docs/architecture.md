# Architektura systemu i granice odpowiedzialności

Stan: mapa robocza, 2026-12-22. Oparta na manifestach, README i wybranych modułach źródłowych; nie jest pełnym audytem ani potwierdzeniem wdrożenia.

## System
- Pakiet `foe-rpg`, Foundry V13/V14; wersja pakietu jest niezależna od wersji podręcznika.
- Jeden system, dwa profile zasad. Nowe światy wybierają 1.23; istniejące bez zapisanego protokołu zachowują 1.22. Zmiana edycji jest decyzją MG.
- `system.json` — manifest i typy dokumentów; `module/foe.mjs` — rejestracja modeli, kart, hooków, ustawień i integracji.
- `module/data.mjs` — modele danych Actor/Item; `module/edition.mjs` — profile Legacy/Core i funkcje zależne od edycji; `module/protocol.mjs` — wybór i blokada edycji; `module/almanac.mjs` — bramki dodatku (waRules, waLooks).
- `module/creation-data.mjs`, `module/creator.mjs` — dane i kreator postaci; `module/attack.mjs`, `module/combat.mjs`, `module/movement.mjs` — walka/ruch; `module/survival.mjs`, `module/taint.mjs`, `module/pink.mjs`, `module/pink-data.mjs` — obszary przetrwania i zagrożeń.
- `data/` — katalogi i dane; `templates/`, `styles/`, `lang/` — widoki i lokalizacja; `tools/` — testy i generatory. Nie utożsamiaj języka interfejsu z językami postaci.
- `module/integrations.mjs` — adaptery opcjonalnych modułów, w tym Carousel Combat Tracker, Dice Tray, Monk's Active Tile Triggers, Tokenizer.
- `module/cover.mjs`, `module/cover-data.mjs`, `module/doors.mjs`, `module/doors-data.mjs` — istniejące punkty integracji Threshold; `module/weather-wf.mjs` — istniejący adapter Weather Forging. Ich obecność nie dowodzi kompletności ani poprawności mechaniki.

## Ekosystem
```mermaid
flowchart TD
    R[Uprawnione źródła zasad] -. weryfikacja .-> F[Foundry: foe-rpg]
    F --- E[1.22 Legacy / 1.23 Core]
    F --- A[Wanderer's Almanac: opcjonalny]
    F --> H[FoE-Hub: moduł]
    H --> P[Zewnętrzny portal kampanii]
    P <--> D[Discord: komendy / powiadomienia / ankiety]
    D --> W[Opcjonalny bot nagrywający]
    W -. zatwierdzone materiały .-> P
    F <-. opcjonalny adapter .-> T[Threshold]
    F <-. opcjonalny adapter .-> Q[Weather Forging]
    T <-. opcjonalne API .-> V[Weaver of Walls]
    X[Path Doctor] -. narzędzie administracyjne .-> F
```

Diagram pokazuje role i przepływy funkcjonalne, nie prywatną konfigurację, stan wdrożenia ani pełną automatyzację.
- Foundry jest proponowanym nadrzędnym źródłem stanu mechanicznego postaci. Portal przechowuje reprezentację na potrzeby graczy; nie zakładamy zapisu zwrotnego do Actor bez odrębnego, zatwierdzonego kontraktu.
- [FoE-Hub](https://github.com/V-Cancrosa/FoE-Hub) zależy od foe-rpg (manifest: co najmniej 0.93.0). Eksportuje karty i obecność. Nie przenosimy tej funkcji z powrotem do rdzenia.
- [Threshold](https://github.com/V-Cancrosa/Threshold-Forge-Module) i [Weather Forging](https://github.com/V-Cancrosa/Weather_Forging) są niezależnymi modułami; używaj adapterów i zachowuj działanie systemu bez nich.
- [Weaver of Walls](https://github.com/V-Cancrosa/Weaver-of-Walls) rekomenduje Threshold, ale nie wymaga foe-rpg. [Path Doctor](https://github.com/V-Cancrosa/path-doctor) jest narzędziem administracyjnym, nie częścią mechaniki FE.
- Portal kampanii, boty i materiały fabularne mają własny cykl rozwoju. Nie kopiuj ich prywatnej konfiguracji lub danych do systemu.

## Wydania i testy
CLAUDE.md jest źródłem polityki wydawniczej. Workflow release.yml sprawdza istniejący tag, generuje link download w manifeście wydania i buduje paczkę. Nie naprawiaj ręcznie starego linku w źródłowym system.json bez sprawdzenia artefaktu release. Katalog docs/ i AGENTS.md nie należą do paczki według obecnego workflow. Testy i ograniczenia: [AGENTS.md](../AGENTS.md).

## Otwarte decyzje
Zasady wycofania starych importów po przejściu konsumentów na [game.foe.api.v1](integration-contracts.md), zakres migracji zapisanych światów i polityka zgodności adapterów po zmianach edycji. Najpierw audyt i testy, następnie ewentualna zmiana architektury.
