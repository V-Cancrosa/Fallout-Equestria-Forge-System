# Polityka zasad: Core, Legacy, Wanderer's Almanac

## Hierarchia
1. Kompletnie opisana reguła właściwej edycji podręcznika (dla 1.23: Core I i Core II w zakresie gotowych reguł).
2. Inne autoryzowane materiały, tylko w zakresie wyraźnie potwierdzonym dla danej edycji. Niedokończona księga lub szkic nie staje się automatycznie częścią Core.
3. Legacy 1.22 jest samodzielnym profilem i materiałem porównawczym. Nie zastępuje nieopisanej reguły 1.23 bez potwierdzenia, że nadal obowiązuje.
4. Wanderer's Almanac zawiera wszystko, co autorskie, Homebrew, House Rules i adaptacje spoza oficjalnego systemu. Narzędzia techniczne nie są same w sobie nową regułą, o ile nie zmieniają mechaniki.

Kod, README, testy, adaptacja innego systemu i odpowiedź AI nie są nadrzędnym źródłem zasad. W razie konfliktu źródeł lub niejasności oznacz problem i zwróć się do właściciela po decyzję. Decyzja stołu nie staje się oficjalną regułą.

## Klasyfikacja i implementacja
| Klasa | Postępowanie |
|---|---|
| Oficjalna, kompletna | Profil właściwej edycji, test mechaniki, bez zależności od Almanachu |
| Oficjalna, niedokończona | BRAK/MISSING, bez wymyślonych wartości; ewentualny jawny placeholder bez automatyzacji |
| Niejasna | Otwarta kwestia, bez niejawnego rozstrzygnięcia i bez oznaczenia zgodności |
| Homebrew/HR | Opcjonalne waRules, jasna etykieta źródła; bez wpływu na Core, gdy wyłączone |
| Wygląd | waLooks zgodnie z istniejącą bramką; nie wpływa na mechanikę |
| Narzędzie techniczne | Może być wspólne, jeśli nie zmienia reguł ani nie ujawnia danych |

Nie zmieniaj zachowania istniejącego Legacy w imię migracji. Jeśli oficjalna reguła pokrywa się z Homebrew, można wykorzystać kod, ale trzeba oddzielić jej podstawę od opcjonalnych różnic i zabezpieczyć stare ustawienia/dane. Pink Cloud jest przykładem do audytu, nie rozstrzygniętym przypadkiem.

## Źródła i poufność
Niepubliczne wersje podręczników i materiały testowe pozostają w uprawnionym środowisku. Nie publikuj ich, tabel, ekstraktów, skanów, nieautoryzowanych tłumaczeń, prywatnych odnośników, sekretów ani szczegółów objętych embargiem. Zgoda na dostęp nie oznacza zgody na publikację. Przed publicznym PR z mechaniką opartą na niewydanych materiałach sprawdź zakres zgody autorów/właściciela; jeśli niejasny, wstrzymaj publikację. Dokumentacja publiczna powinna zawierać tylko dopuszczone streszczenia i metadane; szczegółową macierz źródeł utrzymuj prywatnie.

## Testy i interfejs
Używaj istniejących funkcji profilu i bramek z module/edition.mjs oraz module/almanac.mjs. Testuj zarówno 1.22, 1.23, jak i waRules/waLooks w stanach istotnych dla zmiany. Sprawdź, czy gracz widzi status brakującej mechaniki i pochodzenie opcjonalnych reguł. Zachowaj lokalizację PL/EN i nie myl jej z językami postaci. Każde odstępstwo od Core musi być jawne.
