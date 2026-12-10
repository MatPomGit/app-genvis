# ADR-0005: izolowany kandydat aplikacji Pages

**Status:** proposed. **Data:** 2026-12-09.

**Kontekst:** GenVis to aplikacja statyczna, a istniejąca polityka szablonu dotyczy witryny MkDocs, nie dystrybucji kodu WASM i modelu.

**Propozycja:** oddzielny lokalny build/genvis-pages z jawną listą plików aplikacji, legal files i hashami wszystkich zasobów MediaPipe. Bez raportów, instrukcji i danych z repozytorium. Zachować dotychczasowe walidatory MkDocs. Właściciel zatwierdził kanał i profil artefaktu prototypu w PR #9; nadal wymagane są prawa dystrybucji i minimalne kontrole z procedury GenVis Pages. Obecne testy nie publikują ani nie wysyłają artefaktu.

**Alternatywy:** publikacja repo root ujawnia materiały wewnętrzne; kopiowanie całego build/genvis zawiera raport; CDN w runtime łamie założenie kontroli zależności i sieci.

**Konsekwencje:** każdy nowy plik runtime wymaga aktualizacji allowlisty i review; lokalny test nie zastępuje testu hostingu, TLS i kamery. Brak automatycznej publikacji.

**Dowody:** źródło hashy, CI E4: https://github.com/MatPomGit/app-genvis/actions/runs/48400035652; test E5 na exact SHA w PR #2. **Powiązane kontrakty:** [procedura Pages](../genvis-pages.md), [polityka Pages](../pages.md), [zależności](../dependencies.md).
