# Generative Vision Studio

**app-genvis | 0.6.0 (kandydat) | PROTOTYP / WALIDACJA TECHNICZNA.** Autor: Mateusz Pomianek.

Interaktywna grafika generatywna sterowana automatyczną analizą ruchu człowieka przed kamerą internetową. Aplikacja jest przeznaczona do kreatywnych instalacji, demonstracji i zabawy z grafiką cząsteczkową. Docelowo działa bez instalacji w przeglądarce, na statycznej stronie HTTPS.

## Funkcje prototypu

- Domyślne Particle Attraction sterowane wyłącznie dłońmi; opcjonalny cykl ośmiu efektów zmienia efekt co 20 sekund symulacji.
- W innych, ręcznie wybranych efektach możliwe jest automatyczne łączenie dłoni, pozy, sylwetki, głowy i tęczówek. Tryb kursora działa także bez kamery.
- Regulacja liczby cząsteczek, siły, smug, rozmiaru i kolorów; pauza, reset, pełny ekran.
- Automatyczne uruchomienie kamery przy otwarciu widocznej strony, za zgodą przeglądarki; ręczne zatrzymanie i ponowne włączenie. Przetwarzanie lokalne, bez przesyłania klatek i landmarków.

## Prototyp E6

W `src/web/` znajduje się pierwszy frontend: osiem efektów, sterowanie kursorem/dotykiem i strzałkami, regulacja parametrów, pauza, reset, pełny ekran. Adapter MediaPipe łączy Hand, Face i Pose Landmarker Lite. Interfejs pokazuje animację oraz podstawowe sterowanie kamerą, pauzą, resetem i pełnym ekranem. Ręczny wybór efektu, suwaki, paleta i podgląd kamery znajdują się w domyślnie zwiniętych ustawieniach zaawansowanych. Wybór Automatyczny przywraca cykl; brak wyboru źródeł. Pozycja tęczówek jest współrzędną obrazu, nie skalibrowanym punktem spojrzenia na ekran. Tryb kamery wymaga lokalnych zasobów modelu i WASM. Uruchom aplikację lokalnie jednym poleceniem:

```bash
./run.sh
```

Przy pierwszym uruchomieniu pobierane są przypięte zasoby kamery; przeglądarka otwiera adres loopback automatycznie. Kolejny start wykorzystuje zweryfikowany cache. `./run.sh --cursor-only` działa bez pobierania modeli, `./run.sh --no-browser` wypisuje adres. Zatrzymanie: Ctrl+C. Prototyp korzysta z natywnych modułów ES i nie wymaga npm ani bundlera. Python jest jedynie opcjonalnym lokalnym serwerem statycznym. GitHub Pages nie jest jeszcze wdrożone.

### Kamera (lokalny build testowy)

Wymagania: Python 3.11+, Node/npm, dostęp do rejestru npm i modelu Google podczas przygotowania. W izolowanym środowisku:

```bash
python scripts/prepare_genvis.py
python scripts/prepare_genvis_pages.py
python -m http.server 8000 --bind 127.0.0.1 --directory build/genvis-pages
```

Otwórz http://127.0.0.1:8000 i udziel zgody przeglądarki na kamerę, jeśli pojawi się pytanie. Zasoby są serwowane lokalnie; nie ma fallbacku do CDN. Skrypty przygotowują lokalny, kontrolowany kandydat GitHub Pages w build/genvis-pages; nie publikują ani nie przesyłają artefaktu. Zobacz [procedurę Pages GenVis](docs/genvis-pages.md). Model i pakiet mają przypięte sumy kontrolne. CI E3–E5 potwierdził inferencję modelu dłoni na syntetycznej klatce; CI E6 potwierdził inferencję wszystkich trzech modeli na pustych klatkach (https://github.com/MatPomGit/app-genvis/actions/runs/48403093395). Zakres licencji obecnych pinów dla prototypu oceniono w docs/dependencies.md. Fizyczna kamera i pełna walidacja wydajności pozostają do weryfikacji. Pauza, ukrycie karty i zamknięcie strony zatrzymują kamerę.

[Roadmapa](ROADMAP.md) · [Architektura](ARCHITECTURE.md) · [Kontrakty](docs/contracts.md) · [Zależności](docs/dependencies.md) · [Runbook](docs/runbook.md) · [Zadanie MVP](https://github.com/MatPomGit/app-genvis/issues/1).

## Walidacja szkieletu

W izolowanym środowisku Python 3.11+:

```bash
python -m pip install -r requirements-ci.txt
python scripts/validate_repository.py --phase scaffold
python scripts/validate_documentation.py
python scripts/validate_pages.py
python -m unittest discover -s tests -v
python scripts/roadmap_progress.py
```

Referencyjne CLI z szablonu służy wyłącznie do testów syntetycznych. Nie jest aplikacją GenVis. Zobacz [testy](docs/testing.md), [prywatność](docs/privacy.md), [wydania](docs/releases.md) i [politykę Pages](docs/pages.md).

Po włączeniu kamery warstwa Śledzenie pozostaje ukryta. Po ręcznym włączeniu pokazuje: turkusowy szkielet dłoni, żółte kontury twarzy i tęczówki, fioletowy szkielet ciała. Status pokazuje aktualny efekt oraz źródło sterowania. Przycisk Śledzenie przełącza warstwę niezależnie od źródeł sterowania. W Przyciąganiu każda dłoń działa jak kursor (waga 1); bez dłoni pozostaje neutralna animacja. Pozycja tęczówek nie jest skalibrowanym gaze.

Inferencja jest przeniesiona do dedykowanego Web Worker. GPU jest wybierane automatycznie po próbnej inferencji, z fallbackiem CPU dla modeli i jedną próbą odzyskania CPU po awarii GPU podczas pracy; przy niedostępności workera działa ograniczony tryb CPU na głównym wątku. Nagłówek pokazuje wersję, efekt, FPS, liczbę cząsteczek, backend i koszt inferencji. Szczegóły renderu są w podpowiedzi wskaźnika FPS. Zatrzymanie lub odmowa nie uruchamia kolejnej automatycznej próby.

Zakres 0.2.0–0.3.0: adaptacyjne wygładzanie punktów siły i wag, pinch z histerezą, przejścia sił przez 1,2 s z aktualnymi źródłami każdego pola; pinch wygasa z obserwacją. Gravity dodaje pole opadania i lokalną grawitację; Light Painting korzysta z palca wskazującego, pinch wzmacnia oddziaływanie i smugi są dłuższe; Particle Hands przyciąga do najbliższego punktu dłoni (nadgarstek, opuszki, środek). Przy braku dłoni automatycznie korzysta z pozostałych modalności lub kursora. Parametry mają charakter artystyczny. Zakres 0.3.0 scalono; CI main 48592966635 PASS. Fizyczna kamera pozostaje do weryfikacji.

0.4.0–0.5.0: Particle Network łączy pobliskie cząsteczki w promieniu 72 px, reaguje na dotychczasowe źródła i uczestniczy w cyklu Auto. W zwiniętym panelu dostępne są presety Balanced, Calm, Energy, Network i Light oraz sześć palet (Aurora, Ember, Ocean, Neon, Monochrome, Solar). Ręczna zmiana oznacza własne ustawienia. Presety są wbudowane, bez zapisu. Adaptacyjna jakość reguluje liczbę cząsteczek, skalę Canvas (55–100% limitu bazowego) i limit krawędzi. Benchmark rdzenia raportuje czasy dla ośmiu trybów i 1400/5000 cząsteczek; CI 0.5.0 na main (48603297598) zakończyło się pomyślnie.

0.5.1: wszystkie osiem efektów tworzy lokalne skupiska wokół aktualnych obserwacji dłoni, twarzy i ciała. Przemieszczenie obserwacji przesuwa skupisko; przy utracie detekcji grafika przechodzi płynnie do neutralnego spoczynku. Po wyłączeniu kamery grafika podąża za kursorem. Dotychczasowy rdzeń globalnych pól pozostaje wyłącznie referencją testów. Podgląd 0.5.0 opublikowano w CI 48611782023; 0.5.1 scalono i CI main 48616233442 PASS; publiczna wersja pozostaje 0.5.0 do kolejnego wdrożenia.

0.5.2: grafika pozostaje widoczna od startu i po utracie detekcji. Neutralne skupisko powoli obraca się i oddycha; podczas detekcji zachowana jest geometria 0.5.1. Przydział wag przez monotoniczne przejście O(N+M), prekomputacja geometrii oraz bufory wielokrotnego użytku. CI main 48630079979: 5000 cząsteczek średnio -20,5%, 1400 +85,8% względem 0.5.1 (końcowy benchmark).

0.5.3: przy jednym aktywnym efekcie obliczenia celu i aktualizacja położenia odbywają się w jednym przebiegu, bez zerowania buforów. Przy przejściach zachowane jest mieszanie. Benchmark 32 scenariuszy (200/850/1400/5000 cząsteczek, osiem efektów), 180 klatek rozgrzewki i 60 sparowanych bloków po cztery klatki na implementację. CI main 48651667140: dla 1400 cząsteczek koszt rdzenia spadł o 41,1%, dla 5000 o 33,5%, dla 200 wzrósł o 27,1% względem 0.5.1 (końcowy benchmark).

0.6.0: CPU worker jest ponawiany przed trybem synchronicznym, wejście CPU ma dłuższy bok do 480 px; CPU domyślnie używa pozy bez kosztownej maski. Krótkie przerwy detekcji do 150 ms od ostatniego dodatniego wyniku są jawnie oznaczone. Kontury są filtrowane, smugi ograniczone, a osiem efektów ma odrębne profile rysowania. Grafika spoczynkowa pozostaje aktywna. Wymaga nowego CI i publikacji.
