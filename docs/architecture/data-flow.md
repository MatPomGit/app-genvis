# Przepływy i granice danych

**Status: PARTIAL_IMPLEMENTATION.** Aktualny prototyp: kursor, dotyk lub klawiatura -> lokalne współrzędne CSS -> silnik cząsteczek -> Canvas. Parametry i stan istnieją w pamięci, bez zapisu, eksportu i żądań sieciowych z logiki aplikacji. Serwer statyczny dostarcza HTML, CSS i moduły ES; CSP ogranicza connect-src do same-origin. Przepływ kamery: MediaStream bez audio -> video -> lokalny Hand Landmarker -> maks. dwa źródła sił -> Canvas. Podgląd opcjonalny. Brak zapisu klatek. CI E3 potwierdził inferencję syntetyczną; fizyczna kamera pozostaje niezweryfikowana.

Model i WASM przygotowywane są poza runtime; model i pakiet mają piny integralności. Licencje i rzeczywisty ruch sieciowy wymagają audytu. Klatki i landmarki mają pozostać lokalne; nie zakładać braku telemetrii przed pomiarem. [Prywatność](../privacy.md) · [Kontrakty](../contracts.md).
