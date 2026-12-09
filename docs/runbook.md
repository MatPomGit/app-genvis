# Runbook

**Status: NOT_CONFIGURED / NOT_DEPLOYED.** Istnieje scaffold, a polecenia aplikacji poniżej są planowanym interfejsem developerskim, jeszcze niezweryfikowanym.

Po wdrożeniu manifestu w src/web: `npm ci`, `npm run dev`, `npm test`, `npm run build`. Wymagane przypięte wersje Node i lockfile. Lokalna aplikacja na localhost; publiczna wersja na HTTPS. Brak procesu backendowego i bazy. Użytkownik końcowy otwiera zatwierdzony adres w przeglądarce.

Diagnostyka: brak kamery lub odmowa zgody -> tryb kursora; błąd modelu/WASM -> czytelny status i tryb kursora; niski FPS -> zmniejszenie liczby cząsteczek. Stop kamery ma zatrzymać wszystkie tracks. Sprawdzać logi bez danych wizyjnych. Zapis wyniku testu wraz z SHA, przeglądarką, OS i parametrami kamery.

Publikacja po osobnej zgodzie zgodnie z [polityką Pages](pages.md). Artefakt statyczny musi zawierać tylko zatwierdzone pliki; istniejący walidator MkDocs wymaga dostosowania do aplikacji JS przed deployem. Rollback: przywrócenie poprzedniego zatwierdzonego artefaktu. Zobacz [testy](testing.md) i [wydania](releases.md).
