# Kontrakty integracyjne (stan zaobserwowany i wymagania)

Stan 2026-12-29. Publiczny kontrakt oparty na kodzie [FoE-Hub](https://github.com/V-Cancrosa/FoE-Hub/blob/main/scripts/foe-hub.mjs) i jego [README](https://github.com/V-Cancrosa/FoE-Hub/blob/main/README.md). Nie zawiera prywatnej konfiguracji usług ani danych kampanii. Nie jest specyfikacją gwarantowaną wstecznie; proponowane usprawnienia są oznaczone oddzielnie.

## foe-rpg → FoE-Hub
Od inicjalizacji systemu moduły mogą odczytać `game.foe.api.v1`. Konsument powinien sprawdzić dostępność w `ready`. Wersja API jest niezależna od edycji świata i wersji pakietu. Identyfikatory oraz kształt migawek pozostają bez zmian.

| Pole v1 | Znaczenie |
|---|---|
| `ATTRS` | Zamrożona kopia słownika kluczy S.P.E.C.I.A.L. |
| `skinOf(actor)`, `skinPaint(id)` | Identyfikator wyglądu karty i jego parametry |
| `taintState(actor)` | Stan skażenia z flag aktora, do migawki trafiają jedynie pos i alicorn |
| `hitTableFor(race)`, `tableLocations(key)` | Identyfikator tabeli i uporządkowane lokacje trafień |

API działa na przekazanym obiekcie. Konsument odpowiada za uprawnienia, dobór dokumentów i wysyłkę. Ścieżki używane przez starsze moduły zostają dostępne. Zmiana łamiąca ten kontrakt wymaga nowej wersji API i okresu współistnienia.

FoE-Hub 1.0.1 deklaruje minimum foe-rpg 0.93.0. Jego kod importuje bezpośrednio ATTRS z module/data.mjs, skinOf/skinPaint z module/skins.mjs, taintState z module/taint.mjs oraz hitTableFor/tableLocations z module/combat.mjs. Zmiana ścieżki lub sygnatury może zepsuć uruchomienie dodatku. Nie usuwaj bez warstwy zgodności i testu z oboma pakietami.

Migawki tylko Actor.type=character, wysyłane przez aktywnego MG z opóźnieniem 3000 ms. Hooki: createActor, updateActor, createItem, updateItem, deleteItem, updateActiveEffect; początkowa kolejka po 5 s. Jeśli stary system nadal rejestruje własną synchronizację, moduł wstrzymuje swój start.

## FoE-Hub → portal
| Metoda / ścieżka | Treść | Uwierzytelnienie |
|---|---|---|
| POST /api/foundry/postacie | {world, characters: [snapshot, ...]} | Bearer, klucz synchronizacji zapisany po stronie klienta MG |
| POST /api/foundry/obecnosc | {world, users: [{name, gm, character: {id, name} lub null}]} | Bearer, osobny klucz pochodny HMAC-SHA256(klucz synchronizacji, "obecnosc") |

Obecność: co 60 s i przy zmianie połączenia; raportuje aktywny MG, a bez MG aktywny użytkownik o najmniejszym ID. Pusty adres wyłącza synchronizację. Klucz obecności nie może uprawniać do modyfikowania kart. Nie zapisuj sekretów ani rzeczywistych migawek w Git.

### Migawka postaci (obecne pola)
| Grupa | Pola |
|---|---|
| Tożsamość / wygląd | id, name, img, skin, skinId, skinVars, skinLabel |
| Rozwój | race, level, xp, karma, caps, cutieMark, cutieMarkText |
| resources | sats, luck, strain, rads: value/max |
| attributes | klucz atrybutu: value (total), tn |
| skills | klucz znanej umiejętności: attr, tag, rank, tn |
| locations | klucz części ciała: wounds, limit, status, dt (dtTotal) |
| derived | carry, weight, speed, sneakSpeed, dmgPerWound, totalWounds, radResist, initMod |
| taint | pos, alicorn |
| Przedmioty | features(name, kind, active), spells(name), weapons(name, qty), armor(name, equipped, dt), gear(name, qty) |
| Inne | notes (tekst bez HTML), updated (ISO) |

Wersja edycji, języki postaci i Pink Cloud nie są osobnymi polami najwyższego poziomu w obecnym snapshot(). Nie zakładaj, że wszystkie dane aktora są eksportowane. Nie utożsamiaj wyliczonego TN z wartością bazową. Nie zmieniaj znaczenia istniejących pól bez skoordynowanej migracji odbiorców.

## Odbiorcy i granice zaufania
Portal reprezentuje stan postaci i może generować powiadomienia Discord na podstawie różnic kolejnych migawek. Ankiety i kronika są odpowiedzialnością portalu, a rejestrowanie sesji i transkrypcja odrębnym procesem. Nie zakładaj, że istnieje automatyczny zapis do Foundry lub automatyczna publikacja nagrań.

Odbiorca powinien kontrolować widoczność danych (w tym Taint i notatek), rozdzielać uprawnienia gracza/MG oraz nie publikować materiałów bez zgody. Nagrywanie wyłącznie w uzgodnionym zakresie. Nie dodawaj danych osobowych lub sekretów do kontraktu bez wyraźnej potrzeby i decyzji właściciela. Prywatne endpointy, schemat DB i testy wdrożeniowe utrzymuj w odpowiednich prywatnych repozytoriach.

## Wymagania regresyjne przy migracji (do wdrożenia/weryfikacji)
- Syntetyczne migawki 1.22 i 1.23, z Almanachem i bez; wartości pochodne porównane z kartą Foundry.
- Zachowanie istniejących identyfikatorów i typów; odbiorca toleruje brak opcjonalnych pól. Nowe pola addytywne, uzgodniona wersja schematu przy zmianach łamiących kontrakt.
- Test powtórnego wysłania migawki, obrażeń i leczenia, zmiany edycji, braku nieuzasadnionych ogłoszeń; test dostępu gracza i MG.
- Test awarii sieci, niepoprawnego klucza, klucza obecności na endpoint kart i wielokrotnej synchronizacji. Obecny klient czyści kolejkę przed wysłaniem; automatycznego retry nie uznajemy za zapewnione.
- Zmiany API koordynuj z właścicielem odbiorcy. Bez testu wdrożenia nie deklaruj produkcyjnej zgodności.

## MIG-13

Weryfikacja offline 2026-12-29. `node tools/adapters-check.mjs` sprawdza w obu edycjach i czterech kombinacjach Almanachu obsługę drzwi i wytrycha, barier, wyboru pogody oraz zachowanie bez dodatków i przy niedostępnych metodach. Wyłączenie Threshold pozostawia drzwi natywne. Aktywnej bariery bez metody zapisu terminal nie nadpisuje przez pole drzwi Foundry. Uszkodzona synchronizacja pogody nie blokuje ustawienia pogody FoE.

Dodatkowy wariant `node tools/adapters-check.mjs ../Threshold-Forge-Module ../Weather_Forging` przyjmuje zaufane lokalne kopie obu repozytoriów. Uruchamia ich kod, bez połączenia ze światem.

| Dodatek | Sprawdzony zakres na syntetycznych dokumentach | Otwarte |
|---|---|---|
| [Threshold 0.12.4](https://github.com/V-Cancrosa/Threshold-Forge-Module/tree/c46eb9b) | BarrierManager, kanały, stan drzwi, hak preDamage i jednokrotne odjęcie DT | Rzeczywiste ściany, geometria, role i żądania graczy na dwóch klientach V13/V14 |
| [Weather Forging 0.4.5](https://github.com/V-Cancrosa/Weather_Forging/tree/1c27805) | WeatherController, zapis flagi i odczyt 16 celów przejścia | Renderowanie i przejścia w V14. W V13 sprawdzić konfigurację bez dodatku, który wymaga V14 |

## Moduły opcjonalne
Threshold: istniejący adapter osłony/ballistyki i drzwi (module/cover.mjs, module/doors.mjs i czyste odpowiedniki). Weather Forging: module/weather-wf.mjs. Zweryfikuj publiczne API i wersje przed zmianą; zachowaj działanie bez modułu. Weaver of Walls współpracuje opcjonalnie z Threshold; Path Doctor nie wymaga specjalnego API FE według obecnej dokumentacji. Nie dodawaj twardych zależności bez uzasadnienia.
