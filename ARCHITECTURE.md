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

Inferencja tylko dla nowej klatki wideo, monotoniczne znaczniki czasu, maksymalnie jedna inferencja na nową klatkę i 20 wysłanych zadań łącznie na sekundę. Minimalne odstępy poszczególnych modeli: Hand 50 ms, Face 100 ms, Pose 125 ms; kolejka round robin. Render w requestAnimationFrame z ograniczeniem dt, osobno od kadencji inferencji. Preferowany dedykowany classic Web Worker przetwarza jedną klatkę ImageBitmap w locie, odrzucając nadmiarowe; główny wątek wykorzystuje ostatnie aktualne wyniki. GPU jest testowane per model przy inicjalizacji i w razie błędu zastępowane CPU. Gdy worker jest niedostępny, istnieje synchroniczny fallback CPU z adaptacyjną kadencją. Awaria modelu GPU uruchamia jedno odtworzenie CPU; trzy kolejne błędy capture, timeout lub nieodzyskiwalny błąd workera kończą sesję. Bootstrap blob dziedziczy CSP dokumentu, a delta obserwacji ogranicza kopiowanie. Układ lustrzany mapowany jednokrotnie na obie osie Canvas. Próbki modelu wygasają po 350 ms, a nieaktualna klatka kamery po 250 ms. Automatyczna fuzja dobiera wagi do efektu i dostępnych punktów, ogranicza sumę wag do 4, usuwa redundantny punkt głowy z pozy; awaria modelu odłącza go bez zatrzymywania pozostałych. Po utracie wszystkich źródeł grafika przechodzi w neutralny spoczynek; kursor steruje grafiką przy wyłączonej kamerze. Jedna automatyczna próba uruchomienia kamery przy wejściu na widoczną stronę wymaga zgody przeglądarki; preferencja reduced motion lub jawny tryb kursora pomija autostart. Pauza, ręczne zatrzymanie i ukrycie karty zwalniają kamerę i workera. Ponowny start wymaga działania użytkownika. Warstwa diagnostyczna jest domyślnie ukryta; opcjonalnie pokazuje kontury i landmarki. Domyślne Przyciąganie używa wyłącznie centrów dłoni o wadze 1 jak kursor, bez zastępowania twarzą lub pozą. Opcjonalne Auto wybiera osiem efektów w cyklu po 20 s czasu symulacji; ta sama decyzja trafia do fuzji i silnika. Silnik miesza lokalne cele położenia przez 1,2 s również przy przerwaniu przejścia. Pauza zatrzymuje zegar, reset rozpoczyna cykl od nowa. Ręczne nadpisanie dostępne w zwiniętych ustawieniach zaawansowanych; brak utrwalania wyboru.

## Moduły istniejące

| Plik | Odpowiedzialność |
| --- | --- |
| src/web/particles.mjs | Osiem lokalnych efektów, interpolacja celów i wygładzanie; referencyjne pola sił do regresji |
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

0.2.0–0.3.0: SourceSmoother dopasowuje punkty przestrzennie w obrębie modalności, adaptuje stałą czasową do przesunięcia, wygładza wagę i natychmiast usuwa brakujące źródła. HandGestureTracker rozpoznaje pinch z progami 0,35/0,55 skali dłoni, bez identyfikacji użytkownika. Worker przekazuje geometrię opuszek; fuseSources wybiera palec wskazujący lub próbki dłoni dla nowych efektów. Limit sumy wag pozostaje 4. Bez nowych plików wykonawczych, zależności, zapisu danych i zmian kadencji inferencji.

E4 po E7: pojedyncze sample kamery na klatkę; dla każdego mieszanego pola odczyt bieżącej geometrii z cache, odrębne wygładzanie, ważenie całej siły. Filtry nieaktywnych pól są usuwane, reset kamery/rozmiaru zeruje wszystkie. Pinch resetuje się przy wygaśnięciu obserwacji i awarii detektora.

0.4.0–0.5.0: Particle Network korzysta z siatki komórek o boku 72 CSS px i ograniczonej próbki 32 poprzednich punktów na komórkę. Każdy punkt sprawdza do 32 kandydatów i tworzy do 3 krawędzi do wcześniejszych punktów; gęste komórki są próbkowane, nie jest to pełny graf. Renderer rysuje krawędzie jedną ścieżką z wagą przejścia efektu. AdaptiveQuality obniża liczbę cząsteczek, skalę bufora i limit krawędzi; przy odzyskaniu płynności zwiększa jakość z histerezą. Zmiana bufora nie skaluje współrzędnych CSS ani nie resetuje filtrów. PRESETS i PALETTES są niezmienne; brak trwałego magazynu.

0.5.1: stepTracked przypisuje cząsteczkom obserwacje według deterministycznych kwantyli wag, z lokalnymi przesunięciami zależnymi od efektu. Wygładzanie pozycji ma stałą 90 ms, duże przemieszczenie przestawia skupisko bez długiej smugi. Współrzędne są ograniczane do Canvas, bez zawijania i niezależnej siły tła. W 0.5.1 bez źródeł czas i pozycje zatrzymywano; 0.5.2 zachowuje grafikę. Referencyjne step/fieldForce zachowane dla wcześniejszych testów. UI pokazuje efekt i tryb sterowania; brak zmian inferencji.

0.5.2: kwantyle, promienie względne i sinus/cosinus fazy cząsteczki liczone przy zmianie liczności. Posortowane kwantyle pozwalają przejść po skumulowanych wagach w O(N+M) na efekt, bez wyszukiwania liniowego per cząsteczka. Rotacja i współczynniki per efekt; dwa bufory Float64 o stałej pojemności. Tryb neutralny bez landmarków relaksuje pozycje z tau=0,7 s; zegar działa dalej. UI nie kopiuje punktów do niewidocznych markerów. Porównanie numeryczne z 0.5.1 obejmuje ruch i przejścia.

0.5.3: pojedynczy aktywny efekt (także jedyny z dostępnymi źródłami w przejściu) integruje docelowe położenie bezpośrednio w posortowanym przebiegu. Bufory celów są czyszczone i odczytywane wyłącznie dla wielu aktywnych efektów. Przejście po źródłach aktualizuje współczynnik wagi przy zmianie źródła, nie na każdej cząsteczce. Wspólna funkcja integracji zachowuje ograniczenia i wygładzanie. Tryb neutralny bez zmian.

0.6.0: po nieudanej inicjalizacji workera preferującej GPU następuje jedna próba CPU worker; dopiero potem główny wątek. CPU otrzymuje bitmapę o dłuższym boku maks. 480 px, zachowując proporcje. Pose CPU pomija maskę; jawny tryb badawczy cpuSegmentation zachowuje test maski. Zajęty worker nie konsumuje znacznika nowej klatki. Ostatni dodatni wynik ma nieprzesuwalny TTL 350 ms, przy ujemnym wyniku tylko do 150 ms od ostatniego dodatniego. Rysowanie odrzuca długie krawędzie na podstawie mediany długości i limitu; szkielet pozy ograniczono do tułowia i kończyn. Profile efektów mieszają długość odcinka, szerokość i limit smugi. Grupowanie kolorów tylko przy zmianie liczności lub tablicy. Pomiar CPU Canvas i rdzenia osobno od kosztu modelu i transportu; nie jest to opóźnienie ruch–obraz. WebGL2 renderer odłożono do potwierdzenia wąskiego gardła; istniejący GPU delegate pozostaje aktywny.
