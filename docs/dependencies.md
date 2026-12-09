# Zależności i łańcuch dostaw

**Status: PLANNED / NOT_PINNED.** Konkretne wersje i SHA zostaną ustalone w M1 po sprawdzeniu API, licencji i zgodności przeglądarek. Wymagany package-lock.json przed odbiorem implementacji; nie używać latest w runtime.

| Komponent | Zakres |
| --- | --- |
| @mediapipe/tasks-vision | Hand Landmarker, VIDEO, maksymalnie dwie dłonie |
| Model hand_landmarker i WASM | Zgodne z przypiętą wersją; weryfikacja licencji, źródła i SHA-256 |
| TypeScript/Vite | Frontend i statyczny build |
| Vitest/Playwright | Testy jednostkowe i przeglądarkowe |

Źródło API: https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js

## Biblioteki MatPomGit

| Repozytorium | Planowany zakres | Stan |
| --- | --- | --- |
| lib-vis | Kontrakt obrazu i adaptery analizy | Python; częściowa implementacja |
| lib-track | Punkty, trajektorie i identyfikacja dłoni | Python; model obserwacji, tracking planowany |
| lib-signals | Wygładzanie współrzędnych | Python; eksperymentalny rdzeń i filtry |
| lib-geo | Geometria i transformacje | Scaffold |

Bezpośredni import Python w przeglądarce jest poza zakresem. Sprawdź wspólne kontrakty oraz istniejące web API; jeśli potrzebny jest moduł TypeScript/WASM, jego właścicielem będzie właściwe lib-* po osobnym zadaniu i testach zgodności. Nie kopiować implementacji. MVP korzysta z MediaPipe i minimalnego mapowania aplikacyjnego; brak dostępnych bibliotek web nie blokuje trybu kursora. Nie deklarować integracji jako wykonanej przed testem.

Przed dystrybucją sprawdzić licencje kodu, modelu, WASM i zasobów oraz kompletność NOTICE. Bez płatnych usług, CDN w runtime ani telemetrii.
