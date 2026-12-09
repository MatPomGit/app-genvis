# Architektura Generative Vision Studio

**Status: PARTIAL_IMPLEMENTATION.** Prototyp kursora działa jako statyczny frontend natywnych modułów ES i Canvas 2D. Adapter MediaPipe Tasks Vision i kamery korzysta z zasobów lokalnych przypiętych hashami. CI E3 potwierdził inferencję na syntetycznej klatce; kamera fizyczna pozostaje niezweryfikowana. TypeScript/Vite nie są wymagane.

## Przepływ docelowy

```text
Kamera (getUserMedia) -> Worker Hand / Face / Pose -> automatyczna fuzja
                                              |
Kursor (fallback) ----------------------------+
                                              v
                         Interaction mapper -> Particle engine -> Canvas
                                              ^
                                  automatyczny efekt / parametry UI
```

Inferencja tylko dla nowej klatki wideo, monotoniczne znaczniki czasu, maksymalnie jedna inferencja na nową klatkę i 20 wysłanych zadań łącznie na sekundę. Minimalne odstępy poszczególnych modeli: Hand 50 ms, Face 100 ms, Pose 125 ms; kolejka round robin. Render w requestAnimationFrame z ograniczeniem dt, osobno od kadencji inferencji. Preferowany dedykowany classic Web Worker przetwarza jedną klatkę ImageBitmap w locie, odrzucając nadmiarowe; główny wątek wykorzystuje ostatnie aktualne wyniki. GPU jest testowane per model przy inicjalizacji i w razie błędu zastępowane CPU. Gdy worker jest niedostępny, istnieje synchroniczny fallback CPU z adaptacyjną kadencją. Awaria modelu GPU uruchamia jedno odtworzenie CPU; trzy kolejne błędy capture, timeout lub nieodzyskiwalny błąd workera kończą sesję. Bootstrap blob dziedziczy CSP dokumentu, a delta obserwacji ogranicza kopiowanie. Układ lustrzany mapowany jednokrotnie na obie osie Canvas. Próbki modelu wygasają po 350 ms, a nieaktualna klatka kamery po 250 ms. Automatyczna fuzja dobiera wagi do efektu i dostępnych punktów, ogranicza sumę wag do 4, usuwa redundantny punkt głowy z pozy; awaria modelu odłącza go bez zatrzymywania pozostałych. Po utracie wszystkich źródeł działa kursor albo autonomiczne pole. Jedna automatyczna próba uruchomienia kamery przy wejściu na widoczną stronę wymaga zgody przeglądarki; preferencja reduced motion lub jawny tryb kursora pomija autostart. Pauza, ręczne zatrzymanie i ukrycie karty zwalniają kamerę i workera. Ponowny start wymaga działania użytkownika. Warstwa diagnostyczna pokazuje landmarki i faktyczne źródła sił. Domyślna selekcja Auto wybiera cztery istniejące efekty w cyklu po 20 s czasu symulacji; ta sama decyzja trafia do fuzji i silnika. Pauza zatrzymuje zegar, reset rozpoczyna cykl od nowa. Ręczne nadpisanie dostępne w zwiniętych ustawieniach zaawansowanych; brak utrwalania wyboru.

## Moduły istniejące

| Plik | Odpowiedzialność |
| --- | --- |
| src/web/particles.mjs | Deterministyczna symulacja, cztery pola sił, ograniczenia dt i prędkości |
| src/web/main.mjs | Canvas 2D, kursor, klawiatura, dotyk, parametry, cykl animacji |
| src/web/index.html, style.css | Statyczny interfejs i lokalna polityka CSP |
| src/web/hands.mjs | Cykl życia kamery, wspólny loader, dwie dłonie, pinch |
| src/web/vision.mjs | Face, Pose, głowa, obie tęczówki, zgrubne centroidy maski; automatyczna fuzja |
| src/web/vision-client.mjs, vision-worker.js | Ograniczony transport bitmap, inferencja poza renderem, wybór GPU/CPU, lokalna granica sieciowa |
| src/web/diagnostics.mjs | Geometria i cache warstwy śledzenia |
| scripts/prepare_genvis.py | Build testowy zasobów i raport hashy |
| scripts/prepare_genvis_pages.py | Lokalny kandydat Pages, allowlista i weryfikacja integralności |

## Moduły planowane

| Ścieżka w src/web/ | Odpowiedzialność |
| --- | --- |
| gestures/ | Prędkość, wygładzanie, histereza po pomiarach |
| particles/ | Wspólny silnik, ograniczenia prędkości i dt, seed w testach |
| effects/ | Funkcje siły Attraction, Repulsion, Vortex, Flow |
| rendering/ | Canvas 2D, smugi, skalowanie DPR, adaptacyjna jakość |
| ui/ | Wybór efektów, suwaki, status, pełny ekran, reset |

Jedna implementacja fizyki obsługuje wszystkie efekty. Brak backendu, bazy danych, edytora węzłowego i frameworka UI w MVP. Worker i opcjonalny GPU delegate odpowiadają na zaobserwowane klatkowanie; pomiar sprzętowy pozostaje wymagany.

## Granice

Aplikacja posiada logikę renderowania i mapowania gestów. Współdzielone algorytmy i kontrakty pozostają w bibliotekach dziedzinowych. MediaPipe działa w przeglądarce; model i pakiet są przypięte hashami; prawa do redystrybucji wymagają weryfikacji. Python pozostaje narzędziem walidacji szablonu, nie runtime produktu. Żadne klatki ani landmarki nie powinny opuszczać urządzenia. Publikacja statycznego artefaktu wymaga odrębnej zgody i weryfikacji polityki Pages.

[Kontrakty](docs/contracts.md) · [Zależności](docs/dependencies.md) · [Prywatność](docs/privacy.md) · [ADR](docs/adr/README.md) · [Testy](docs/testing.md).

Stabilizacja E4: inicjalizacja modeli jest serializowana i kooperacyjnie anulowana; częściowo utworzone modele są zamykane. Bufory modalności są ponownie ważone i wygaszane również między inferencjami. Lokalna regulacja jakości ogranicza liczbę cząsteczek na podstawie średniego czasu klatki w oknach 1 s, z histerezą powrotu. Wartość suwaka to górny limit, nie gwarantowana liczba. Fuzja ma charakter artystyczny i sceniczny: przy wielu osobach źródła mogą pochodzić od różnych osób, bez asocjacji tożsamości.
