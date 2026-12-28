# Instrukcje dla agentów — Fallout: Equestria (foe-rpg)

## Cel i zakres
Rozwijamy jeden system Foundry VTT, z edycją 1.23 jako głównym kierunkiem i zachowanym Legacy 1.22. Nie kończymy podręcznika za autorów. Homebrew i House Rules należą do Wanderer's Almanac, nie do podstawowego profilu edycji. Nie usuwaj działającego Legacy ani nie przełączaj istniejących światów automatycznie.

Przed pracą przeczytaj [CLAUDE.md](CLAUDE.md) (obowiązuje wszystkich agentów), [politykę zasad](docs/rules-policy.md), [architekturę](docs/architecture.md), [rejestr migracji](docs/migration-1.23.md) i, jeśli dotykasz danych lub integracji, [kontrakty](docs/integration-contracts.md). Sprawdź aktualny main oraz istniejące zmiany; nie nadpisuj pracy innych agentów. Szukaj również bardziej szczegółowych instrukcji w katalogu, który modyfikujesz.

## Praca ze źródłami
- Najpierw ustal edycję, rozdział i zakres danej zasady; oddziel tekst źródłowy, interpretację i stan kodu.
- Materiały niepubliczne czytaj wyłącznie w uprawnionym środowisku. Nie kopiuj podręczników, wyciągów, niewydanych tabel, prywatnych danych ani sekretów do tego publicznego repozytorium, PR, logów, testów lub artefaktów. Jeśli brak dostępu lub zgody na publikację, oznacz blokadę i poproś właściciela o rozstrzygnięcie.
- Nie zgaduj brakującej mechaniki. Oznacz BRAK/MISSING; nie używaj po cichu 1.22 jako zamiennika w 1.23. Zachowuj istniejącą funkcjonalność, dopóki nie ma zweryfikowanego planu zmiany.
- Używaj istniejących profili w module/edition.mjs i bramek Almanachu w module/almanac.mjs; unikaj rozproszonych wyjątków. Zmiany w oficjalnej mechanice nie mogą wymagać włączenia waRules lub waLooks.

## Zmiana kodu i testy
1. Określ wymaganie, źródło (w prywatnym rejestrze, jeśli trzeba), ścieżki kodu i kryteria akceptacji. Aktualizuj odpowiedni wpis backlogu.
2. Wykonaj mały, spójny PR. Zachowaj identyfikatory, kompatybilność zapisanych Actor/Item i kontrakty FoE-Hub. Jeśli potrzebna migracja, zaprojektuj ją jawnie, z kopią zapasową, idempotencją i scenariuszem cofnięcia. Nie zmieniaj danych produkcyjnych.
3. Dodaj testy dla 1.23, regresji 1.22 oraz Almanachu włączonego i wyłączonego, stosownie do zakresu. Zachowaj EN/PL i zgodność V13/V14. Używaj syntetycznych danych w testach.
4. Uruchom odpowiednie istniejące testy w Node.js 22: `node tools/boot-check.mjs`, `node tools/edition-check.mjs`, `node tools/movement-check.mjs`, `node tools/natural-weapons-check.mjs`. Przy zmianie treści okna zasad: `npm ci --no-audit --no-fund`, `npm run build:rules`; przy zmianie ikon: `npm run check:icons`. Sprawdź dodatkowe testy w tools/ dla zmienianego obszaru. Nie twierdź, że test wykonano, jeśli nie został uruchomiony.
5. W PR opisz zmiany, wpływ na obie edycje, integracje, migracje, wyniki testów i otwarte kwestie. Nie zatwierdzaj niezweryfikowanej zgodności z podręcznikiem.

## Wydania
Zgodnie z CLAUDE.md: nie podbijaj `system.json.version` w zwykłym PR. Podbicie tylko po wyraźnym poleceniu wydania, osobnym PR i po sprawdzeniu aktualnego main. Nie scalaj, nie publikuj wydania i nie wdrażaj produkcji bez polecenia. Jeśli zmiana dotyczy paczki, oznacz „Do wydania: wymaga podbicia wersji”. Dokumentacja poza paczką sama nie wymaga podbicia.

## Współpraca
ChatGPT może przygotować analizę i kryteria; Codex/Claude implementują i testują. Decyzje o zasadach i publikacji zatwierdza właściciel projektu. Rejestry w docs/ są roboczym punktem koordynacji, nie dowodem ukończenia audytu.
