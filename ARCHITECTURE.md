# Architektura Generative Vision Studio

**Status: PARTIAL_IMPLEMENTATION.** Prototyp kursora działa jako statyczny frontend natywnych modułów ES i Canvas 2D. Adapter MediaPipe Tasks Vision i kamery korzysta z zasobów lokalnych przypiętych hashami. CI E3 potwierdził inferencję na syntetycznej klatce; kamera fizyczna pozostaje niezweryfikowana. TypeScript/Vite nie są wymagane.

## Przepływ docelowy

```text
Kamera (getUserMedia) -> Hand Landmarker -> normalizacja i filtracja
                                              |
Kursor (fallback) ----------------------------+
                                              v
                         Interaction mapper -> Particle engine -> Canvas
                                              ^
                                  efekt i parametry UI
```

Inferencja tylko dla nowej klatki wideo, monotoniczne znaczniki czasu, maksymalnie 20 Hz. Render w requestAnimationFrame z ograniczeniem dt, osobno od kadencji inferencji. Synchronous detectForVideo może blokować główny wątek: pomiary poprzedzą decyzję o Workerze. Układ lustrzany mapowany jednokrotnie na obie osie Canvas. Utrata dłoni lub próbka starsza niż 250 ms przywraca kursor albo autonomiczne pole. Pauza zatrzymuje kamerę; ponowne włączenie kamery wymaga działania użytkownika. Podgląd lustrzany bez markerów.

## Moduły istniejące

| Plik | Odpowiedzialność |
| --- | --- |
| src/web/particles.mjs | Deterministyczna symulacja, cztery pola sił, ograniczenia dt i prędkości |
| src/web/main.mjs | Canvas 2D, kursor, klawiatura, dotyk, parametry, cykl animacji |
| src/web/index.html, style.css | Statyczny interfejs i lokalna polityka CSP |
| src/web/hands.mjs | Cykl życia kamery, lokalny model, dwie dłonie, pinch |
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

Jedna implementacja fizyki obsługuje wszystkie efekty. Brak backendu, bazy danych, edytora węzłowego i frameworka UI w MVP. WebGL oraz Worker wyłącznie na podstawie profilowania.

## Granice

Aplikacja posiada logikę renderowania i mapowania gestów. Współdzielone algorytmy i kontrakty pozostają w bibliotekach dziedzinowych. MediaPipe działa w przeglądarce; model i pakiet są przypięte hashami; prawa do redystrybucji wymagają weryfikacji. Python pozostaje narzędziem walidacji szablonu, nie runtime produktu. Żadne klatki ani landmarki nie powinny opuszczać urządzenia. Publikacja statycznego artefaktu wymaga odrębnej zgody i weryfikacji polityki Pages.

[Kontrakty](docs/contracts.md) · [Zależności](docs/dependencies.md) · [Prywatność](docs/privacy.md) · [ADR](docs/adr/README.md) · [Testy](docs/testing.md).
