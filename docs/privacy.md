# Prywatność GenVis

**Status: PARTIAL_IMPLEMENTATION / NOT_VERIFIED.** E3 dodaje kamerę po jawnej zgodzie oraz opcjonalny lokalny podgląd. Brak mikrofonu, zapisu i eksportu. CSP dopuszcza connect-src wyłącznie same-origin dla WASM/modelu, blokuje zewnętrzne skrypty i obrazy. Działanie zabezpieczeń wobec rzeczywistej telemetrii pozostaje do weryfikacji. Kamera zatrzymuje się przy pauzie, ukryciu karty, pagehide i odłączeniu.

Kamera uruchamiana po kliknięciu i zgodzie przeglądarki. Aplikacja ma analizować klatki i punkty dłoni lokalnie w pamięci, bez mikrofonu, identyfikacji osób, zapisu nagrań, analityki i transmisji danych wizyjnych. Użytkownik może zatrzymać kamerę, a aplikacja zwalnia wszystkie tracks także przy zamknięciu lub awarii. Tryb kursora jest dostępny przy odmowie zgody.

Statyczne zasoby aplikacji i model mają być dostarczane z tego samego hosta po audycie licencji. Początkowe pobranie strony wymaga sieci; lokalne przetwarzanie nie oznacza gwarantowanej dostępności offline. Dokumentacja prywatności pakietu MediaPipe deklaruje wysyłanie metryk użycia i wydajności do Google. Cel GenVis obejmuje również brak takiej telemetrii. E4 dodaje regresyjny test CSP na rzeczywistej polityce aplikacji: lokalna inferencja na trzech pustych klatkach i negatywna próba połączenia do zarezerwowanej domeny .invalid. Nie jest to pełny audyt wszystkich kanałów egress ani pomiar ruchu podczas długiej sesji z fizyczną kamerą. Jeśli tego nie można wykazać, wydanie pozostaje HOLD. Szczegóły: [audyt zależności](dependencies.md). Dane testowe wyłącznie syntetyczne; żadnych nagrań rzeczywistych osób w Git.

Planowany późniejszy eksport obejmie wyłącznie wygenerowaną kompozycję, po świadomej decyzji użytkownika. Nie jest funkcją MVP.
