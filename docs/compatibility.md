# Macierz zgodności

| Środowisko | Dowód | Status |
| --- | --- | --- |
| Chromium headless, Ubuntu 24.04 | CI 48418719217, syntetyczny MediaStream, 65 s | EXPERIMENTAL |
| Node, Ubuntu 24.04 | CI 48418719217, testy rdzenia | EXPERIMENTAL |
| Firefox / Safari / mobilne | brak pomiaru | NOT_RUN |
| Kamera fizyczna, dowolny OS | brak pomiaru | NOT_RUN |
| Publiczny HTTPS Pages | brak wdrożenia | NOT_RUN |

Przebieg 48418719217 potwierdza HEAD 79065f3befdccb28b1a484d5cdf8c11d0d1977cf, nie nowy launcher ani fizyczny sprzęt. Lokalny launcher wymaga Python 3.11+ (hashlib.file_digest), Node/npm dla modeli i przeglądarki; nie wymaga płatnej usługi.
