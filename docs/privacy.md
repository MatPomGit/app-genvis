# Prywatność GenVis

**Status: projekt kontroli / NOT_VERIFIED.**

Kamera uruchamiana po kliknięciu i zgodzie przeglądarki. Aplikacja ma analizować klatki i punkty dłoni lokalnie w pamięci, bez mikrofonu, identyfikacji osób, zapisu nagrań, analityki i transmisji danych wizyjnych. Użytkownik może zatrzymać kamerę, a aplikacja zwalnia wszystkie tracks także przy zamknięciu lub awarii. Tryb kursora jest dostępny przy odmowie zgody.

Statyczne zasoby aplikacji i model mają być dostarczane z tego samego hosta po audycie licencji. Początkowe pobranie strony wymaga sieci; lokalne przetwarzanie nie oznacza gwarantowanej dostępności offline. Test sieci w przeglądarce musi potwierdzić brak wysyłania klatek i landmarków. Dane testowe wyłącznie syntetyczne; żadnych nagrań rzeczywistych osób w Git.

Planowany późniejszy eksport obejmie wyłącznie wygenerowaną kompozycję, po świadomej decyzji użytkownika. Nie jest funkcją MVP.
