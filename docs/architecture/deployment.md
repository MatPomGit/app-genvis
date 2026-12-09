# Topologia uruchomienia i wdrożenia

**Status: NOT_DEPLOYED.** Prototyp jest statycznym katalogiem src/web, uruchamianym lokalnie przez serwer HTTP loopback opisany w [runbook](../runbook.md). Kandydat dystrybucyjny build/genvis-pages powstaje z lokalnego builda MediaPipe przez jawną allowlistę i weryfikację hashy. Witryna MkDocs build/site pozostaje osobnym artefaktem szablonu. Produkcja nie została uruchomiona. [Procedura GenVis Pages](../genvis-pages.md) opisuje bramki i wdrożenie po osobnej zgodzie.

## Po powstaniu aplikacji

Opisz oddzielnie środowiska develop/test/staging/production (tylko te rzeczywiście stosowane), wymagane runtime, porty, uprawnienia, zależności i lokalizacje konfiguracji. Nie zamieszczaj haseł, pełnych prywatnych ścieżek, adresów uczestników ani tokenów.

Każde wdrożenie powinno mieć identyfikator wydania i commit SHA, plan migracji, kopię zapasową gdy modyfikuje dane, procedurę rollbacku, smoke test, obserwowalne kryteria zdrowia oraz raport wykonania. Instalacja pakietu, działający proces i zweryfikowany przypadek użycia to trzy różne stany.

Zmiany środowisk produkcyjnych muszą respektować rzeczywiste uprawnienia i lokalne polityki hosta. Scalenie PR nie upoważnia do automatycznego restartu usług. Używaj [runbook](../runbook.md), [instalacji](../installation.md) i [wydań](../releases.md).

E4: dodano ręczny workflow GenVis Pages, domyślnie blokowany przez preflight. Job build ma contents: read, a osobny job deploy uprawnienia pages: write oraz id-token: write. Artefakt jest zamkniętym katalogiem build/genvis-pages. Konfiguracja i autoryzacja środowiska pozostają po stronie właściciela.
