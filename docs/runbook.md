# Runbook

**Status: PROTOTYPE / NOT_DEPLOYED.** Lokalny prototyp bez kamery: `python -m http.server 8000 --bind 127.0.0.1 --directory src/web`, następnie http://127.0.0.1:8000. Zakończenie: Ctrl+C. Bez npm i instalacji pakietów wykonawczych. `node --test tests/web/particles.test.mjs` uruchamia testy rdzenia.

Jeśli integracja MediaPipe wymaga bundlera, po wdrożeniu manifestu w src/web: `npm ci`, `npm run dev`, `npm test`, `npm run build`. Wymagane przypięte wersje Node i lockfile. Lokalna aplikacja na localhost; publiczna wersja na HTTPS. Brak procesu backendowego i bazy. Użytkownik końcowy otwiera zatwierdzony adres w przeglądarce.

Diagnostyka: brak kamery lub odmowa zgody -> tryb kursora; błąd modelu/WASM -> czytelny status i tryb kursora; niski FPS -> zmniejszenie liczby cząsteczek. Stop kamery ma zatrzymać wszystkie tracks. Sprawdzać logi bez danych wizyjnych. Zapis wyniku testu wraz z SHA, przeglądarką, OS i parametrami kamery.

Publikacja po osobnej zgodzie zgodnie z [polityką Pages](pages.md). Artefakt statyczny musi zawierać tylko zatwierdzone pliki; istniejący walidator MkDocs wymaga dostosowania do aplikacji JS przed deployem. Rollback: przywrócenie poprzedniego zatwierdzonego artefaktu. Zobacz [testy](testing.md) i [wydania](releases.md).
