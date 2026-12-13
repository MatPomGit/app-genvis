# Interfejsy i kontrakty (projekt)

**Status: PARTIAL_IMPLEMENTATION.** HandSample pozostaje projektowany; wbudowane presety mają schemaVersion 1. Właścicielem kontraktu aplikacji jest app-genvis.

- HandSample: monotoniczny timestampMs (ms), handedness (etykieta modelu), 21 landmarków x/y/z (znormalizowane współrzędne MediaPipe), opcjonalna pewność. Współrzędne ekranowe powstają w osobnej transformacji; z nie jest odległością metryczną.
- InteractionSource: x/y w pikselach CSS, vx/vy w px/s, siła i promień, aktywność. E3: maksymalnie dwie dłonie; E6: do 18 źródeł geometrycznych; kursor to osobny tryb.
- ParticleSettings: effectId, liczba cząsteczek (integer), siła, promień, rozmiar, długość smugi, paleta; walidacja skończonych wartości i jawnych zakresów. Wbudowane presety mają schemaVersion 1; brak zapisu.
- Effect: funkcja pola sił dla pozycji cząsteczki, źródeł interakcji i czasu; bez I/O.
- ParticleEngine: aktualizacja ze skończonym dt, ograniczenie prędkości i kontrolowane odradzanie przy granicach.

Klatki i landmarki są przejściowe, bez zapisu i transmisji. Eksport danych pomiarowych nie należy do MVP. Szablonowy config/events.schema.json pozostaje kontraktem syntetycznego przykładu, nie kontraktem aplikacji. Testy: fixtures landmarków, zgodność mapowania lustrzanego, pinch, brak dłoni, deterministyczny seed, brak NaN/Infinity.

## Kontrakt prototypu E2

`ParticleEngine(width, height, count, seed)`, `step(dt, sources, effect, strength)`, `resize(width,height)`, `setCount(count)`, `reset(count)`. CSS px, px/s i sekundy; dt ograniczone do 0,05 s, prędkość do 420 px/s, liczba cząsteczek do 5000. Źródło: {x,y,active}. Efekty: attraction, repulsion, vortex, flow, gravity, light-painting, particle-hands, particle-network. Ziarno determinuje inicjalizację. Brak zapisu stanu i eksportu. Testy: tests/web/particles.test.mjs.

## Kontrakt E3

`handSources(landmarks, aspect)` mapuje maksymalnie dwie poprawne tablice 21 landmarków na znormalizowane źródła lustrzane. Centrum dłoni: średnia punktów 0,5,9,13,17. Pinch: odległość 4–8 dzielona przez 0–9, z korektą proporcji wideo; weight od 1 do 1,8. `CameraController.start/stop/sample(now,width,height)`: timestamp w ms, max 20 Hz, ostatnia próbka ważna 250 ms, wynik x/y w CSS px. Zatrzymanie zwalnia wszystkie tracks oraz detector.close; brak dłoni uruchamia istniejący fallback. Brak trwałych identyfikatorów dłoni i wygładzania w tej iteracji.

## Kontrakt E6

`faceSources(result)`: pozycja głowy z punktów 10/152/234/454; dwa niezależne środki tęczówek 468 i 473. Są to lustrzane współrzędne obrazu, nie pomiar gaze na ekranie. `poseSources(result)`: tułów, barki, łokcie, kolana i zapasowa głowa; visibility >= 0.5. `silhouetteSources(mask)`: do sześciu centroidów foreground z próbkowania maski 18 × 24, próg 0.65; bez utrwalania maski i bez pełnego odwzorowania sylwetki. `VisionTracker.detectSources(video,now,effect)`: maksymalnie jedno wywołanie modelu na klatkę, niezależne bufory punktów z TTL 350 ms, adaptacja wag do efektu i dostępnych detekcji, łączna waga <= 4. Wynik fuzji zawiera x, y, weight, active i wewnętrzny channel do wygładzania; rodzaj źródła nie wymaga wyboru w UI. Przyciąganie zwraca wyłącznie centra aktywnych dłoni, każde z wagą 1 (jak kursor); przy braku dłoni wynik jest pusty. Wszystkie trzy detektory ładowane podczas automatycznej lub ręcznej inicjalizacji kamery, z degradacją do dostępnych modeli; brak kalibracji gaze. 

## Automatyczny wybór efektu

`resolveEffect(selection, elapsedSeconds)`: osiem istniejących identyfikatorów wybierane cyklicznie co AUTO_EFFECT_SECONDS = 20 s symulacji dla selection=auto; jawny poprawny identyfikator pozostaje stały. Ujemny lub nieskończony czas jest traktowany jak zero. Ta sama wartość zasila fuzję i fizykę. Domyślnie selektor i suwaki są zwinięte; użytkownik może otworzyć ustawienia zaawansowane, wybrać efekt i wrócić do Auto. Zegar symulacji zatrzymuje się podczas pauzy; reset zeruje zegar.

Stabilizacja E4: `loadVisionTracker(cancelled, load)` zamyka częściowy zestaw po anulowaniu; `CameraController` serializuje inicjalizacje. `VisionTracker.sources(now,effect)` zwraca aktualne wagi i egzekwuje TTL także między inferencjami. `degraded` oznacza ograniczony zestaw modeli; GUI pokazuje stan każdej modalności. Fuzja obejmuje scenę, także wieloosobową, bez przypisywania punktów do tożsamości. `AdaptiveQuality` ogranicza liczbę cząsteczek względem wybranego maksimum; progi 22/19 ms i trzy szybkie okna przed zwiększeniem jakości są heurystykami, nie zwalidowanymi parametrami.

Optymalizacja E4: walidacja źródeł i współczynniki siły są przygotowane raz na krok; bufor siły jest współdzielony wewnątrz kroku. Dystans euklidesowy jest liczony przez sqrt(sumy kwadratów) dla skończonych kwadratów, z fallbackiem hypot przy przepełnieniu. Ogranicznik prędkości używa kwadratu normy. Wzory, liczba cząsteczek, modalności i wygląd pozostają bez zmian, z dopuszczalnymi różnicami zaokrągleń IEEE 754. Publiczne fieldForce nadal zwraca nową parę.

`guardVisionFetch(nativeFetch,base)` zwraca funkcję delegującą oryginalne argumenty i receiver, z wyjątkiem dokładnego HTTPS origin odml.pa.googleapis.com, który odrzuca Promise z TypeError przed delegacją. `loadVisionTasks` instaluje guard raz przed importem SDK w dedykowanej stronie. Guard jest obroną dodatkową, CSP pozostaje granicą sieciową; bez odczytu payloadów i bez modyfikacji vendor.

Diagnostyka: maksymalnie 2 × 21 dłoni, 478 twarzy, 33 pozy; wyłącznie znormalizowane lustrzane x/y z aktualnych wyników, visibility pozy >= 0.5, odrzucone punkty niepoprawne i poza kadrem. TTL 350 ms per model; przy ujemnej próbce 150 ms od ostatniej dodatniej; 250 ms bez inferencji w CameraController. UI pokazuje filtrowane kontury i tęczówki, bez celowników. Osobny przezroczysty canvas jest czyszczony, warstwa nie modyfikuje animacji. Brak danych przy stop/disable, brak obliczeń diagnostycznych po wyłączeniu.

Optymalizacja płynności: globalna kadencja synchronicznego fallbacku CPU 50–100 ms, dostosowana do kosztu ostatniego wywołania (3 × koszt; powolne odzyskiwanie częstotliwości). Round-robin, TTL i wszystkie modele zachowane; wolniejsza aktualizacja punktów przy obciążeniu. Overlay przerysowuje wyłącznie zmienione geometrie, markery lub rozmiar, bez smug. Canvas ograniczony do około 2 mln pikseli na warstwę; współrzędne CSS i fizyka zachowane. FPS w nagłówku to 1-sekundowa średnia rAF, nie FPS kamery.

`WorkerVisionTracker`: klasyczny worker, jedno zadanie (capture i inference) w locie; `ImageBitmap` przekazana transferem i zamknięta po przetworzeniu, bez kolejki klatek. `id` chroni przed spóźnionymi odpowiedziami, `epoch` przed powrotem wyłączonych landmarków, TTL zachowany w głównym wątku. GPU po próbnej inferencji, CPU per model przy błędzie inicjalizacji. Jednorazowe odtworzenie zestawu CPU po awarii modelu GPU w runtime, z wyczyszczeniem cache. Brak gotowości workera po 15 s uruchamia fallback; timeout zadania 3 s (15 s podczas odzyskiwania) albo trzy kolejne błędy capture zatrzymują kamerę. Delta per model zachowuje referencje niezmienionych danych; epoch synchronizuje diagnostykę. Wskaźnik backendu nie mierzy akceleracji. Domyślna jedna próba autostartu przy widocznej stronie, chyba że camera=off lub reduced motion; natywna zgoda obowiązuje, odmowa/stop bez automatycznych ponowień.

0.2.0–0.3.0: SourceSmoother.update(sources,dt,span) dopasowuje najbliższy punkt kanału, wygładza współrzędne i wagi; brakujące punkty są usuwane, reset() usuwa stan. HandGestureTracker.update(landmarks,aspect) zwraca pinchRatio, pinched, tips; histereza 0,35/0,55. ParticleEngine.effectWeight(id) zwraca bieżącą wagę pola; wagi interpolują się przez 1,2 s i sumują do 1. Pierwszy krok wybiera efekt bez przejścia.

E4 po E7: step(dt,sources,effect,strength) przyjmuje dotychczasową tablicę lub funkcję mode => aktualne źródła, wywoływaną raz na aktywne pole. cachedSources(now,width,height,effect) odczytuje świeży cache bez inferencji. Stan pinch wygasa po 250 ms w prostym kontrolerze i 350 ms w VisionTracker.

0.5.0: networkLinks(particles,radius=72,maxLinks=3) zwraca {links,checks}; links to pary indeksów j<i w odległości <= radius, do 3 na nowy punkt, checks <= 32*N. PRESETS: pięć niezmiennych konfiguracji schemaVersion 1, PALETTES: sześć niezmiennych tablic 8 kolorów. AdaptiveQuality.scale = 1/.85/.7/.55, linkLimit = 3/2/1/1; progi i histereza pozostają 22/19 ms i trzy szybkie okna. Brak zapisu presetów.

0.5.1: stepTracked(dt,sources,effect,strength) przyjmuje tablicę lub callback per efekt. Używa aktualnych obserwacji jako lokalnych celów; p.x/y ograniczone do obszaru Canvas; bez źródła tracking=false, neutralna grafika i zegar pozostają aktywne. Przy ponownym wejściu lub dużej zmianie celu pozycja i poprzednia pozycja są wyrównane. clearTracking() unieważnia przypisanie. Benchmark mierzy stepTracked; step pozostaje referencją historyczną.

0.5.2/0.5.3: kwantyle i wagi dają przydział O(N+M) na efekt. Jeden aktywny efekt integruje cele bez buforów; wiele korzysta z akumulacji. stepIdle bez danych detekcji.
