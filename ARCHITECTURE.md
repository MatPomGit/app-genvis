# Architektura Generative Vision Studio

**Status: PARTIAL_IMPLEMENTATION.** Prototyp kursora działa jako statyczny frontend natywnych modułów ES i Canvas 2D. MediaPipe Tasks Vision, kamera i ewentualny TypeScript/Vite są planowane.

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

Inferencja tylko dla nowej klatki wideo, monotoniczne znaczniki czasu, docelowo 15–30 Hz. Render w requestAnimationFrame z ograniczeniem dt, osobno od kadencji inferencji. Synchronous detectForVideo może blokować główny wątek: pomiary poprzedzą decyzję o Workerze. Układ lustrzany mapowany jednokrotnie, z uwzględnieniem proporcji i cropu. Utrata dłoni wygasza siłę i wraca do autonomicznego pola.

## Moduły istniejące

| Plik | Odpowiedzialność |
| --- | --- |
| src/web/particles.mjs | Deterministyczna symulacja, cztery pola sił, ograniczenia dt i prędkości |
| src/web/main.mjs | Canvas 2D, kursor, klawiatura, dotyk, parametry, cykl animacji |
| src/web/index.html, style.css | Statyczny interfejs i lokalna polityka CSP |

## Moduły planowane

| Ścieżka w src/web/ | Odpowiedzialność |
| --- | --- |
| camera/ | Zgoda, cykl życia MediaStream, zatrzymanie tracks |
| tracking/ | Adapter MediaPipe, najnowsza próbka, jakość |
| gestures/ | Centrum dłoni, pinch, prędkość, wygładzanie, histereza |
| particles/ | Wspólny silnik, ograniczenia prędkości i dt, seed w testach |
| effects/ | Funkcje siły Attraction, Repulsion, Vortex, Flow |
| rendering/ | Canvas 2D, smugi, skalowanie DPR, adaptacyjna jakość |
| ui/ | Wybór efektów, suwaki, status, pełny ekran, reset |

Jedna implementacja fizyki obsługuje wszystkie efekty. Brak backendu, bazy danych, edytora węzłowego i frameworka UI w MVP. WebGL oraz Worker wyłącznie na podstawie profilowania.

## Granice

Aplikacja posiada logikę renderowania i mapowania gestów. Współdzielone algorytmy i kontrakty pozostają w bibliotekach dziedzinowych. MediaPipe działa w przeglądarce; model i WASM wymagają ustalenia pinów oraz praw do redystrybucji. Python pozostaje narzędziem walidacji szablonu, nie runtime produktu. Żadne klatki ani landmarki nie powinny opuszczać urządzenia. Publikacja statycznego artefaktu wymaga odrębnej zgody i weryfikacji polityki Pages.

[Kontrakty](docs/contracts.md) · [Zależności](docs/dependencies.md) · [Prywatność](docs/privacy.md) · [ADR](docs/adr/README.md) · [Testy](docs/testing.md).
