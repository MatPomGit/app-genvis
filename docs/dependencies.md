# Zależności i łańcuch dostaw

**Status: PINNED / RESEARCH_PREVIEW_LICENSE_REVIEWED (2026-12-10).** config/mediapipe-assets.json przypina wersję 1.3.0 i wersjonowany adres modelu float16/1. Hash modelu jest kandydatem z niezależnego raportu https://github.com/vercel-labs/vgpu/blob/canary/apps/docs/public/models/mediapipe-hands/provenance.md; po pobraniu jest weryfikowany. Skrypt npm pack --ignore-scripts sprawdza tożsamość i integralność tarball względem deklaracji npm, odrzuca nowe zależności runtime i kopiuje wymagane zasoby. CI E3 na SHA 03f31cbd222e7f2feaebd66068207466cd0ee8ba pobrał model i pakiet, zweryfikował hash modelu i podał integralność tarball. E4 przypina oba hashe w manifeście i odrzuca brak zgodnego pinu pakietu. Niezależny przegląd pochodzenia i licencji pozostaje warunkiem wydania. Dowód E3: https://github.com/MatPomGit/app-genvis/actions/runs/48398859870. Nie ma bundlera ani instalacji npm w katalogu źródłowym; manifest assetów zastępuje na tym etapie lockfile pakietu. Stan historyczny: przed audytem poniżej dystrybucja była wstrzymana.

| Komponent | Zakres |
| --- | --- |
| @mediapipe/tasks-vision | Hand Landmarker, VIDEO, maksymalnie dwie dłonie |
| Model hand_landmarker i WASM | Zgodne z przypiętą wersją; weryfikacja licencji, źródła i SHA-256 |
| Natywne moduły ES, HTML, CSS, Canvas 2D | Frontend bez bundlera |
| Node test, Chromium, Python unittest | Testy jednostkowe i przeglądarkowe |

Źródło API: https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js

## Audyt API 2026-12-09

Dokumentacja Google potwierdza HandLandmarker.createFromOptions, detectForVideo(videoFrame, timestamp) oraz opcję numHands. Oficjalny pakiet npm ma stabilny tag 1.3.0 (odczyt 2026-12-09); wersja użyta w CI E3; integralność pakietu i modelu przypięta w manifeście E4. Bez wersji nightly. API źródłowe: https://developers.google.com/edge/api/mediapipe/js/tasks-vision.handlandmarker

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

E5 przypina dodatkowo SHA-256 każdego pliku vendor/ używanego w lokalnym kandydacie Pages (config/genvis-pages-policy.json), na podstawie logu CI E4 https://github.com/MatPomGit/app-genvis/actions/runs/48400035652. Jest to kontrola integralności, nie potwierdzenie praw do publikacji.

E6: dodatkowe modele Face Landmarker float16/1 i Pose Landmarker Lite float16/1 z oficjalnych wersjonowanych URL w config/mediapipe-assets.json; kandydackie SHA-256 z raportów https://huggingface.co/ipsilondev/mediapipe-face-landmarker i https://huggingface.co/ipsilondev/mediapipe-pose-landmarker. Pobranie w CI musi potwierdzić dokładne hashe. Dokumentacja API: https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker?tab=Web oraz https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web. Pose Lite udostępnia maskę sylwetki; osobny Image Segmenter nie jest potrzebny w tym zakresie. W tamtym etapie licencje modeli pozostawały otwarte.

CI 48407621676 (HEAD 02144d80ff91f179093411a4ddcc79ec25cd7c3f) potwierdził hashe wszystkich trzech modeli i lokalną inferencję na pustym Canvas. Test spójności pinów modelu i allowlisty Pages dodano w stabilizacji E4; wynik wymaga nowego CI. Stan przed ponownym audytem 2026-12-10.

E5.0 CI 48409190254 potwierdził test zgodności pinów. Audyt E6: publiczne pytanie dotyczące zakresu licencji konkretnego pakietu Face Landmarker, identycznego SHA-256, pozostawało bez odpowiedzi w źródle https://discuss.ai.google.dev/t/mediapipe-face-landmarker-license-coverage-and-third-party-hosting-clarification/197824 (odczyt 2026-12-09). Wpis forum nie jest licencją ani opinią prawną; potrzebne autorytatywne warunki dla wszystkich modeli, runtime i NOTICE. Wówczas utrzymano distribution_approved=false.

## Audyt dystrybucji 2026-12-09

Stan 2026-12-09: upstream Apache-2.0, odpowiedź współpracownika https://github.com/google-ai-edge/mediapipe/issues/6355 obejmuje kod i modele z wyjątkiem osobno oznaczonych. https://github.com/google-ai-edge/mediapipe/issues/6306 dotyczy SDK i Pose Full. Wątek Face nadal nie wyjaśnia wszystkich składników. Flaga była false.

E4 telemetrii: współpracownik MediaPipe w #6306 (2026-06-10) potwierdził możliwość blokowania żądań bez utraty normalnej funkcjonalności SDK oraz brak planu opt-out. Zgłoszenie https://github.com/google-ai-edge/mediapipe/issues/6407 pozostaje otwarte (odczyt 2026-12-09); komentarz społeczności https://github.com/google-ai-edge/mediapipe/issues/6407#issuecomment-7469185307 opisuje w 1.3.0 globalny fetch, próbę co 60 s i przy close. To dowód społeczności, nie oficjalny kontrakt API. Nie znaleziono potwierdzonego wspieranego przełącznika. Wprowadzono guard dokładnego origin przed importem, bez patchowania minifikowanego bundle, zmian pinów lub wyłączania CSP; regresja sprawdza realne zachowanie przypiętej wersji.

## Rozstrzygnięcie dla publicznego prototypu 2026-12-10

Nowy dowód: rekordy LiteRT Community opublikowane przez schmidt-sebastian zawierają licencję Apache-2.0 i pełne SHA-256 zgodne z pinami GenVis dla wszystkich trzech pakietów:
- https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full/blob/main/hand_landmarker.task (fbc2a300…)
- https://huggingface.co/litert-community/MediaPipe-FaceLandmarker/blob/main/face_landmarker.task (64184e22…)
- https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite (59929e1d…)
Razem z deklaracją współpracownika w #6355 stanowi to podstawę licencyjną dokładnych modeli, a nie tylko kodu. SDK 1.3.0: https://github.com/google-ai-edge/mediapipe/blob/v1.3.0/mediapipe/tasks/web/package.json deklaruje Apache-2.0. Build zachowuje oryginalne vendor/LICENSE i vendor/NOTICE, przypięte hashami, oraz dodatkowe informacje i odnośniki źródłowe w głównym NOTICE. Sprawdza deklarację license pakietu.
Ocena techniczna zakresu prototypu: distribution_approved=true dla istniejących, niezmienionych pinów, na podstawie publicznych deklaracji dostawcy i zachowania jego informacji licencyjnych. Nie jest to opinia prawna ani pełna atestacja łańcucha kompilacji. Treść tarball NOTICE nie była dostępna do bezpośredniego odczytu w tym audycie; jego integralność jest kontrolowana przez istniejący build. Hashy WASM z npm nie utożsamia się z innymi hashami w third_party/wasm_files.bzl tagu v1.3.0. Źródła tagu i nominalny pin Eigen wskazano w NOTICE z tym zastrzeżeniem; dokładne powiązanie skompilowanych zależności pozostaje zadaniem rozszerzonego audytu. Każda zmiana pinów wymaga ponownej oceny; stwierdzone brakujące obowiązki lub zakaz dystrybucji wstrzymują publikację. Bez zmian CSP, runtime CDN i telemetrii.
