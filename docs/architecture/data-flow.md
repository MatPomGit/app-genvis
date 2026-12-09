# Przepływy i granice danych

**Status: PARTIAL_IMPLEMENTATION.** Aktualny prototyp: kursor, dotyk lub klawiatura -> lokalne współrzędne CSS -> silnik cząsteczek -> Canvas. Parametry i stan istnieją w pamięci, bez zapisu, eksportu i żądań sieciowych z logiki aplikacji. Serwer statyczny dostarcza HTML, CSS i moduły ES; CSP prototypu blokuje connect-src. Fizyczna kamera nie jest używana.

Docelowy przepływ z kamery, model i WASM wymagają osobnego audytu. Klatki i landmarki mają pozostać lokalne; nie zakładać braku telemetrii przed pomiarem. [Prywatność](../privacy.md) · [Kontrakty](../contracts.md).
