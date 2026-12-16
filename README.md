# InzOpr-MDzie-ASlu
Tytuł projektu: Regnum  
Zespół: Michał Dziekoński 180586, Aleksander Ślusarczyk 168585  
Idea i problem: Stworzenie wtyczki do przeglądarki umożliwiającej polecanie na podstawie wyszukiwań użytkownika artykułów zbliżonych do przeglądanych przez użytkownika  
Użytkownicy i scenariusz: Osoba przeglądająca Wikipedię po użyciu wtyczki dostaje listę artykułów zbliżoną tagami do wcześniej wyszukiwanych
Zakres funkcjonalny: Wtyczka pobiera historię wyszukiwań, znajduje wyszukania związane z artykułami na Wikipedii, Z znalezionych artykułów wyciąga tagi,
na podstawie znalezionych tagów znajduje artykuły z jak najbardziej zbliżonymi, na oddzielnej stronie wyświetla artykuły z najlepszymi dopasowaniami  
Poza zakresem:  
Organizacja współpracy:  
Odnośniki:  https://fenixmed.labochat.com  https://github.com/MichalDziekonski/InzOpr-MDzie-ASlu  


Odpalenie wtyczki i inicjalizacja bazy danych: 
Po pobraniu plików Regnum v1.0 należy otworzyć przeglądarkę firefox, po załadowaniu się przeglądarki w górnym pasku wyszukiwani należy wpisać "about:debugging" załadowuje się strona debugowania przeglądarki firefox należy przejść z zakładki "Konfiguracja" do zakładki "Ten Firefox" zakładki znajdują się na lewej stronie pod napisem "Debugowanie".
Po przejściu do tej zakładki należy kliknąć przycisk "Tymczasowo wczytaj dodatek" znajdujący się w podkategorii Rozszerzenia tymczasowe, Po naciśnięciu pojawia się eksplorator plików wyszukujemy miejsce w którym zapisaliśmy folder Regnum v1.0 i wchodzimy w niego, z folderu wybieramy plik "manifest.JSON" w przeglądarce wczytuje się rozszerzenie Regnum dodatek jest już możliwy do użycia w przeglądarce z zakładki z rozszerzeniami. Nie ma potrzeby inicjowania bazy danych z względu na to że wszystkie pliki i informacje poprane przez wtyczkę są przechowywane lokalnie 
