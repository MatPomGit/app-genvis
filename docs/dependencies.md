# Zależności i łańcuch dostaw

**Status: E3 VERSION_PINNED / HASH_AND_LICENSE_REVIEW_PENDING.** config/mediapipe-assets.json przypina wersję 1.3.0 i wersjonowany adres modelu float16/1. Hash modelu jest kandydatem z niezależnego raportu https://github.com/vercel-labs/vgpu/blob/canary/apps/docs/public/models/mediapipe-hands/provenance.md; po pobraniu jest weryfikowany. Skrypt npm pack --ignore-scripts sprawdza tożsamość i integralność tarball względem deklaracji npm, odrzuca nowe zależności runtime i kopiuje wymagane zasoby. Raport SHA-256/SHA-512 jest generowany lokalnie; niezależnie zatwierdzony hash pakietu i licencje pozostają warunkiem wydania. Nie ma bundlera ani instalacji npm w katalogu źródłowym; manifest assetów zastępuje na tym etapie lockfile pakietu. Brak zgody na dystrybucję.

| Komponent | Zakres |
| --- | --- |
| @mediapipe/tasks-vision | Hand Landmarker, VIDEO, maksymalnie dwie dłonie |
| Model hand_landmarker i WASM | Zgodne z przypiętą wersją; weryfikacja licencji, źródła i SHA-256 |
| TypeScript/Vite | Frontend i statyczny build |
| Vitest/Playwright | Testy jednostkowe i przeglądarkowe |

Źródło API: https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js

## Audyt API 2026-12-09

Dokumentacja Google potwierdza HandLandmarker.createFromOptions, detectForVideo(videoFrame, timestamp) oraz opcję numHands. Oficjalny pakiet npm ma stabilny tag 1.3.0 (odczyt 2026-12-09); kandydat do izolowanego testu, nie zatwierdzony pin. Nie wybierać nightly. Sprawdzić typy dokładnej wersji, komplet WASM, model oraz npm lockfile przed integracją. API źródłowe: https://developers.google.com/edge/api/mediapipe/js/tasks-vision.handlandmarker

Ważne: informacja o prywatności pakietu npm deklaruje przesyłanie metryk wydajności i użycia do Google, mimo lokalnego przetwarzania wejścia. Źródło: https://www.npmjs.com/package/@mediapipe/tasks-vision?activeTab=versions (Privacy Notice, 2026-06-05). Sam lokalny model nie zapewnia braku telemetrii. Test sieci w izolowanej przeglądarce i blokada zewnętrznych połączeń (CSP connect-src 'self', weryfikacja pozostałych dyrektyw) są bramką; jeżeli nie można spełnić wymagania, integracja lub publikacja pozostaje HOLD. Nie zakładać zgodności licencyjnej samych wag na podstawie licencji kodu.

## Biblioteki MatPomGit

| Repozytorium | Planowany zakres | Stan |
| --- | --- | --- |
| lib-vis | Kontrakt obrazu i adaptery analizy | Python; częściowa implementacja |
| lib-track | Punkty, trajektorie i identyfikacja dłoni | Python; model obserwacji, tracking planowany |
| lib-signals | Wygładzanie współrzędnych | Python; eksperymentalny rdzeń i filtry |
| lib-geo | Geometria i transformacje | Scaffold |

Audyt pełnych drzew main z 2026-12-09 (SHA drzew Git): lib-vis `0504dcc6f2cf7c7123442c03d08f5a74dc1aedf9`, lib-track `b3c1d8c080d6621f3d44e7abd8368fda64afcb32`, lib-signals `80f1c58b970c0fb85438b1792d6a97949f64a2c4`, lib-geo `b80a6d1fae97fa9f8bb74e2a71490d1d80d1bc40`. W żadnym z tych drzew nie znaleziono plików TS/TSX, package.json, package-lock.json, WASM ani Cargo.toml. Nie są gotowymi zależnościami npm. Brak pinów wykonawczych LIB jest jawny; przyszła integracja wymaga oddzielnej zmiany upstream.

Bezpośredni import Python w przeglądarce jest poza zakresem. Sprawdź wspólne kontrakty oraz istniejące web API; jeśli potrzebny jest moduł TypeScript/WASM, jego właścicielem będzie właściwe lib-* po osobnym zadaniu i testach zgodności. Nie kopiować implementacji. MVP korzysta z MediaPipe i minimalnego mapowania aplikacyjnego; brak dostępnych bibliotek web nie blokuje trybu kursora. Nie deklarować integracji jako wykonanej przed testem.

Przed dystrybucją sprawdzić licencje kodu, modelu, WASM i zasobów oraz kompletność NOTICE. Bez płatnych usług, CDN w runtime ani telemetrii.
