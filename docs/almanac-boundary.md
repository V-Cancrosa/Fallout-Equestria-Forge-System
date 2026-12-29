# Granica Wanderer's Almanac

Stan na 29 grudnia 2026 r. • MIG-01, MIG-05, MIG-10

Wybór profilu należy do `module/editions/world.mjs`. Obie edycje działają z każdą kombinacją przełączników. Odczyt `game.settings.get` zwraca zapisaną wartość Foundry. Moduły systemu, które potrzebują wartości z uwzględnieniem przełączników, korzystają z `foeSetting(key, fallback)` w `module/almanac.mjs`. Wyłączenie dodatku nie kasuje preferencji. Zewnętrzny kod odczytujący wcześniej zablokowaną wartość wprost z Foundry powinien uwzględnić tę zmianę.

## Rejestr 25 ustawień

Każdy klucz występuje w jednej grupie. Ścieżki są względne wobec `module/`. Tabela opisuje zachowanie kodu, w tym wartości po wyłączeniu grupy. Nie przesądza o pochodzeniu reguł podręcznikowych.

| Grupa | Ustawienia | Po wyłączeniu | Odbiorcy |
|---|---|---|---|
| waLooks | uiLook | foundry | ui-theme |
| waLooks | uiWelcome, uiSounds, efsColors | false | ui-theme |
| waLooks | crtEffect | false | foe, pipbuck-casing |
| waLooks | sheetEffects | false | sheets, skin-apply, pipbuck-casing |
| waLooks | fxCombat, fxStatuses | false | fx, fx-status |
| waLooks | satsTargeting | false | sats-targeting |
| waLooks | tokenizerFrames, tokenizerAuto | false | integrations |
| waLooks | terminalBootAnim | false | terminal, terminal-sheet |
| waLooks | dice3dColors | none | dice3d |
| waRules | pipbuckGadgets | false | skin-apply |
| waRules | overloadRule | book | data |
| waRules | tkThrowRule | book | attack |
| waRules | tkHeavyThrow | false | attack, sheets, throw |
| waRules | powerArmorUntrainedAgi | 0 | saddle |
| waRules | terminalMinigame | false | terminal, terminal-sheet |
| waRules | pinkCorrode, pinkFuse, pinkVariable, pinkResist, pinkScream, pinkAlicorns | false | pink |

Panel `settings-hub.mjs` stosuje tę samą klasyfikację do odczytu i zapisu. Test uruchamiany przez `node tools/boot-check.mjs` porównuje rejestracje, wartości surowe i efektywne dla 25 kluczy w ośmiu konfiguracjach. Skan dosłownych kluczy w kodzie jest dodatkowym zabezpieczeniem. Nie wykrywa arbitralnie konstruowanych nazw.

## Funkcje poza listą kluczy

| Zakres | Kod i decyzja |
|---|---|
| Wygląd kart i obudowa | `skins`, `sheets`, `pipbuck-casing`, `breaktime-screen` używają waLooks. Zachować identyfikatory skórek i eksport parametrów do Hubu. |
| Terminal | Animacja i pamięć sygnatur ekranu pozostają przy wyglądzie. Awaria przy rozruchu zależy od waRules i ustawienia terminala. Ukrycie minigry zachowuje stan rozgrywki. Zwykła obsługa terminala jest wspólna. |
| Katalog i pojazdy | `catalog` filtruje wpisy hr, listę i kartę pojazdów także u MG. `protocol` kontroluje tworzenie pojazdów. Zachować istniejące dokumenty, modele i identyfikatory. |
| Broń | `attack` osobno sprawdza waRules przy nadaniu stanu Jolted. Nie usuwać danych Shock z broni. |
| Pink Cloud | `pink`, `pink-data`, `hazards` rozdzielają dostępne poziomy i dodatkowe efekty. Nie konwertować zapisanych stref przy zmianie opcji. Klasyfikacja źródłowa pozostaje otwarta. |
| Kreator i języki | `creator` ma pusty zbiór HOUSE_RACES. Podmieńcy są obecnie dostępni bez dodatku. Usunięto sprzeczną informację z opisu przełącznika. Decyzja o statusie materiałów roboczych wymaga odrębnej weryfikacji. |

## Dalsze wydzielanie

W systemie zostają wybór profilu, trwałe klucze, zgodność dokumentów, bezpieczne wartości domyślne i API odczytu. Przed przeniesieniem implementacji lub zasobów trzeba potwierdzić właściciela każdej funkcji, sprawdzić ścieżki ikon i szablonów, a na kopii świata uruchomić obie edycje z dodatkiem i bez niego. Nie wolno uzależnić ładowania istniejących Actor i Item od instalacji dodatku. Samo rozdzielenie odczytów nie kończy wydzielenia osobnego pakietu.
